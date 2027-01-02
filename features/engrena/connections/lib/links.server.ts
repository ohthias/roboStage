import "server-only";

import { and, desc, eq, inArray, or, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { engrenaLinks, type EngrenaLinkRow } from "@/db/schema";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { refKey, type ResourceKind, type ResourceRef } from "../../shared/resources";
import { resolveRefs } from "../../shared/lib/resources.server";
import { normalizeRelation, relationLabel } from "../relations";

/**
 * Núcleo da Trama (sem "use server": só as actions viram endpoint).
 * Toda função recebe o escopo já resolvido e nunca lê vínculo de outro espaço.
 */

export type Connection = {
  linkId: string;
  direction: "out" | "in";
  relation: string;
  label: string;
  note: string | null;
  createdBy: string;
  createdAt: string;
  resource: ResourceRef;
};

export const linkScopeWhere = (scope: StagebookScope) =>
  scopeWhere(scope, { userId: engrenaLinks.userId, teamId: engrenaLinks.teamId });

/** Apaga vínculos cujo recurso sumiu (excluído ou trocado de espaço). */
async function purge(ids: string[]) {
  if (ids.length) await db.delete(engrenaLinks).where(inArray(engrenaLinks.id, ids));
}

/**
 * Resolve as pontas de um conjunto de vínculos. Vínculo com uma ponta que não
 * existe mais (ou não é deste espaço) é descartado e limpo no banco.
 */
export async function hydrateLinks(scope: StagebookScope, rows: EngrenaLinkRow[]) {
  const refs = await resolveRefs(
    scope,
    rows.flatMap((r) => [
      { kind: r.sourceKind, id: r.sourceId },
      { kind: r.targetKind, id: r.targetId },
    ]),
  );
  const alive: Array<{ row: EngrenaLinkRow; source: ResourceRef; target: ResourceRef }> = [];
  const stale: string[] = [];
  for (const row of rows) {
    const source = refs.get(refKey(row.sourceKind, row.sourceId));
    const target = refs.get(refKey(row.targetKind, row.targetId));
    if (source && target) alive.push({ row, source, target });
    else stale.push(row.id);
  }
  await purge(stale);
  return alive;
}

/** Vínculos enviados e recebidos de um recurso do espaço. */
export async function connectionsOf(
  scope: StagebookScope,
  kind: ResourceKind,
  id: string,
  { relation }: { relation?: string } = {},
): Promise<Connection[]> {
  const rows = await db
    .select()
    .from(engrenaLinks)
    .where(
      and(
        linkScopeWhere(scope),
        or(
          and(eq(engrenaLinks.sourceKind, kind), eq(engrenaLinks.sourceId, id)),
          and(eq(engrenaLinks.targetKind, kind), eq(engrenaLinks.targetId, id)),
        ),
        relation ? eq(engrenaLinks.relation, relation) : undefined,
      ),
    )
    .orderBy(desc(engrenaLinks.createdAt))
    .limit(500);

  return (await hydrateLinks(scope, rows)).map(({ row, source, target }) => {
    const direction = row.sourceKind === kind && row.sourceId === id ? "out" : "in";
    return {
      linkId: row.id,
      direction,
      relation: row.relation,
      label: relationLabel(row.relation, direction),
      note: row.note,
      createdBy: row.createdBy,
      createdAt: row.createdAt.toISOString(),
      resource: direction === "out" ? target : source,
    };
  });
}

/**
 * Cria um vínculo entre dois recursos do MESMO espaço. Os dois lados são
 * conferidos no servidor (existem e pertencem ao espaço). Repetir o mesmo
 * vínculo não duplica: devolve o existente.
 */
export async function createLink(
  scope: StagebookScope,
  input: {
    sourceKind: ResourceKind;
    sourceId: string;
    targetKind: ResourceKind;
    targetId: string;
    relation?: unknown;
    note?: string | null;
  },
): Promise<EngrenaLinkRow> {
  if (input.sourceKind === input.targetKind && input.sourceId === input.targetId) {
    throw new ValidationError("Um recurso não pode ser conectado a ele mesmo.");
  }
  const relation = normalizeRelation(input.relation);
  if (relation === "contem" && input.sourceKind !== "project" && input.sourceKind !== "cycle") {
    throw new ValidationError("Só projetos e ciclos podem conter recursos.");
  }

  const refs = await resolveRefs(scope, [
    { kind: input.sourceKind, id: input.sourceId },
    { kind: input.targetKind, id: input.targetId },
  ]);
  if (!refs.has(refKey(input.sourceKind, input.sourceId)) || !refs.has(refKey(input.targetKind, input.targetId))) {
    throw new StagebookAuthError("Os dois recursos precisam existir e pertencer ao espaço atual.");
  }

  const values = {
    ...scopeOwnership(scope),
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    targetKind: input.targetKind,
    targetId: input.targetId,
    relation,
    note: input.note?.trim().slice(0, 280) || null,
    createdBy: scope.userId,
  };
  const samePair = and(
    eq(engrenaLinks.sourceKind, input.sourceKind),
    eq(engrenaLinks.sourceId, input.sourceId),
    eq(engrenaLinks.targetKind, input.targetKind),
    eq(engrenaLinks.targetId, input.targetId),
    eq(engrenaLinks.relation, relation),
  );

  const [created] = await db.insert(engrenaLinks).values(values).onConflictDoNothing().returning();
  if (created) return created;

  const [existing] = await db.select().from(engrenaLinks).where(and(linkScopeWhere(scope), samePair)).limit(1);
  if (existing) return existing;

  // O mesmo par existe em OUTRO espaço: só acontece quando os recursos foram
  // transferidos (pessoal → equipe). Como acabamos de conferir que os dois
  // lados são deste espaço, aquele vínculo é velho: sai, e o novo entra.
  await db.delete(engrenaLinks).where(samePair);
  const [retry] = await db.insert(engrenaLinks).values(values).returning();
  return retry;
}

/** Remove um vínculo: quem criou, ou técnico/mentor na equipe. */
export async function deleteLink(scope: StagebookScope, linkId: string) {
  const [row] = await db
    .select({ id: engrenaLinks.id, createdBy: engrenaLinks.createdBy })
    .from(engrenaLinks)
    .where(and(eq(engrenaLinks.id, linkId), linkScopeWhere(scope)))
    .limit(1);
  if (!row) throw new StagebookAuthError("Vínculo não encontrado neste espaço.");
  if (scope.type === "team" && !canDeleteResource(scope.role, row.createdBy, scope.userId)) {
    throw new StagebookAuthError("Só quem criou o vínculo, técnicos e mentores podem removê-lo.");
  }
  await db.delete(engrenaLinks).where(eq(engrenaLinks.id, row.id));
}

/** Todos os vínculos do espaço (para a Trama), com filtros opcionais. */
export async function scopeLinks(
  scope: StagebookScope,
  { kinds, relation, limit = 400 }: { kinds?: ResourceKind[]; relation?: string; limit?: number } = {},
) {
  const filters: (SQL | undefined)[] = [linkScopeWhere(scope)];
  if (relation) filters.push(eq(engrenaLinks.relation, relation));
  if (kinds?.length) {
    filters.push(or(inArray(engrenaLinks.sourceKind, kinds), inArray(engrenaLinks.targetKind, kinds)));
  }
  const rows = await db
    .select()
    .from(engrenaLinks)
    .where(and(...filters))
    .orderBy(desc(engrenaLinks.createdAt))
    .limit(Math.min(limit, 1000));
  return hydrateLinks(scope, rows);
}

/** Ids dos recursos que um projeto contém, por tipo (uma consulta). */
export async function projectMemberIds(scope: StagebookScope, projectIds: string[]) {
  if (!projectIds.length) return [];
  return db
    .select({
      projectId: engrenaLinks.sourceId,
      kind: engrenaLinks.targetKind,
      id: engrenaLinks.targetId,
    })
    .from(engrenaLinks)
    .where(
      and(
        linkScopeWhere(scope),
        eq(engrenaLinks.sourceKind, "project"),
        inArray(engrenaLinks.sourceId, projectIds),
        eq(engrenaLinks.relation, "contem"),
      ),
    );
}

export type TramaGraph = {
  nodes: ResourceRef[];
  edges: Array<{ id: string; source: string; target: string; relation: string; label: string; createdAt: string; note: string | null }>;
};

/** Vínculos já resolvidos → grafo (nós únicos por `tipo:id`). */
export function toGraph(links: Awaited<ReturnType<typeof hydrateLinks>>): TramaGraph {
  const nodes = new Map<string, ResourceRef>();
  const edges: TramaGraph["edges"] = [];
  for (const { row, source, target } of links) {
    nodes.set(refKey(source.kind, source.id), source);
    nodes.set(refKey(target.kind, target.id), target);
    edges.push({
      id: row.id,
      source: refKey(source.kind, source.id),
      target: refKey(target.kind, target.id),
      relation: row.relation,
      label: relationLabel(row.relation, "out"),
      createdAt: row.createdAt.toISOString(),
      note: row.note,
    });
  }
  return { nodes: [...nodes.values()], edges };
}
