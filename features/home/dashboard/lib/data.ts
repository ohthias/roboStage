import "server-only";
import { describeError } from "@/lib/security/log";

import { and, asc, count, desc, eq, gte, isNotNull, isNull, lt, lte, ne, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireOnboardingComplete } from "@/features/onboarding/lib/status";
import { db } from "@/db/client";
import {
  users,
  leagues,
  userLeagueInterests,
  testExecutions,
  tests,
  documents,
  calendarEvents,
  boardCards,
  boardCardAssignees,
  boardColumns,
  boards,
  milestones,
  teams,
  teamMembers,
  trainingSessions,
  trainingSessionAttendees,
} from "@/db/schema";
import {
  requireAuthenticatedUser,
  resolveStagebookScope,
} from "@/features/stagebook/lib/scope";
import { creatorScopeWhere, scopeWhere } from "@/features/stagebook/lib/permissions";
import { isStaffRole } from "@/features/stagebook/lib/team-permissions";
import { getActiveSessionRef, getUpcomingDutiesFor } from "@/features/stagebook/lib/training-queries";
import { scoreExecutions } from "@/features/stagebook/lib/training-core";
import { getMyTeamsSummary, getTeamActivity } from "@/features/stagebook/lib/team-queries";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { showliveFetch } from "@/features/showlive/lib/client";
import type { ShowLiveEvent, ShowLiveOverview } from "@/features/showlive/lib/types";

/* ------------------------------------------------------------------ */
/*  Datas                                                              */
/* ------------------------------------------------------------------ */

function startOfWeek(offsetWeeks = 0) {
  const d = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() - day + (day === 0 ? -6 : 1) + offsetWeeks * 7);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfDay(offsetDays = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type { PersonaType };

/** Meta de execuções por semana usada nos anéis de progresso. */
export const WEEKLY_EXECUTION_GOAL = 10;

export type TestPerformance = {
  testId: string;
  name: string;
  runs: number;
  avg: number | null;
  best: number | null;
  last: number | null;
  /** Última nota menos a média das anteriores (null = sem base). */
  trend: number | null;
};

export type AttentionItem = {
  id: string;
  kind: "roster" | "milestone" | "overdue";
  title: string;
  detail: string;
  href: string;
};

/* ------------------------------------------------------------------ */
/*  Consulta principal                                                 */
/* ------------------------------------------------------------------ */

/**
 * Dados da home do dashboard. O que roda depende de quem vê:
 * - espaço de equipe liga sessão, escala, metas, feed e presença;
 * - staff (owner/mentor) recebe o bloco "Precisa de você";
 * - pontuação por teste só para mentor e competidor (é a consulta mais cara);
 * - ShowLive só para organizador; lista de equipes só no espaço pessoal.
 */
export async function getDashboardData() {
  // Mesma regra do guard de (protected)/layout.tsx, antes das consultas pesadas.
  await requireOnboardingComplete();
  const userId = await requireAuthenticatedUser();
  const currentUser = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  // Já garantido pelo guard acima; mantém o tipo estreitado.
  if (!currentUser) redirect("/onboarding");

  // Só escolhe o layout da home. O que a conta pode usar sai de getAccountAccess, que não
  // trata quem ainda não tem tipo como entusiasta.
  const persona: PersonaType = currentUser.personaType ?? "entusiasta";
  const scope = await resolveStagebookScope();
  const teamId = scope.type === "team" ? scope.teamId : null;
  const role = scope.type === "team" ? scope.role : null;
  const isStaff = role ? isStaffRole(role) : false;
  const wantsPerformance = persona === "mentor_tecnico" || persona === "competidor";

  const testScope = creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
  const documentScope = scopeWhere(scope, { userId: documents.userId, teamId: documents.teamId });
  const eventScope = scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId });
  const boardScope = scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId });
  const milestoneScope = scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId });

  const now = new Date();
  const in7days = new Date(now.getTime() + 7 * 86_400_000);
  const execCount = (where: ReturnType<typeof and>) =>
    db
      .select({ value: count() })
      .from(testExecutions)
      .innerJoin(tests, eq(tests.id, testExecutions.testId))
      .where(where)
      .then((rows) => rows[0]?.value ?? 0);

  // Cards com prazo e ainda abertos; na equipe, só os atribuídos a mim.
  const pendingCardsQuery = teamId
    ? db
        .select({
          id: boardCards.id,
          title: boardCards.title,
          dueAt: boardCards.dueAt,
          priority: boardCards.priority,
          boardId: boardCards.boardId,
          boardName: boards.name,
          columnName: boardColumns.name,
        })
        .from(boardCardAssignees)
        .innerJoin(boardCards, eq(boardCards.id, boardCardAssignees.cardId))
        .innerJoin(boards, eq(boards.id, boardCards.boardId))
        .innerJoin(boardColumns, eq(boardColumns.id, boardCards.columnId))
        .where(
          and(
            eq(boardCardAssignees.userId, userId),
            eq(boards.teamId, teamId),
            isNotNull(boardCards.dueAt),
            isNull(boardCards.completedAt),
          ),
        )
        .orderBy(asc(boardCards.dueAt))
        .limit(5)
    : db
        .select({
          id: boardCards.id,
          title: boardCards.title,
          dueAt: boardCards.dueAt,
          priority: boardCards.priority,
          boardId: boardCards.boardId,
          boardName: boards.name,
          columnName: boardColumns.name,
        })
        .from(boardCards)
        .innerJoin(boards, eq(boards.id, boardCards.boardId))
        .innerJoin(boardColumns, eq(boardColumns.id, boardCards.columnId))
        .where(and(boardScope, isNotNull(boardCards.dueAt), isNull(boardCards.completedAt)))
        .orderBy(asc(boardCards.dueAt))
        .limit(5);

  const [
    leagueInterests,
    recentTests,
    totalExecutions,
    weeklyExecutions,
    lastWeekExecutions,
    myWeeklyExecutions,
    recentDocuments,
    upcomingEvents,
    nextCompetition,
    pendingCards,
    dailyRows,
    modeRows,
    openMilestones,
    completedMilestones,
  ] = await Promise.all([
    db
      .select({
        id: userLeagueInterests.id,
        relationType: userLeagueInterests.relationType,
        teamName: userLeagueInterests.teamName,
        season: userLeagueInterests.season,
        leagueName: leagues.name,
        leagueCode: leagues.code,
      })
      .from(userLeagueInterests)
      .innerJoin(leagues, eq(leagues.id, userLeagueInterests.leagueId))
      .where(eq(userLeagueInterests.userId, userId))
      .orderBy(desc(userLeagueInterests.relationType)),
    // Testes do espaço ativo (na equipe, de qualquer membro).
    db
      .select({
        id: tests.id,
        name: tests.name,
        description: tests.description,
        type: tests.mode,
        season: tests.season,
        config: tests.config,
        status: tests.status,
        updatedAt: tests.updatedAt,
        executionCount: sql<number>`count(${testExecutions.id})`.mapWith(Number),
      })
      .from(tests)
      .leftJoin(testExecutions, eq(testExecutions.testId, tests.id))
      .where(testScope)
      .groupBy(tests.id)
      .orderBy(desc(tests.updatedAt))
      .limit(6),
    execCount(testScope),
    execCount(and(testScope, gte(testExecutions.createdAt, startOfWeek()))),
    execCount(
      and(testScope, gte(testExecutions.createdAt, startOfWeek(-1)), lt(testExecutions.createdAt, startOfWeek())),
    ),
    execCount(
      and(testScope, eq(testExecutions.createdBy, userId), gte(testExecutions.createdAt, startOfWeek())),
    ),
    db
      .select({
        id: documents.id,
        title: documents.title,
        icon: documents.icon,
        updatedAt: documents.updatedAt,
      })
      .from(documents)
      .where(and(documentScope, isNull(documents.deletedAt)))
      .orderBy(desc(documents.updatedAt))
      .limit(4),
    db
      .select({
        id: calendarEvents.id,
        title: calendarEvents.title,
        startAt: calendarEvents.startAt,
        type: calendarEvents.type,
        location: calendarEvents.location,
      })
      .from(calendarEvents)
      .where(and(eventScope, gte(calendarEvents.startAt, now)))
      .orderBy(asc(calendarEvents.startAt))
      .limit(6),
    // O "próximo grande momento" é a próxima competição, mesmo se estiver longe.
    db
      .select({ id: calendarEvents.id, title: calendarEvents.title, startAt: calendarEvents.startAt })
      .from(calendarEvents)
      .where(and(eventScope, eq(calendarEvents.type, "competicao"), gte(calendarEvents.startAt, now)))
      .orderBy(asc(calendarEvents.startAt))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    pendingCardsQuery,
    // Execuções por dia nos últimos 7 dias.
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${testExecutions.createdAt}), 'YYYY-MM-DD')`,
        count: sql<number>`count(*)`.mapWith(Number),
      })
      .from(testExecutions)
      .innerJoin(tests, eq(tests.id, testExecutions.testId))
      .where(and(testScope, gte(testExecutions.createdAt, startOfDay(-6))))
      .groupBy(sql`1`),
    db
      .select({ mode: tests.mode, count: sql<number>`count(*)`.mapWith(Number) })
      .from(tests)
      .where(testScope)
      .groupBy(tests.mode),
    db
      .select({
        id: milestones.id,
        name: milestones.name,
        color: milestones.color,
        dueAt: milestones.dueAt,
        criteria: milestones.criteria,
      })
      .from(milestones)
      .where(and(milestoneScope, isNull(milestones.completedAt)))
      .orderBy(sql`${milestones.dueAt} asc nulls last`)
      .limit(4),
    db
      .select({ value: count() })
      .from(milestones)
      .where(and(milestoneScope, isNotNull(milestones.completedAt)))
      .then((rows) => rows[0]?.value ?? 0),
  ]);

  /* ---------- Blocos que dependem do espaço / persona ---------- */

  const [
    activeSession,
    myDuties,
    activity,
    members,
    memberCount,
    lastSession,
    attention,
    testPerformance,
    myTeams,
    showlive,
  ] = await Promise.all([
    teamId ? getActiveSessionRef(teamId).catch(() => null) : Promise.resolve(null),
    teamId ? getUpcomingDutiesFor(teamId, userId).catch(() => []) : Promise.resolve([]),
    teamId ? getTeamActivity(teamId, { limit: 6 }).catch(() => []) : Promise.resolve([]),
    teamId
      ? db
          .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl, role: teamMembers.role })
          .from(teamMembers)
          .innerJoin(users, eq(users.id, teamMembers.userId))
          .where(eq(teamMembers.teamId, teamId))
          .orderBy(asc(teamMembers.joinedAt))
          .limit(8)
      : Promise.resolve([]),
    teamId
      ? db
          .select({ value: count() })
          .from(teamMembers)
          .where(eq(teamMembers.teamId, teamId))
          .then((rows) => rows[0]?.value ?? 0)
      : Promise.resolve(0),
    teamId ? getLastSessionAttendance(teamId) : Promise.resolve(null),
    teamId && isStaff ? getAttention(teamId, now, in7days) : Promise.resolve([] as AttentionItem[]),
    wantsPerformance ? getTestPerformance(testScope) : Promise.resolve([] as TestPerformance[]),
    scope.type === "personal" ? getMyTeamsSummary(userId).catch(() => []) : Promise.resolve([]),
    persona === "organizador" ? getShowLive() : Promise.resolve(null),
  ]);

  const dailyMap = new Map(dailyRows.map((r) => [r.day, r.count]));
  const dailyExecutions = Array.from({ length: 7 }, (_, i) => {
    const d = startOfDay(i - 6);
    return { date: d.toISOString(), count: dailyMap.get(dayKey(d)) ?? 0 };
  });

  const team = teamId ? await teamName(teamId) : null;
  const activeTeam = team ? { ...team, role } : null;

  return {
    currentUser,
    persona,
    scope,
    role,
    isStaff,
    activeTeam,
    activeTeamName: activeTeam?.name ?? null,
    leagueInterests,
    recentTests,
    totalExecutions,
    weeklyExecutions,
    lastWeekExecutions,
    myWeeklyExecutions,
    weeklyGoal: WEEKLY_EXECUTION_GOAL,
    recentDocuments,
    upcomingEvents,
    nextCompetition,
    pendingCards,
    dailyExecutions,
    testsByMode: modeRows,
    milestones: openMilestones.map((m) => {
      const criteria = Array.isArray(m.criteria) ? m.criteria : [];
      const done = criteria.filter((c) => (c as { done?: boolean }).done).length;
      return { id: m.id, name: m.name, color: m.color, dueAt: m.dueAt, done, total: criteria.length };
    }),
    completedMilestones,
    activeSession,
    myDuties,
    activity,
    teamMembers: members,
    memberCount,
    lastSession,
    attention,
    testPerformance,
    myTeams,
    showlive,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

/* ------------------------------------------------------------------ */
/*  Consultas auxiliares                                               */
/* ------------------------------------------------------------------ */

async function teamName(teamId: string) {
  const rows = await db.select({ id: teams.id, name: teams.name }).from(teams).where(eq(teams.id, teamId)).limit(1);
  return rows[0] ?? null;
}

/** Presença no último treino encerrado: quem fez check-in × membros hoje. */
async function getLastSessionAttendance(teamId: string) {
  const session = await db
    .select({ id: trainingSessions.id, title: trainingSessions.title, endedAt: trainingSessions.endedAt })
    .from(trainingSessions)
    .where(and(eq(trainingSessions.teamId, teamId), eq(trainingSessions.status, "encerrada")))
    .orderBy(sql`${trainingSessions.endedAt} desc nulls last`)
    .limit(1)
    .then((rows) => rows[0] ?? null);
  if (!session) return null;
  const attendees = await db
    .select({ value: count() })
    .from(trainingSessionAttendees)
    .where(eq(trainingSessionAttendees.sessionId, session.id))
    .then((rows) => rows[0]?.value ?? 0);
  return { ...session, attendees };
}

/** "Precisa de você" (staff): escala em rascunho, metas vencendo, tarefas atrasadas. */
async function getAttention(teamId: string, now: Date, until: Date): Promise<AttentionItem[]> {
  const [drafts, dueSoon, overdue] = await Promise.all([
    db
      .select({ id: trainingSessions.id, title: trainingSessions.title, kind: trainingSessions.kind })
      .from(trainingSessions)
      .where(
        and(
          eq(trainingSessions.teamId, teamId),
          ne(trainingSessions.status, "encerrada"),
          eq(trainingSessions.kind, "competicao"),
          isNull(trainingSessions.rosterPublishedAt),
        ),
      )
      .limit(3),
    db
      .select({ id: milestones.id, name: milestones.name, dueAt: milestones.dueAt })
      .from(milestones)
      .where(
        and(
          eq(milestones.teamId, teamId),
          isNull(milestones.completedAt),
          gte(milestones.dueAt, now),
          lte(milestones.dueAt, until),
        ),
      )
      .orderBy(asc(milestones.dueAt))
      .limit(3),
    db
      .select({ value: count() })
      .from(boardCards)
      .innerJoin(boards, eq(boards.id, boardCards.boardId))
      .where(and(eq(boards.teamId, teamId), isNull(boardCards.completedAt), lt(boardCards.dueAt, now)))
      .then((rows) => rows[0]?.value ?? 0),
  ]);

  const items: AttentionItem[] = [
    ...drafts.map((s) => ({
      id: `roster-${s.id}`,
      kind: "roster" as const,
      title: `Escala de "${s.title}" em rascunho`,
      detail: "Publique para avisar quem vai à mesa.",
      href: `/dashboard/team/${teamId}/treinos/${s.id}`,
    })),
    ...dueSoon.map((m) => ({
      id: `milestone-${m.id}`,
      kind: "milestone" as const,
      title: `Meta "${m.name}" vence em breve`,
      detail: m.dueAt
        ? `Prazo ${m.dueAt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" })}`
        : "Sem prazo",
      href: "/dashboard/team?tab=marcos",
    })),
  ];
  if (overdue > 0) {
    items.push({
      id: "overdue",
      kind: "overdue",
      title: overdue === 1 ? "1 tarefa atrasada" : `${overdue} tarefas atrasadas`,
      detail: "Cards da equipe com prazo vencido.",
      href: "/dashboard/kanban",
    });
  }
  return items;
}

/** Desempenho por teste nos últimos 30 dias (mesma regra de pontuação do LabTest). */
async function getTestPerformance(testScope: ReturnType<typeof creatorScopeWhere>): Promise<TestPerformance[]> {
  try {
    const rows = await db
      .select({ e: testExecutions })
      .from(testExecutions)
      .innerJoin(tests, eq(tests.id, testExecutions.testId))
      .where(and(testScope, gte(testExecutions.createdAt, startOfDay(-30))))
      .orderBy(desc(testExecutions.createdAt))
      .limit(300);
    const scored = await scoreExecutions(rows.map((r) => r.e));

    const byTest = new Map<string, { name: string; scores: number[]; runs: number; lastAt: number }>();
    for (const s of scored) {
      const entry = byTest.get(s.testId) ?? { name: s.testName, scores: [], runs: 0, lastAt: 0 };
      entry.runs += 1;
      entry.lastAt = Math.max(entry.lastAt, s.createdAt.getTime());
      if (s.score != null) entry.scores.push(s.score);
      byTest.set(s.testId, entry);
    }

    return [...byTest.entries()]
      .sort((a, b) => b[1].lastAt - a[1].lastAt)
      .slice(0, 6)
      .map(([testId, t]) => {
        const sc = t.scores; // em ordem cronológica (scoreExecutions ordena)
        const avg = sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null;
        const last = sc.at(-1) ?? null;
        const prev = sc.slice(0, -1);
        const prevAvg = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : null;
        return {
          testId,
          name: t.name,
          runs: t.runs,
          avg: avg == null ? null : Math.round(avg),
          best: sc.length ? Math.max(...sc) : null,
          last,
          trend: last != null && prevAvg != null ? Math.round(last - prevAvg) : null,
        };
      });
  } catch (error) {
    console.error("[dashboard] desempenho por teste", describeError(error));
    return [];
  }
}

/** Eventos do ShowLive do organizador. Erro da API vira aviso, sem quebrar a home. */
async function getShowLive(): Promise<{ events: ShowLiveEvent[]; error: string | null }> {
  try {
    const overview = await showliveFetch<ShowLiveOverview>("/api/v1/events");
    const order = { live: 0, draft: 1, finished: 2 } as const;
    const events = [...overview.events].sort(
      (a, b) => order[a.status] - order[b.status] || b.updatedAt.localeCompare(a.updatedAt),
    );
    return { events, error: null };
  } catch {
    return { events: [], error: "Não foi possível falar com o ShowLive agora." };
  }
}
