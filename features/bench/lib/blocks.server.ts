import "server-only";

import { and, asc, count, desc, eq, gte, isNotNull, isNull, lt, lte, ne, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { db } from "@/db/client";
import {
  anatixLabs,
  anatixSessions,
  boardCardAssignees,
  boardCards,
  boards,
  calendarEventDocuments,
  calendarEvents,
  documents,
  milestones,
  teamMembers,
  testExecutions,
  tests,
  trainingSessionAttendees,
  trainingSessions,
  users,
} from "@/db/schema";
import { myReviews } from "@/features/engrena/collaboration/lib/collaboration.server";
import { connectionsOf } from "@/features/engrena/connections/lib/links.server";
import { listMyTasks } from "@/features/engrena/overview/lib/my-tasks.server";
import { listRecent } from "@/features/engrena/shared/lib/recent.server";
import { resourceHref } from "@/features/engrena/shared/resources";
import { PHASE_LABEL, pct, showCode, weakThemes } from "@/features/ensino/lib/exam-core";
import { examResults, findManagedExam, listExams } from "@/features/ensino/lib/exams.server";
import { listTeachingDocs } from "@/features/ensino/lib/lessons.server";
import { brasiliaToday, dateLabel, type NectaEvent } from "@/features/events/lib/event-core";
import { getEvents } from "@/features/events/lib/events.server";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { showliveFetch } from "@/features/showlive/lib/client";
import type { ShowLiveEvent, ShowLiveOverview } from "@/features/showlive/lib/types";
import { SHOWLIVE_URL } from "@/features/showlive/lib/url";
import { competitionOf } from "@/features/stagebook/leagues/lib/implemented";
import { creatorScopeWhere, scopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { isStaffRole } from "@/features/stagebook/lib/team-permissions";
import { getActiveSessionRef, getUpcomingDutiesFor } from "@/features/stagebook/lib/training-queries";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import { describeError } from "@/lib/security/log";
import type { NavCompetition } from "@/features/stagebook/shell/nav-model";
import { dayLabel } from "./time";
import type { EventFacts, LeagueFacts, LessonFacts } from "./thread";

const DAY = 86_400_000;

/**
 * Um bloco que falha não derruba os outros: devolve `null` e a tela avisa só
 * naquele pedaço.
 */
export async function attempt<T>(what: string, load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[bancada] ${what}:`, describeError(error));
    return null;
  }
}

/* ---------------------------------------------------------------- o que fazer */

export type BenchTask = { id: string; boardId: string; title: string; dueAt: string | null; priority: string; board: string; href: string };

export async function loadTasks(scope: StagebookScope): Promise<{ items: BenchTask[]; total: number }> {
  const all = await listMyTasks(scope);
  return {
    total: all.length,
    items: all.slice(0, 12).map((t) => ({ id: t.id, boardId: t.boardId, title: t.title, dueAt: t.dueAt, priority: t.priority, board: t.boardName, href: t.href })),
  };
}

/* ------------------------------------------------------------------- agenda */

export type AgendaRow = { id: string; kind: "evento" | "meta" | "funcao" | "sessao"; title: string; at: string; allDay: boolean; detail: string | null; href: string };

export async function loadAgenda(scope: StagebookScope): Promise<{ rows: AgendaRow[]; far: AgendaRow | null; live: { title: string; href: string } | null }> {
  const now = new Date();
  // Um evento que começou há pouco ainda é o assunto do dia.
  const from = new Date(now.getTime() - 3 * 3_600_000);
  const until = new Date(now.getTime() + 14 * DAY);
  const teamId = scope.type === "team" ? scope.teamId : null;
  const eventScope = scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId });
  const columns = { id: calendarEvents.id, title: calendarEvents.title, at: calendarEvents.startAt, allDay: calendarEvents.allDay, location: calendarEvents.location };
  const toRow = (e: { id: string; title: string; at: Date; allDay: boolean; location: string | null }): AgendaRow => ({
    id: e.id,
    kind: "evento",
    title: e.title,
    at: e.at.toISOString(),
    allDay: e.allDay,
    detail: e.location,
    href: resourceHref("event", e.id, { date: e.at.toISOString() }),
  });
  const [events, goals, duties, session, [competition]] = await Promise.all([
    db.select(columns).from(calendarEvents).where(and(eventScope, gte(calendarEvents.startAt, from), lte(calendarEvents.startAt, until))).orderBy(asc(calendarEvents.startAt)).limit(8),
    db
      .select({ id: milestones.id, title: milestones.name, at: milestones.dueAt })
      .from(milestones)
      .where(and(scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId }), isNull(milestones.completedAt), gte(milestones.dueAt, from), lte(milestones.dueAt, until)))
      .orderBy(asc(milestones.dueAt))
      .limit(4),
    teamId ? getUpcomingDutiesFor(teamId, scope.userId) : Promise.resolve([]),
    teamId ? getActiveSessionRef(teamId) : Promise.resolve(null),
    db.select(columns).from(calendarEvents).where(and(eventScope, eq(calendarEvents.type, "competicao"), gte(calendarEvents.startAt, until))).orderBy(asc(calendarEvents.startAt)).limit(1),
  ]);
  const rows: AgendaRow[] = [
    ...events.map(toRow),
    ...goals.map((g) => ({ id: g.id, kind: "meta" as const, title: g.title, at: g.at!.toISOString(), allDay: true, detail: "Prazo da meta", href: "/dashboard/labels" })),
    ...duties
      .filter((d) => d.when && new Date(d.when) <= until)
      .map((d) => ({ id: d.sessionId, kind: "funcao" as const, title: d.duties.map((x) => x.label).join(" e "), at: d.when!, allDay: false, detail: `Sua função em ${d.sessionTitle}`, href: `/dashboard/team/${teamId}/treinos/${d.sessionId}` })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return { rows, far: competition ? toRow(competition) : null, live: session && { title: session.title, href: `/dashboard/team/${teamId}/treinos/${session.id}` } };
}

/* ------------------------------------------------------------ esperando você */

export type DecisionRow = { id: string; title: string; detail: string; href: string };

export async function loadDecisions(scope: StagebookScope): Promise<DecisionRow[]> {
  if (scope.type !== "team") return [];
  const now = new Date();
  const week = new Date(now.getTime() + 7 * DAY);
  const staff = isStaffRole(scope.role);
  const [reviews, drafts, goals, late] = await Promise.all([
    myReviews(scope, { pendingOnly: true }),
    staff
      ? db
          .select({ id: trainingSessions.id, title: trainingSessions.title })
          .from(trainingSessions)
          .where(and(eq(trainingSessions.teamId, scope.teamId), ne(trainingSessions.status, "encerrada"), eq(trainingSessions.kind, "competicao"), isNull(trainingSessions.rosterPublishedAt)))
          .limit(3)
      : Promise.resolve([]),
    staff
      ? db
          .select({ id: milestones.id, name: milestones.name, dueAt: milestones.dueAt, criteria: milestones.criteria })
          .from(milestones)
          .where(and(eq(milestones.teamId, scope.teamId), isNull(milestones.completedAt), lte(milestones.dueAt, week)))
          .orderBy(asc(milestones.dueAt))
          .limit(3)
      : Promise.resolve([]),
    staff
      ? db
          .select({ value: count() })
          .from(boardCards)
          .innerJoin(boards, eq(boards.id, boardCards.boardId))
          .where(and(eq(boards.teamId, scope.teamId), isNull(boardCards.completedAt), lt(boardCards.dueAt, now)))
      : Promise.resolve([]),
  ]);
  const overdue = late[0]?.value ?? 0;
  return [
    ...reviews.received.slice(0, 4).map((r) => ({ id: `rev-${r.id}`, title: `Revisar “${r.resource!.title}”`, detail: "Alguém da equipe pediu a sua revisão.", href: r.resource!.href })),
    ...drafts.map((s) => ({ id: `esc-${s.id}`, title: `Publicar a escala de “${s.title}”`, detail: "A equipe só vê as funções depois de publicada.", href: `/dashboard/team/${scope.teamId}/treinos/${s.id}` })),
    ...goals.map((g) => {
      const open = g.criteria.filter((c) => !c.done).length;
      return { id: `meta-${g.id}`, title: `Meta “${g.name}” ${g.dueAt! < now ? "venceu" : "vence"} ${dayLabel(g.dueAt!)}`, detail: open ? `${open} de ${g.criteria.length} critérios ainda abertos.` : "Todos os critérios foram cumpridos: falta só concluir.", href: "/dashboard/labels" };
    }),
    ...(overdue ? [{ id: "atrasadas", title: overdue === 1 ? "1 tarefa da equipe atrasou" : `${overdue} tarefas da equipe atrasaram`, detail: "Redistribua ou mude o prazo no Kanban.", href: "/dashboard/kanban" }] : []),
  ];
}

/* -------------------------------------------------------------- integrantes */

export type MemberRow = { id: string; name: string; role: string; open: number; late: number; done: number; runs: number; present: boolean | null };

export async function loadMembers(teamId: string): Promise<{ rows: MemberRow[]; lastSession: string | null }> {
  const now = new Date();
  const week = new Date(now.getTime() - 7 * DAY);
  const [people, cards, runs, [session]] = await Promise.all([
    db.select({ id: users.id, name: users.name, role: teamMembers.role }).from(teamMembers).innerJoin(users, eq(users.id, teamMembers.userId)).where(eq(teamMembers.teamId, teamId)).orderBy(asc(teamMembers.joinedAt)).limit(40),
    db
      .select({
        id: boardCardAssignees.userId,
        open: sql<number>`count(*) filter (where ${boardCards.completedAt} is null)`.mapWith(Number),
        late: sql<number>`count(*) filter (where ${boardCards.completedAt} is null and ${boardCards.dueAt} < ${now.toISOString()})`.mapWith(Number),
        done: sql<number>`count(*) filter (where ${boardCards.completedAt} >= ${week.toISOString()})`.mapWith(Number),
      })
      .from(boardCardAssignees)
      .innerJoin(boardCards, eq(boardCards.id, boardCardAssignees.cardId))
      .innerJoin(boards, eq(boards.id, boardCards.boardId))
      .where(eq(boards.teamId, teamId))
      .groupBy(boardCardAssignees.userId),
    db
      .select({ id: testExecutions.createdBy, value: count() })
      .from(testExecutions)
      .innerJoin(tests, eq(tests.id, testExecutions.testId))
      .where(and(eq(tests.teamId, teamId), gte(testExecutions.createdAt, week)))
      .groupBy(testExecutions.createdBy),
    db
      .select({ id: trainingSessions.id, title: trainingSessions.title })
      .from(trainingSessions)
      .where(and(eq(trainingSessions.teamId, teamId), eq(trainingSessions.status, "encerrada"), isNotNull(trainingSessions.endedAt)))
      .orderBy(desc(trainingSessions.endedAt))
      .limit(1),
  ]);
  const present = session ? new Set((await db.select({ id: trainingSessionAttendees.userId }).from(trainingSessionAttendees).where(eq(trainingSessionAttendees.sessionId, session.id))).map((a) => a.id)) : null;
  return {
    lastSession: session?.title ?? null,
    rows: people.map((p) => {
      const c = cards.find((x) => x.id === p.id);
      return { id: p.id, name: p.name ?? "Sem nome", role: p.role, open: c?.open ?? 0, late: c?.late ?? 0, done: c?.done ?? 0, runs: runs.find((x) => x.id === p.id)?.value ?? 0, present: present && present.has(p.id) };
    }),
  };
}

/* ------------------------------------------------------- telemetria e metas */

export async function loadTelemetry(scope: StagebookScope) {
  return db
    .select({ id: anatixSessions.id, labId: anatixLabs.id, lab: anatixLabs.name, robot: anatixSessions.robotName, frames: anatixSessions.frameCount, dropped: anatixSessions.droppedFrames, startedAt: anatixSessions.startedAt, endedAt: anatixSessions.endedAt })
    .from(anatixSessions)
    .innerJoin(anatixLabs, eq(anatixLabs.id, anatixSessions.labId))
    .where(creatorScopeWhere(scope, { userId: anatixLabs.userId, teamId: anatixLabs.teamId }))
    .orderBy(desc(anatixSessions.startedAt))
    .limit(4);
}

export async function loadGoals(scope: StagebookScope) {
  const rows = await db
    .select({ id: milestones.id, name: milestones.name, dueAt: milestones.dueAt, criteria: milestones.criteria })
    .from(milestones)
    .where(and(scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId }), isNull(milestones.completedAt)))
    .orderBy(sql`${milestones.dueAt} asc nulls last`)
    .limit(4);
  return rows.map(({ criteria, ...m }) => ({ ...m, dueAt: m.dueAt?.toISOString() ?? null, done: criteria.filter((c) => c.done).length, total: criteria.length }));
}

export const loadRecent = (scope: StagebookScope) => listRecent(scope, 6);

/* ------------------------------------------------------------------- ensino */

export async function loadLesson(scope: StagebookScope): Promise<LessonFacts> {
  const [docs, exams] = await Promise.all([listTeachingDocs(scope), listExams(scope, undefined, 30)]);
  const current = exams.find((e) => e.answered > 0 && e.phase !== "rascunho") ?? exams.find((e) => e.phase === "aberta" || e.phase === "agendada") ?? exams[0] ?? null;
  const plan = docs.find((d) => d.kind === "plano") ?? docs[0] ?? null;
  const row = current?.answered ? await findManagedExam(scope, current.id) : null;
  const [weak] = row ? weakThemes((await examResults(row)).themes) : [];
  const card = current ? (await connectionsOf(scope, current.kind === "simulado" ? "mock" : "exam", current.id)).find((l) => l.resource.kind === "card")?.resource : null;
  const [state] = card ? await db.select({ done: boardCards.completedAt }).from(boardCards).where(eq(boardCards.id, card.id)).limit(1) : [];
  return {
    plan: plan && { title: plan.title || "Sem título", href: `/dashboard/documents/${plan.id}`, updatedAt: plan.updatedAt },
    exam: current && {
      id: current.id,
      title: current.title,
      phase: PHASE_LABEL[current.phase],
      answered: current.answered,
      code: current.code ? showCode(current.code) : null,
      weak: weak ? { theme: weak.theme, pct: pct(weak.correct, weak.total) } : null,
    },
    review: card ? { title: card.title, href: card.href, done: !!state?.done } : null,
  };
}

/* ------------------------------------------------------------------ eventos */

export async function loadShowLive(): Promise<ShowLiveEvent[]> {
  const { events } = await showliveFetch<ShowLiveOverview>("/api/v1/events");
  const order = { live: 0, draft: 1, finished: 2 } as const;
  return [...events].sort((a, b) => order[a.status] - order[b.status] || b.updatedAt.localeCompare(a.updatedAt));
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** O próximo evento do calendário e o que já saiu dele. */
export async function loadEventFacts(scope: StagebookScope, live: ShowLiveEvent[] | null): Promise<EventFacts> {
  const now = new Date();
  const [event] = await db
    .select({ id: calendarEvents.id, title: calendarEvents.title, at: calendarEvents.startAt, location: calendarEvents.location })
    .from(calendarEvents)
    .where(and(scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }), eq(calendarEvents.type, "competicao"), gte(calendarEvents.startAt, new Date(now.getTime() - DAY / 2))))
    .orderBy(asc(calendarEvents.startAt))
    .limit(1);
  const [links, [attached]] = event
    ? await Promise.all([
        connectionsOf(scope, "event", event.id),
        db.select({ id: documents.id, title: documents.title }).from(calendarEventDocuments).innerJoin(documents, eq(documents.id, calendarEventDocuments.documentId)).where(and(eq(calendarEventDocuments.eventId, event.id), isNull(documents.deletedAt))).limit(1),
      ])
    : [[], []];
  const board = links.find((l) => l.resource.kind === "board")?.resource;
  const page = links.find((l) => l.resource.kind === "document")?.resource ?? (attached ? { title: attached.title, href: `/dashboard/documents/${attached.id}` } : null);
  // O ShowLive não guarda a data: casa pelo nome, que é o que a pessoa reconhece.
  const twin = event && live?.find((e) => plain(event.title).startsWith(plain(e.name).slice(0, 12)));
  return {
    event: event ? { id: event.id, title: event.title, at: event.at.toISOString(), location: event.location, href: resourceHref("event", event.id, { date: event.at.toISOString() }) } : null,
    board: board ? { title: board.title, href: board.href } : null,
    page: page ? { title: page.title, href: page.href } : null,
    live: twin ? { name: twin.name, status: twin.status, href: twin.liveUrl ?? twin.hubUrl } : null,
    showliveUrl: SHOWLIVE_URL,
  };
}

export type LeagueRow = { id: string; name: string; key: NavCompetition["key"] | null; label: string | null; relation: string; season: string | null };

export async function loadLeagues(userId: string): Promise<LeagueRow[]> {
  return (await getUserLeagues(userId)).map((l) => {
    const key = competitionOf({ code: l.code.trim(), name: l.name.trim() }) ?? null;
    return { id: l.leagueId, name: l.name.trim(), key, label: key ? COMPETICOES[key].nome : null, relation: l.relationType === "participante" ? "Você participa" : "Você acompanha", season: l.season };
  });
}

/** Eventos publicados no NECTA que ainda não terminaram; os das ligas da pessoa vêm primeiro. */
export async function loadCompetitions(userId: string): Promise<{ events: (NectaEvent & { mine: boolean })[]; off: boolean }> {
  const [{ state, events }, mine] = await Promise.all([getEvents(), loadLeagues(userId)]);
  if (state === "error") throw new Error("NECTA indisponível");
  const labels = new Set(mine.map((l) => l.label?.toUpperCase()));
  const today = brasiliaToday();
  const open = events.filter((e) => e.end >= today && e.status !== "cancelado").map((e) => ({ ...e, mine: !!e.league && labels.has(e.league) }));
  return { off: state !== "ok", events: open.sort((a, b) => Number(b.mine) - Number(a.mine) || a.start.localeCompare(b.start)).slice(0, 5) };
}

export async function loadLeagueFacts(scope: StagebookScope, competition: NavCompetition | null): Promise<LeagueFacts> {
  const [{ events }, recent] = await Promise.all([getEvents().catch(() => ({ events: [] as NectaEvent[] })), listRecent(scope, 1)]);
  const today = brasiliaToday();
  const next = competition && events.find((e) => e.league === competition.label && e.start >= today && e.status !== "cancelado");
  return {
    league: competition && { key: competition.key, label: competition.label, full: COMPETICOES[competition.key].full },
    nextEvent: next ? { title: next.title, href: `/news/${encodeURIComponent(next.slug)}`, at: dateLabel(next) } : null,
    started: recent[0] ? { title: recent[0].title, href: recent[0].href } : null,
  };
}

