import "server-only";

import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { boardCards, engrenaCycles, engrenaLinks, type EngrenaCycleRow } from "@/db/schema";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { recordTeamActivity } from "@/features/stagebook/lib/team-activity";
import { ValidationError, optionalText, requireOneOf, requireText } from "@/features/stagebook/lib/validation";
import { refKey, type ResourceKind, type ResourceRef } from "../../shared/resources";
import { resolveRefs } from "../../shared/lib/resources.server";
import { linkScopeWhere } from "../../connections/lib/links.server";
import { CYCLE_STATUSES, type CycleStatus } from "./cycle-core";

/**
 * Ciclos de desenvolvimento: um período com objetivo que agrupa recursos
 * (vínculo "contem" da Trama, como os projetos). Sem metodologia imposta:
 * não há pontos, velocidade nem cerimônias obrigatórias.
 */

const where = (scope: StagebookScope) => scopeWhere(scope, { userId: engrenaCycles.userId, teamId: engrenaCycles.teamId });

export type CycleSummary = Omit<EngrenaCycleRow, "createdAt" | "updatedAt" | "status"> & {
  status: CycleStatus;
  createdAt: string;
  updatedAt: string;
  total: number;
  /** Tarefas do ciclo: abertas/concluídas (progresso calculado). */
  cards: { done: number; total: number };
};

function asStatus(v: string): CycleStatus {
  return (CYCLE_STATUSES as readonly string[]).includes(v) ? (v as CycleStatus) : "planejado";
}

async function containedOf(scope: StagebookScope, ids: string[]) {
  if (!ids.length) return [];
  return db
    .select({ id: engrenaLinks.id, cycleId: engrenaLinks.sourceId, kind: engrenaLinks.targetKind, targetId: engrenaLinks.targetId, createdAt: engrenaLinks.createdAt })
    .from(engrenaLinks)
    .where(and(linkScopeWhere(scope), eq(engrenaLinks.sourceKind, "cycle"), inArray(engrenaLinks.sourceId, ids), eq(engrenaLinks.relation, "contem")));
}

/** Progresso das tarefas de cada ciclo, numa consulta. */
async function cardProgress(links: Awaited<ReturnType<typeof containedOf>>) {
  const cardIds = links.filter((l) => l.kind === "card").map((l) => l.targetId);
  const boardIds = links.filter((l) => l.kind === "board").map((l) => l.targetId);
  if (!cardIds.length && !boardIds.length) return new Map<string, { done: boolean; boardId: string }>();
  const rows = await db
    .select({ id: boardCards.id, boardId: boardCards.boardId, done: sql<boolean>`${boardCards.completedAt} is not null` })
    .from(boardCards)
    .where(or(cardIds.length ? inArray(boardCards.id, cardIds) : undefined, boardIds.length ? inArray(boardCards.boardId, boardIds) : undefined));
  return new Map(rows.map((r) => [r.id, { done: r.done, boardId: r.boardId }]));
}

export async function listCycles(scope: StagebookScope): Promise<CycleSummary[]> {
  const rows = await db.select().from(engrenaCycles).where(where(scope)).orderBy(desc(engrenaCycles.startsOn));
  const links = await containedOf(scope, rows.map((r) => r.id));
  const alive = await resolveRefs(scope, links.map((l) => ({ kind: l.kind, id: l.targetId })));
  const cards = await cardProgress(links);
  return rows.map((r) => {
    const mine = links.filter((l) => l.cycleId === r.id && alive.has(refKey(l.kind, l.targetId)));
    const cardSet = new Set<string>();
    for (const l of mine) {
      if (l.kind === "card") cardSet.add(l.targetId);
      if (l.kind === "board") for (const [cid, c] of cards) if (c.boardId === l.targetId) cardSet.add(cid);
    }
    const done = [...cardSet].filter((cid) => cards.get(cid)?.done).length;
    return {
      ...r,
      status: asStatus(r.status),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      total: mine.length,
      cards: { done, total: cardSet.size },
    };
  });
}

export async function getCycle(scope: StagebookScope, id: string) {
  const all = await listCycles(scope);
  const cycle = all.find((c) => c.id === id);
  if (!cycle) return null;
  const links = (await containedOf(scope, [id])).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const refs = await resolveRefs(scope, links.map((l) => ({ kind: l.kind, id: l.targetId })));
  const resources: Array<ResourceRef & { linkId: string }> = [];
  for (const l of links) {
    const ref = refs.get(refKey(l.kind, l.targetId));
    if (ref) resources.push({ ...ref, linkId: l.id });
  }
  return { ...cycle, resources };
}

function cleanDate(value: unknown, label: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ValidationError(`${label} inválida.`);
  return value;
}

export type CycleInput = { name?: unknown; goal?: unknown; startsOn?: unknown; endsOn?: unknown; status?: unknown; retrospective?: unknown };

export async function createCycleIn(scope: StagebookScope, input: CycleInput) {
  requireCapability(scope, "tool.create");
  const startsOn = cleanDate(input.startsOn, "Data de início");
  const endsOn = cleanDate(input.endsOn, "Data de fim");
  if (endsOn < startsOn) throw new ValidationError("O ciclo precisa terminar depois de começar.");
  const [row] = await db
    .insert(engrenaCycles)
    .values({
      ...scopeOwnership(scope),
      name: requireText(input.name, "o nome do ciclo", { maxLength: 100 }),
      goal: optionalText(input.goal, 1000),
      startsOn,
      endsOn,
      status: input.status ? requireOneOf(input.status, CYCLE_STATUSES, "Status") : "planejado",
      createdBy: scope.userId,
    })
    .returning();
  if (scope.type === "team") {
    await recordTeamActivity({ teamId: scope.teamId, actorId: scope.userId, verb: "cycle.created", entityType: "cycle", entityId: row.id, data: { name: row.name }, aggregate: false });
  }
  return row;
}

export async function updateCycleIn(scope: StagebookScope, id: string, input: CycleInput) {
  requireCapability(scope, "tool.create");
  const [cur] = await db.select().from(engrenaCycles).where(and(eq(engrenaCycles.id, id), where(scope))).limit(1);
  if (!cur) throw new StagebookAuthError("Ciclo não encontrado neste espaço.");
  const set: Partial<typeof engrenaCycles.$inferInsert> = { updatedAt: new Date() };
  if (input.name !== undefined) set.name = requireText(input.name, "o nome do ciclo", { maxLength: 100 });
  if (input.goal !== undefined) set.goal = optionalText(input.goal, 1000);
  if (input.startsOn !== undefined) set.startsOn = cleanDate(input.startsOn, "Data de início");
  if (input.endsOn !== undefined) set.endsOn = cleanDate(input.endsOn, "Data de fim");
  if (input.status !== undefined) set.status = requireOneOf(input.status, CYCLE_STATUSES, "Status");
  if (input.retrospective !== undefined) set.retrospective = optionalText(input.retrospective, 6000);
  if ((set.endsOn ?? cur.endsOn) < (set.startsOn ?? cur.startsOn)) throw new ValidationError("O ciclo precisa terminar depois de começar.");
  await db.update(engrenaCycles).set(set).where(eq(engrenaCycles.id, id));
}

export async function deleteCycleIn(scope: StagebookScope, id: string) {
  const [cur] = await db.select().from(engrenaCycles).where(and(eq(engrenaCycles.id, id), where(scope))).limit(1);
  if (!cur) throw new StagebookAuthError("Ciclo não encontrado neste espaço.");
  if (scope.type === "team" && !canDeleteResource(scope.role, cur.createdBy, scope.userId)) {
    throw new StagebookAuthError("Só quem criou o ciclo, técnicos e mentores podem excluí-lo.");
  }
  await db
    .delete(engrenaLinks)
    .where(
      and(
        linkScopeWhere(scope),
        or(and(eq(engrenaLinks.sourceKind, "cycle"), eq(engrenaLinks.sourceId, id)), and(eq(engrenaLinks.targetKind, "cycle"), eq(engrenaLinks.targetId, id))),
      ),
    );
  await db.delete(engrenaCycles).where(eq(engrenaCycles.id, id));
}

/** Ciclo ativo hoje (para a Bancada), se houver. */
export async function currentCycles(scope: StagebookScope) {
  const today = new Date().toISOString().slice(0, 10);
  return (await listCycles(scope)).filter((c) => c.status !== "concluido" && c.startsOn <= today && c.endsOn >= today);
}

export type { ResourceKind };
