import "server-only";

import { and, desc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { db } from "@/db/client";
import { canSeeKind } from "@/features/account/lib/capabilities";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import { engrenaRecentItems } from "@/db/schema";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { refKey, type ResourceKind, type ResourceRef } from "../resources";
import { resolveRefs } from "./resources.server";

/** Quantos recursos recentes guardamos por usuário e espaço. */
export const MAX_RECENT = 40;

const spaceWhere = (scope: StagebookScope) =>
  and(
    eq(engrenaRecentItems.userId, scope.userId),
    scope.type === "team" ? eq(engrenaRecentItems.teamId, scope.teamId) : isNull(engrenaRecentItems.teamId),
  );

/**
 * Registra que o usuário abriu um recurso do espaço. Só grava o que o
 * usuário consegue abrir neste espaço (o registro de outro espaço nunca
 * aparece). Nunca derruba a página: é chamado em segundo plano.
 */
export async function recordRecent(scope: StagebookScope, kind: ResourceKind, id: string) {
  const refs = await resolveRefs(scope, [{ kind, id }]);
  if (!refs.has(refKey(kind, id))) return false;

  const teamId = scope.type === "team" ? scope.teamId : null;
  await db
    .insert(engrenaRecentItems)
    .values({ userId: scope.userId, teamId, kind, resourceId: id, visitedAt: new Date() })
    .onConflictDoUpdate({
      target: [engrenaRecentItems.userId, engrenaRecentItems.kind, engrenaRecentItems.resourceId],
      set: { teamId, visitedAt: new Date() },
    });

  // Poda: mantém só os MAX_RECENT mais recentes deste espaço.
  const keep = await db
    .select({ id: engrenaRecentItems.id })
    .from(engrenaRecentItems)
    .where(spaceWhere(scope))
    .orderBy(desc(engrenaRecentItems.visitedAt))
    .limit(MAX_RECENT);
  if (keep.length === MAX_RECENT) {
    await db.delete(engrenaRecentItems).where(
      and(
        spaceWhere(scope),
        notInArray(
          engrenaRecentItems.id,
          keep.map((k) => k.id),
        ),
      ),
    );
  }
  return true;
}

export type RecentItem = ResourceRef & { visitedAt: string };

/** Últimos recursos abertos no espaço, de qualquer ferramenta. */
export async function listRecent(scope: StagebookScope, limit = 8): Promise<RecentItem[]> {
  const rows = await db
    .select()
    .from(engrenaRecentItems)
    .where(spaceWhere(scope))
    .orderBy(desc(engrenaRecentItems.visitedAt))
    .limit(Math.min(limit * 2, MAX_RECENT));

  // o que a conta não usa fica guardado, só não aparece
  const { capabilities } = await getAccountAccess(scope.userId);
  const refs = await resolveRefs(
    scope,
    rows.map((r) => ({ kind: r.kind, id: r.resourceId })),
  );
  const out: RecentItem[] = [];
  const stale: string[] = [];
  for (const row of rows) {
    const ref = refs.get(refKey(row.kind, row.resourceId));
    if (!ref) {
      stale.push(row.id);
      continue;
    }
    if (out.length < limit && canSeeKind(capabilities, row.kind)) out.push({ ...ref, visitedAt: row.visitedAt.toISOString() });
  }
  if (stale.length) await db.delete(engrenaRecentItems).where(inArray(engrenaRecentItems.id, stale));
  return out;
}
