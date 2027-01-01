import "server-only";

import { and, asc, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  accountEvents,
  accountMeasures,
  documents,
  eetGuardianRequests,
  eetStories,
  exams,
  integrityDecisions,
  integrityEvents,
  integrityResponses,
  legalAcceptances,
  safetyCases,
  teachingDocs,
  teachingTrails,
  teamMembers,
  teams,
} from "@/db/schema";
import { latestGuardianRequest } from "./account-guardian.server";

/** Leitura da Central: tudo filtra pela pessoa da sessão. */

/** Equipes, quantas pessoas veem cada espaço, e o que está aberto fora do painel. */
export async function getAccessOverview(userId: string) {
  const mine = await db
    .select({
      id: teams.id,
      name: teams.name,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
      members: sql<number>`(select count(*) from team_members m where m.team_id = "teams"."id")::int`,
      staff: sql<number>`(select count(*) from team_members m where m.team_id = "teams"."id" and m.role in ('owner', 'mentor'))::int`,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(eq(teamMembers.userId, userId))
    .orderBy(asc(teams.name));

  const [stories, lessons, trails, openExams] = await Promise.all([
    db.select({ id: eetStories.id, title: eetStories.title, slug: eetStories.slug, anonymous: eetStories.anonymous }).from(eetStories).where(and(eq(eetStories.authorId, userId), eq(eetStories.status, "published"), isNull(eetStories.removalRequestedAt))),
    db.select({ id: documents.id, title: teachingDocs.publishedTitle, slug: teachingDocs.slug }).from(teachingDocs).innerJoin(documents, eq(documents.id, teachingDocs.documentId)).where(and(isNotNull(teachingDocs.slug), or(eq(documents.userId, userId), eq(documents.createdBy, userId)))),
    db.select({ id: teachingTrails.id, title: teachingTrails.title, slug: teachingTrails.slug }).from(teachingTrails).where(and(eq(teachingTrails.userId, userId), isNotNull(teachingTrails.slug))),
    db.select({ id: exams.id, title: exams.title }).from(exams).where(and(eq(exams.userId, userId), eq(exams.status, "open"), isNotNull(exams.code))),
  ]);
  return {
    teams: mine.map((t) => ({ ...t, members: Number(t.members), staff: Number(t.staff) })),
    open: [
      ...stories.map((s) => ({ id: s.id, what: s.anonymous ? "Relato anônimo no Faz Parte" : "Relato no Faz Parte", title: s.title, seen: "Qualquer pessoa", href: `/faz-parte/relatos/${s.slug}`, manage: "/faz-parte/relatos/meus" })),
      ...lessons.map((l) => ({ id: l.id, what: "Aula publicada", title: l.title ?? "Sem título", seen: "Quem tem o link", href: `/aula/${l.slug}`, manage: "/dashboard/ensino/planos" })),
      ...trails.map((t) => ({ id: t.id, what: "Trilha de aulas publicada", title: t.title, seen: "Quem tem o link", href: `/aula/trilha/${t.slug}`, manage: "/dashboard/ensino/planos" })),
      ...openExams.map((e) => ({ id: e.id, what: "Prova aberta", title: e.title, seen: "Quem tem o código", href: `/dashboard/ensino/provas/${e.id}`, manage: `/dashboard/ensino/provas/${e.id}` })),
    ],
  };
}

export const HISTORY_PAGE = 40;
export async function getHistory(userId: string, page: number) {
  const rows = await db
    .select({ id: accountEvents.id, kind: accountEvents.kind, data: accountEvents.data, createdAt: accountEvents.createdAt })
    .from(accountEvents)
    .where(eq(accountEvents.userId, userId))
    .orderBy(desc(accountEvents.createdAt), desc(accountEvents.id))
    .limit(HISTORY_PAGE + 1)
    .offset((page - 1) * HISTORY_PAGE);
  return { rows: rows.slice(0, HISTORY_PAGE), more: rows.length > HISTORY_PAGE };
}

export async function getConsents(userId: string) {
  const [acceptances, guardian, stories] = await Promise.all([
    db.select({ version: legalAcceptances.version, at: legalAcceptances.acceptedAt }).from(legalAcceptances).where(eq(legalAcceptances.userId, userId)).orderBy(desc(legalAcceptances.acceptedAt)),
    latestGuardianRequest(userId),
    db
      .select({ id: eetGuardianRequests.id, title: eetStories.title, decision: eetGuardianRequests.decision, decidedAt: eetGuardianRequests.decidedAt, createdAt: eetGuardianRequests.createdAt, expiresAt: eetGuardianRequests.expiresAt })
      .from(eetGuardianRequests)
      .innerJoin(eetStories, eq(eetStories.id, eetGuardianRequests.storyId))
      .where(eq(eetStories.authorId, userId))
      .orderBy(desc(eetGuardianRequests.createdAt))
      .limit(30),
  ]);
  return { acceptances, guardian, stories };
}

export async function getMyCases(userId: string) {
  return db
    .select({ id: safetyCases.id, code: safetyCases.code, kind: safetyCases.kind, category: safetyCases.category, status: safetyCases.status, outcome: safetyCases.outcome, response: safetyCases.response, dueAt: safetyCases.dueAt, createdAt: safetyCases.createdAt })
    .from(safetyCases)
    .where(eq(safetyCases.reporterId, userId))
    .orderBy(desc(safetyCases.createdAt))
    .limit(50);
}

/** Medidas sobre a conta, sem dizer quem decidiu nem se houve denúncia. */
export async function getMyMeasures(userId: string) {
  return db
    .select({ id: accountMeasures.id, kind: accountMeasures.kind, scopes: accountMeasures.scopes, rule: accountMeasures.rule, reason: accountMeasures.reason, endsAt: accountMeasures.endsAt, revokedAt: accountMeasures.revokedAt, createdAt: accountMeasures.createdAt })
    .from(accountMeasures)
    .where(eq(accountMeasures.userId, userId))
    .orderBy(desc(accountMeasures.createdAt))
    .limit(50);
}
export type MyMeasure = Awaited<ReturnType<typeof getMyMeasures>>[number];

export async function getMyAlerts(userId: string) {
  const alerts = await db.select().from(integrityEvents).where(eq(integrityEvents.userId, userId)).orderBy(desc(integrityEvents.createdAt)).limit(30);
  if (!alerts.length) return [];
  const ids = alerts.map((a) => a.id);
  const [answers, decisions] = await Promise.all([
    db.select().from(integrityResponses).where(inArray(integrityResponses.eventId, ids)).orderBy(asc(integrityResponses.createdAt)),
    db.select({ id: integrityDecisions.id, eventId: integrityDecisions.eventId, decision: integrityDecisions.decision, message: integrityDecisions.message, createdAt: integrityDecisions.createdAt }).from(integrityDecisions).where(inArray(integrityDecisions.eventId, ids)).orderBy(asc(integrityDecisions.createdAt)),
  ]);
  return alerts.map((a) => ({ ...a, answers: answers.filter((r) => r.eventId === a.id), decisions: decisions.filter((d) => d.eventId === a.id) }));
}
export type MyAlert = Awaited<ReturnType<typeof getMyAlerts>>[number];
