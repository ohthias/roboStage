import "server-only";

import { and, asc, count, desc, eq, gt, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { accountGuardians, accountMeasures, eetGuardianRequests, eetStoryEvents, integrityDecisions, integrityEvents, integrityResponses, safetyCases, trustAuditLog, users } from "@/db/schema";
import { DELETED_USER_ID } from "@/features/stagebook/lib/deleted-user";
import type { CaseKind } from "./catalog";
import { recordAudit } from "./records.server";

/** Leitura das filas de revisão. Quem chama já conferiu `isTrustReviewer`. */

export const REVIEW_TABS = [
  { id: "denuncias", label: "Denúncias" },
  { id: "seguranca", label: "Segurança" },
  { id: "integridade", label: "Integridade" },
  { id: "acessos", label: "Acessos recusados" },
  { id: "dados", label: "Dados pessoais" },
  { id: "contestacoes", label: "Contestações" },
  { id: "medidas", label: "Medidas" },
  { id: "responsaveis", label: "Responsáveis" },
  { id: "registro", label: "Registro" },
] as const;
export type ReviewTab = (typeof REVIEW_TABS)[number]["id"];
export const isReviewTab = (v: unknown): v is ReviewTab => REVIEW_TABS.some((t) => t.id === v);
const CASE_TAB: Partial<Record<ReviewTab, CaseKind>> = { denuncias: "report", seguranca: "security", dados: "data", contestacoes: "appeal" };
export const caseKindOf = (tab: ReviewTab) => CASE_TAB[tab] ?? null;

const PENDING_ALERT = ["answered", "waiting", "technical"] as const;

/** Quantos itens esperam uma pessoa em cada fila. */
export async function reviewCounts(): Promise<Partial<Record<ReviewTab, number>>> {
  const [cases, alerts] = await Promise.all([
    db.select({ kind: safetyCases.kind, value: count() }).from(safetyCases).where(ne(safetyCases.status, "closed")).groupBy(safetyCases.kind),
    db.select({ denied: sql<boolean>`${integrityEvents.category} = 'authorship'`, value: count() }).from(integrityEvents).where(inArray(integrityEvents.status, [...PENDING_ALERT])).groupBy(sql`1`),
  ]);
  const by = (k: CaseKind) => Number(cases.find((c) => c.kind === k)?.value ?? 0);
  const alert = (denied: boolean) => Number(alerts.find((a) => a.denied === denied)?.value ?? 0);
  return { denuncias: by("report"), seguranca: by("security"), dados: by("data"), contestacoes: by("appeal"), integridade: alert(false), acessos: alert(true) };
}

/** Urgentes primeiro, depois os mais antigos; encerrados no fim. */
export async function listCases(kind: CaseKind) {
  return db
    .select({ id: safetyCases.id, code: safetyCases.code, category: safetyCases.category, status: safetyCases.status, priority: safetyCases.priority, involvesMinor: safetyCases.involvesMinor, outcome: safetyCases.outcome, dueAt: safetyCases.dueAt, createdAt: safetyCases.createdAt })
    .from(safetyCases)
    .where(eq(safetyCases.kind, kind))
    .orderBy(sql`(${safetyCases.status} = 'closed')`, sql`(${safetyCases.priority} = 'urgent') desc`, sql`case when ${safetyCases.status} = 'closed' then null else ${safetyCases.createdAt} end asc nulls last`, desc(safetyCases.createdAt))
    .limit(200);
}

export async function listAlerts(denied: boolean) {
  const about = denied ? eq(integrityEvents.category, "authorship") : ne(integrityEvents.category, "authorship");
  const [rows, rules] = await Promise.all([
    db.select().from(integrityEvents).where(about).orderBy(sql`case ${integrityEvents.status} when 'answered' then 0 when 'technical' then 1 when 'waiting' then 2 else 3 end`, asc(integrityEvents.createdAt)).limit(200),
    // Quantos avisos de cada regra eram alarme falso: serve para afrouxar a regra.
    db.select({ rule: integrityEvents.rule, closed: sql<number>`count(*) filter (where ${integrityEvents.status} = 'closed')::int`, confirmed: sql<number>`count(*) filter (where ${integrityEvents.status} = 'confirmed')::int` }).from(integrityEvents).where(about).groupBy(integrityEvents.rule),
  ]);
  return { rows, rules: rules.map((r) => ({ rule: r.rule, closed: Number(r.closed), confirmed: Number(r.confirmed) })).filter((r) => r.closed + r.confirmed > 0) };
}

/** Abrir um caso ou alerta fica registrado, uma vez por hora por pessoa (Termos, 28). */
export async function auditOpen(actorId: string, target: string, subjectId: string | null): Promise<void> {
  const [recent] = await db
    .select({ id: trustAuditLog.id })
    .from(trustAuditLog)
    .where(and(eq(trustAuditLog.actorId, actorId), eq(trustAuditLog.action, "open"), eq(trustAuditLog.target, target), gte(trustAuditLog.createdAt, new Date(Date.now() - 3600_000))))
    .limit(1);
  if (!recent) await recordAudit({ actorId, action: "open", target, subjectId });
}

async function personOf(id: string | null) {
  if (!id || id === DELETED_USER_ID) return null;
  const [row] = await db.select({ id: users.id, name: users.name, email: users.email, band: users.ageBand }).from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}
const measuresOf = (userId: string) => db.select().from(accountMeasures).where(eq(accountMeasures.userId, userId)).orderBy(desc(accountMeasures.createdAt)).limit(20);

export async function loadCaseForReview(id: string) {
  const [row] = await db.select().from(safetyCases).where(eq(safetyCases.id, id)).limit(1);
  if (!row) return null;
  const [subject, trail, measures] = await Promise.all([personOf(row.subjectId), trailOf(`case:${row.id}`), row.subjectId ? measuresOf(row.subjectId) : []]);
  return { row, subject, trail, measures };
}

export async function loadAlertForReview(id: string) {
  const [row] = await db.select().from(integrityEvents).where(eq(integrityEvents.id, id)).limit(1);
  if (!row) return null;
  const [person, answers, decisions, trail, measures] = await Promise.all([
    personOf(row.userId),
    db.select().from(integrityResponses).where(eq(integrityResponses.eventId, id)).orderBy(asc(integrityResponses.createdAt)),
    db.select().from(integrityDecisions).where(eq(integrityDecisions.eventId, id)).orderBy(asc(integrityDecisions.createdAt)),
    trailOf(`alert:${id}`),
    measuresOf(row.userId),
  ]);
  return { row, person, answers, decisions, trail, measures };
}

const auditRow = { id: trustAuditLog.id, action: trustAuditLog.action, target: trustAuditLog.target, note: trustAuditLog.note, createdAt: trustAuditLog.createdAt, actor: users.name };
const trailOf = (target: string) => db.select(auditRow).from(trustAuditLog).leftJoin(users, eq(users.id, trustAuditLog.actorId)).where(eq(trustAuditLog.target, target)).orderBy(desc(trustAuditLog.createdAt)).limit(50);
/** O registro da equipe de revisão e as decisões da moderação do Faz Parte, juntos. */
export async function listAudit() {
  const [trust, stories] = await Promise.all([
    db.select(auditRow).from(trustAuditLog).leftJoin(users, eq(users.id, trustAuditLog.actorId)).orderBy(desc(trustAuditLog.createdAt)).limit(150),
    db
      .select({ id: eetStoryEvents.id, action: sql<string>`'story.' || ${eetStoryEvents.action}`, target: sql<string>`'story:' || ${eetStoryEvents.storyId}`, note: eetStoryEvents.note, createdAt: eetStoryEvents.createdAt, actor: users.name })
      .from(eetStoryEvents)
      .innerJoin(users, eq(users.id, eetStoryEvents.actorId))
      .where(inArray(eetStoryEvents.action, ["start_review", "approve", "publish", "reject", "unpublish", "back_to_review", "edited", "cover_removed", "correction_done", "correction_declined"]))
      .orderBy(desc(eetStoryEvents.createdAt))
      .limit(100),
  ]);
  return [...trust, ...stories].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 200);
}

export async function listMeasures() {
  const active = and(isNull(accountMeasures.revokedAt), or(isNull(accountMeasures.endsAt), gt(accountMeasures.endsAt, new Date())));
  return db
    .select({ measure: accountMeasures, name: users.name, active: sql<boolean>`${active}` })
    .from(accountMeasures)
    .innerJoin(users, eq(users.id, accountMeasures.userId))
    .orderBy(desc(accountMeasures.createdAt))
    .limit(200);
}

/** Pedidos aos responsáveis: conta e relatos. Sem nome nem e-mail de ninguém, só a situação. */
export async function listGuardianRequests() {
  const [accounts, stories] = await Promise.all([
    db.select({ id: accountGuardians.id, decision: accountGuardians.decision, expiresAt: accountGuardians.expiresAt, createdAt: accountGuardians.createdAt }).from(accountGuardians).orderBy(desc(accountGuardians.createdAt)).limit(100),
    db.select({ id: eetGuardianRequests.id, decision: eetGuardianRequests.decision, expiresAt: eetGuardianRequests.expiresAt, createdAt: eetGuardianRequests.createdAt }).from(eetGuardianRequests).orderBy(desc(eetGuardianRequests.createdAt)).limit(100),
  ]);
  return [...accounts.map((r) => ({ ...r, about: "Conta de menor de 12 anos" })), ...stories.map((r) => ({ ...r, about: "Relato no Faz Parte" }))].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
