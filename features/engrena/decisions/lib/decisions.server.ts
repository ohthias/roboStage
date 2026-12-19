import "server-only";

import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import { engrenaDecisions, engrenaLinks, teamMembers, users, type DecisionAlternative, type EngrenaDecisionRow } from "@/db/schema";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { recordTeamActivity } from "@/features/stagebook/lib/team-activity";
import { ValidationError, optionalText, requireOneOf, requireText } from "@/features/stagebook/lib/validation";
import { linkScopeWhere } from "../../connections/lib/links.server";
import { DECISION_STATUSES, MAX_ALTERNATIVES, type DecisionStatus } from "./decision-core";

/**
 * Registros de decisão: contexto, problema, alternativas, decisão,
 * justificativa, evidências e participantes. Os recursos relacionados ficam
 * na Trama (relação "decide"/"evidencia"), não numa coluna própria.
 */

const where = (scope: StagebookScope) => scopeWhere(scope, { userId: engrenaDecisions.userId, teamId: engrenaDecisions.teamId });

export type DecisionDTO = Omit<EngrenaDecisionRow, "createdAt" | "updatedAt" | "status"> & {
  status: DecisionStatus;
  createdAt: string;
  updatedAt: string;
  people: Array<{ id: string; name: string | null }>;
};

async function peopleOf(ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map<string, string | null>();
  const rows = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, unique));
  return new Map(rows.map((r) => [r.id, r.name]));
}

function toDTO(row: EngrenaDecisionRow, names: Map<string, string | null>): DecisionDTO {
  return {
    ...row,
    status: (DECISION_STATUSES as readonly string[]).includes(row.status) ? (row.status as DecisionStatus) : "decidida",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    people: row.participants.map((id) => ({ id, name: names.get(id) ?? null })),
  };
}

export async function listDecisions(scope: StagebookScope, { status, q }: { status?: DecisionStatus; q?: string } = {}) {
  const rows = await db
    .select()
    .from(engrenaDecisions)
    .where(and(where(scope), status ? eq(engrenaDecisions.status, status) : undefined))
    .orderBy(desc(engrenaDecisions.updatedAt))
    .limit(300);
  const query = q?.trim().toLowerCase();
  const filtered = query
    ? rows.filter((r) => [r.title, r.problem, r.decision, r.justification, r.context].join(" ").toLowerCase().includes(query))
    : rows;
  const names = await peopleOf([...filtered.flatMap((r) => r.participants), ...filtered.map((r) => r.createdBy)]);
  return filtered.map((r) => toDTO(r, names));
}

export async function getDecision(scope: StagebookScope, id: string) {
  const [row] = await db.select().from(engrenaDecisions).where(and(eq(engrenaDecisions.id, id), where(scope))).limit(1);
  if (!row) return null;
  return toDTO(row, await peopleOf([...row.participants, row.createdBy]));
}

/** Pessoas que podem participar (pessoal: só o dono; equipe: os membros). */
export async function decisionPeople(scope: StagebookScope) {
  if (scope.type === "personal") {
    return db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, scope.userId));
  }
  return db
    .select({ id: users.id, name: users.name })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, scope.teamId));
}

export type DecisionInput = {
  title?: unknown;
  status?: unknown;
  context?: unknown;
  problem?: unknown;
  alternatives?: unknown;
  decision?: unknown;
  justification?: unknown;
  evidence?: unknown;
  participants?: unknown;
  decidedOn?: unknown;
};

function cleanAlternatives(value: unknown): DecisionAlternative[] {
  if (!Array.isArray(value)) throw new ValidationError("Alternativas inválidas.");
  return value.slice(0, MAX_ALTERNATIVES).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const a = item as Record<string, unknown>;
    const title = typeof a.title === "string" ? a.title.trim().slice(0, 160) : "";
    if (!title) return [];
    return [
      {
        id: typeof a.id === "string" && /^[\w-]{1,40}$/.test(a.id) ? a.id : crypto.randomUUID(),
        title,
        pros: typeof a.pros === "string" ? a.pros.slice(0, 1000) : "",
        cons: typeof a.cons === "string" ? a.cons.slice(0, 1000) : "",
        chosen: a.chosen === true,
      },
    ];
  });
}

async function cleanParticipants(scope: StagebookScope, value: unknown) {
  if (!Array.isArray(value)) throw new ValidationError("Participantes inválidos.");
  const ids = [...new Set(value.filter((v): v is string => typeof v === "string"))].slice(0, 40);
  const allowed = new Set((await decisionPeople(scope)).map((p) => p.id));
  const bad = ids.filter((id) => !allowed.has(id));
  if (bad.length) throw new ValidationError("Participantes precisam ser membros deste espaço.");
  return ids;
}

function cleanDate(value: unknown) {
  if (value === null || value === "" || value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ValidationError("Data inválida.");
  return value;
}

async function toValues(scope: StagebookScope, input: DecisionInput, partial: boolean) {
  const v: Partial<typeof engrenaDecisions.$inferInsert> = {};
  if (!partial || input.title !== undefined) v.title = requireText(input.title, "o título da decisão", { maxLength: 160 });
  if (input.status !== undefined) v.status = requireOneOf(input.status, DECISION_STATUSES, "Status");
  if (input.context !== undefined) v.context = optionalText(input.context, 4000);
  if (input.problem !== undefined) v.problem = optionalText(input.problem, 4000);
  if (input.alternatives !== undefined) v.alternatives = cleanAlternatives(input.alternatives);
  if (input.decision !== undefined) v.decision = optionalText(input.decision, 4000);
  if (input.justification !== undefined) v.justification = optionalText(input.justification, 4000);
  if (input.evidence !== undefined) v.evidence = optionalText(input.evidence, 4000);
  if (input.participants !== undefined) v.participants = await cleanParticipants(scope, input.participants);
  if (input.decidedOn !== undefined) v.decidedOn = cleanDate(input.decidedOn);
  return v;
}

export async function createDecisionIn(scope: StagebookScope, input: DecisionInput) {
  requireCapability(scope, "tool.create");
  const values = await toValues(scope, input, false);
  const [row] = await db
    .insert(engrenaDecisions)
    .values({ ...scopeOwnership(scope), title: values.title!, ...values, createdBy: scope.userId })
    .returning();
  if (scope.type === "team") {
    await recordTeamActivity({
      teamId: scope.teamId,
      actorId: scope.userId,
      verb: "decision.recorded",
      entityType: "decision",
      entityId: row.id,
      data: { title: row.title },
      aggregate: false,
    });
  }
  return row;
}

export async function updateDecisionIn(scope: StagebookScope, id: string, input: DecisionInput) {
  requireCapability(scope, "tool.create");
  const [current] = await db.select({ id: engrenaDecisions.id }).from(engrenaDecisions).where(and(eq(engrenaDecisions.id, id), where(scope))).limit(1);
  if (!current) throw new StagebookAuthError("Decisão não encontrada neste espaço.");
  const values = await toValues(scope, input, true);
  await db
    .update(engrenaDecisions)
    .set({ ...values, updatedBy: scope.userId, updatedAt: new Date() })
    .where(eq(engrenaDecisions.id, id));
}

export async function deleteDecisionIn(scope: StagebookScope, id: string) {
  const [row] = await db.select().from(engrenaDecisions).where(and(eq(engrenaDecisions.id, id), where(scope))).limit(1);
  if (!row) throw new StagebookAuthError("Decisão não encontrada neste espaço.");
  if (scope.type === "team" && !canDeleteResource(scope.role, row.createdBy, scope.userId)) {
    throw new StagebookAuthError("Só quem registrou, técnicos e mentores podem excluir a decisão.");
  }
  await db
    .delete(engrenaLinks)
    .where(
      and(
        linkScopeWhere(scope),
        or(
          and(eq(engrenaLinks.sourceKind, "decision"), eq(engrenaLinks.sourceId, id)),
          and(eq(engrenaLinks.targetKind, "decision"), eq(engrenaLinks.targetId, id)),
        ),
      ),
    );
  await db.delete(engrenaDecisions).where(eq(engrenaDecisions.id, id));
}
