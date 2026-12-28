import "server-only";
import { describeError } from "@/lib/security/log";

import { and, asc, count, desc, eq, gte, isNotNull, isNull, lt, lte, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { db } from "@/db/client";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import {
  boardCardAssignees,
  boardCards,
  boardColumns,
  boards,
  calendarEvents,
  documents,
  engrenaLinks,
  leagues,
  milestones,
  teams,
  testExecutions,
  tests,
  thinklab,
  userPreferences,
} from "@/db/schema";
import { quickbrickNotebooks } from "@/db/schema/quickbrick";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import { testCompetitionKey } from "@/features/labtest/lib/list-filters";
import { buildStations, stationFor, type Station, type StationLeague } from "./league-stations";
import { creatorScopeWhere, scopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { getPinsForScope } from "@/features/stagebook/lib/pins-core";
import { getTeamActivity } from "@/features/stagebook/lib/team-queries";
import type { TeamActivityItem } from "@/features/stagebook/types/training";
import type { PinDTO } from "@/features/stagebook/types/pins";
import { previewBoard } from "@/features/thinklab/lib/board";
import type { BoardPreviewData } from "@/features/thinklab/types";
import { resourceHref } from "../../shared/resources";
import { listRecent, type RecentItem } from "../../shared/lib/recent.server";
import { listProjects, type ProjectSummary } from "../../projects/lib/projects.server";
import { OPEN_STATUSES } from "../../projects/lib/project-core";
import { linkScopeWhere } from "../../connections/lib/links.server";
import { myReviews } from "../../collaboration/lib/collaboration.server";
import { currentCycles } from "../../cycles/lib/cycles.server";
import { normalizeLayout, visibleWidgets, type BancadaLayout, type WidgetId } from "./widgets";

/**
 * Dados reais da Bancada, por espaço. Só consulta o que está visível:
 * widget oculto não custa nada.
 */

export type BancadaTask = {
  id: string;
  title: string;
  dueAt: string | null;
  priority: string;
  href: string;
  boardName: string;
  columnName: string;
  overdue: boolean;
};

export type AgendaItem = {
  id: string;
  kind: "event" | "card" | "milestone" | "decision" | "document" | "project" | "cycle" | "test" | "asset";
  title: string;
  at: string;
  allDay: boolean;
  href: string;
  context: string | null;
};

export type GoalProgress = {
  id: string;
  name: string;
  color: string | null;
  dueAt: string | null;
  done: number;
  total: number;
  overdue: boolean;
};

export type SimpleItem = { id: string; title: string; icon: string | null; href: string; updatedAt: string; context?: string | null };

export type BancadaData = {
  layout: BancadaLayout;
  visible: WidgetId[];
  continue?: RecentItem[];
  projects?: ProjectSummary[];
  tasks?: BancadaTask[];
  agenda?: AgendaItem[];
  goals?: GoalProgress[];
  cycles?: Array<{ id: string; name: string; endsOn: string; done: number; total: number }>;
  documents?: SimpleItem[];
  thinklab?: Array<SimpleItem & { board: BoardPreviewData }>;
  tests?: SimpleItem[];
  pins?: PinDTO[];
  activity?: { teamId: string; items: TeamActivityItem[] } | null;
  indicators?: { /** null = a conta não usa o LabTest */
    executions: number | null; cardsDone: number; docsEdited: number; connections: number; openProjects: number };
  attention?: AgendaItem[];
  /** Estações por liga ativa. Null = não deu para carregar (a Bancada segue sem elas). */
  stations?: Station[] | null;
};

export async function getBancadaLayout(userId: string): Promise<BancadaLayout> {
  const [row] = await db
    .select({ layout: userPreferences.bancadaLayout })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return normalizeLayout(row?.layout ?? null);
}

export async function saveBancadaLayout(userId: string, layout: BancadaLayout) {
  await db
    .insert(userPreferences)
    .values({ userId, bancadaLayout: layout })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { bancadaLayout: layout, updatedAt: new Date() } });
}

const DAY = 86_400_000;
const iso = (d: Date | null) => (d ? d.toISOString() : null);

function myOpenCards(scope: StagebookScope, { onlyDue = false, limit = 8 } = {}) {
  const base = db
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
    .innerJoin(boardColumns, eq(boardColumns.id, boardCards.columnId));
  const open = and(isNull(boardCards.completedAt), onlyDue ? isNotNull(boardCards.dueAt) : undefined);
  // Na equipe, "minhas" = atribuídas a mim. No pessoal, todas as minhas.
  const query =
    scope.type === "team"
      ? base
          .innerJoin(boardCardAssignees, eq(boardCardAssignees.cardId, boardCards.id))
          .where(and(eq(boards.teamId, scope.teamId), eq(boardCardAssignees.userId, scope.userId), open))
      : base.where(and(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }), open));
  return query.orderBy(sql`${boardCards.dueAt} asc nulls last`, desc(boardCards.updatedAt)).limit(limit);
}

function toTask(row: Awaited<ReturnType<typeof myOpenCards>>[number], now: number): BancadaTask {
  return {
    id: row.id,
    title: row.title,
    dueAt: iso(row.dueAt),
    priority: row.priority,
    href: resourceHref("card", row.id, { parentId: row.boardId }),
    boardName: row.boardName,
    columnName: row.columnName,
    overdue: !!row.dueAt && row.dueAt.getTime() < now,
  };
}

function goalProgress(row: { id: string; name: string; color: string | null; dueAt: Date | null; criteria: { done?: boolean }[] | null }, now: number): GoalProgress {
  const criteria = row.criteria ?? [];
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    dueAt: iso(row.dueAt),
    done: criteria.filter((c) => c.done).length,
    total: criteria.length,
    overdue: !!row.dueAt && row.dueAt.getTime() < now,
  };
}

/**
 * Ligas ativas no espaço (liga da equipe + as da conta) com o que cada uma
 * libera e os números do espaço: testes competitivos da modalidade e cadernos
 * do QuickBrick da liga.
 */
export async function loadStations(scope: StagebookScope): Promise<Station[] | null> {
  try {
    const [mine, teamLeague] = await Promise.all([
      getUserLeagues(scope.userId),
      scope.type === "team"
        ? db
            .select({ id: leagues.id, code: leagues.code, name: leagues.name, teamName: teams.name })
            .from(teams)
            .innerJoin(leagues, eq(leagues.id, teams.leagueId))
            .where(eq(teams.id, scope.teamId))
            .limit(1)
        : Promise.resolve([]),
    ]);
    const input: StationLeague[] = [
      ...teamLeague.map((l) => ({ id: l.id, code: l.code, name: l.name, relation: "equipe" as const, teamName: l.teamName })),
      ...mine.map((l) => ({
        id: l.leagueId,
        code: l.code,
        name: l.name,
        relation: l.relationType === "participante" ? ("participante" as const) : ("interessado" as const),
        season: l.season,
        teamName: l.teamName,
      })),
    ];
    const stations = buildStations(input);
    if (!stations.length) return stations;

    const [testRows, notebookRows] = await Promise.all([
      db
        .select({
          id: tests.id,
          mode: tests.mode,
          config: tests.config,
          lastRun: sql<Date | null>`max(${testExecutions.createdAt})`,
        })
        .from(tests)
        .leftJoin(testExecutions, eq(testExecutions.testId, tests.id))
        .where(and(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }), eq(tests.mode, "runs")))
        .groupBy(tests.id)
        .limit(500),
      db
        .select({ id: quickbrickNotebooks.id, leagueId: quickbrickNotebooks.leagueId, updatedAt: quickbrickNotebooks.updatedAt })
        .from(quickbrickNotebooks)
        .where(creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId }))
        .orderBy(desc(quickbrickNotebooks.updatedAt))
        .limit(200),
    ]);

    const byModality = new Map<string, { tests: number; lastRun: number }>();
    for (const t of testRows) {
      const key = testCompetitionKey({ mode: t.mode, config: t.config });
      if (!key) continue;
      const cur = byModality.get(key) ?? { tests: 0, lastRun: 0 };
      cur.tests += 1;
      const last = t.lastRun ? new Date(t.lastRun).getTime() : 0;
      if (last > cur.lastRun) cur.lastRun = last;
      byModality.set(key, cur);
    }

    return stations.map((station) => {
      const t = station.modality ? byModality.get(station.modality) : undefined;
      const notebooks = notebookRows.filter((n) => n.leagueId === station.leagueId);
      return {
        ...station,
        stats: {
          tests: t?.tests ?? 0,
          lastRunAt: t?.lastRun ? new Date(t.lastRun).toISOString() : null,
          notebooks: notebooks.length,
          latestNotebookHref: notebooks[0] ? `/dashboard/quickbrick/${notebooks[0].id}` : null,
        },
      };
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[bancada] não foi possível carregar as estações por liga", describeError(error));
    return null;
  }
}

export async function getBancadaData(scope: StagebookScope): Promise<BancadaData> {
  const [layout, { capabilities }] = await Promise.all([getBancadaLayout(scope.userId), getAccountAccess(scope.userId)]);
  const stationsPromise = loadStations(scope);
  const visible = visibleWidgets(layout).filter((id) => id !== "tests" || capabilities.labtest);
  const show = (id: WidgetId) => visible.includes(id);
  const now = new Date();
  const nowMs = now.getTime();
  const weekAgo = new Date(nowMs - 7 * DAY);
  const in14 = new Date(nowMs + 14 * DAY);

  const boardScope = scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId });
  const milestoneScope = scopeWhere(scope, { userId: milestones.userId, teamId: milestones.teamId });
  const eventScope = scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId });
  const testScope = creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
  const docScope =
    scope.type === "personal"
      ? and(eq(documents.userId, scope.userId), isNull(documents.teamId))
      : eq(documents.teamId, scope.teamId);

  const none = Promise.resolve(undefined);

  const [
    recent,
    projects,
    tasks,
    agendaEvents,
    agendaCards,
    agendaGoals,
    goals,
    docs,
    labs,
    testRows,
    pins,
    activity,
    indicators,
    overdueCards,
    overdueGoals,
  ] = await Promise.all([
    show("continue") ? listRecent(scope, 8) : none,
    show("projects") || show("indicators") ? listProjects(scope, { statuses: OPEN_STATUSES }) : none,
    show("tasks") ? myOpenCards(scope, { limit: 8 }) : none,
    show("agenda")
      ? db
          .select({ id: calendarEvents.id, title: calendarEvents.title, at: calendarEvents.startAt, allDay: calendarEvents.allDay, location: calendarEvents.location })
          .from(calendarEvents)
          .where(and(eventScope, gte(calendarEvents.startAt, new Date(nowMs - DAY / 2)), lte(calendarEvents.startAt, in14)))
          .orderBy(asc(calendarEvents.startAt))
          .limit(10)
      : none,
    show("agenda")
      ? db
          .select({ id: boardCards.id, title: boardCards.title, at: boardCards.dueAt, boardId: boardCards.boardId, boardName: boards.name })
          .from(boardCards)
          .innerJoin(boards, eq(boards.id, boardCards.boardId))
          .where(and(boardScope, isNull(boardCards.completedAt), gte(boardCards.dueAt, now), lte(boardCards.dueAt, in14)))
          .orderBy(asc(boardCards.dueAt))
          .limit(10)
      : none,
    show("agenda")
      ? db
          .select({ id: milestones.id, title: milestones.name, at: milestones.dueAt })
          .from(milestones)
          .where(and(milestoneScope, isNull(milestones.completedAt), gte(milestones.dueAt, now), lte(milestones.dueAt, in14)))
          .orderBy(asc(milestones.dueAt))
          .limit(5)
      : none,
    show("goals")
      ? db
          .select({ id: milestones.id, name: milestones.name, color: milestones.color, dueAt: milestones.dueAt, criteria: milestones.criteria })
          .from(milestones)
          .where(and(milestoneScope, isNull(milestones.completedAt)))
          .orderBy(sql`${milestones.dueAt} asc nulls last`)
          .limit(5)
      : none,
    show("documents")
      ? db
          .select({ id: documents.id, title: documents.title, icon: documents.icon, updatedAt: documents.updatedAt })
          .from(documents)
          .where(and(docScope, isNull(documents.deletedAt)))
          .orderBy(desc(documents.updatedAt))
          .limit(6)
      : none,
    show("thinklab")
      ? db
          .select({ id: thinklab.id, title: thinklab.name, updatedAt: thinklab.updatedAt, config: thinklab.config })
          .from(thinklab)
          .where(creatorScopeWhere(scope, { userId: thinklab.userId, teamId: thinklab.teamId }))
          .orderBy(desc(thinklab.updatedAt))
          .limit(5)
      : none,
    show("tests")
      ? db
          .select({
            id: tests.id,
            title: tests.name,
            updatedAt: tests.updatedAt,
            runs: sql<number>`count(${testExecutions.id})`.mapWith(Number),
            lastRun: sql<Date | null>`max(${testExecutions.createdAt})`,
          })
          .from(tests)
          .leftJoin(testExecutions, eq(testExecutions.testId, tests.id))
          .where(testScope)
          .groupBy(tests.id)
          .orderBy(desc(tests.updatedAt))
          .limit(5)
      : none,
    show("pins") ? getPinsForScope(scope).catch(() => []) : none,
    show("activity") && scope.type === "team" ? getTeamActivity(scope.teamId, { limit: 8 }).catch(() => []) : none,
    show("indicators")
      ? Promise.all([
          db
            .select({ value: count() })
            .from(testExecutions)
            .innerJoin(tests, eq(tests.id, testExecutions.testId))
            .where(and(testScope, gte(testExecutions.createdAt, weekAgo))),
          db
            .select({ value: count() })
            .from(boardCards)
            .innerJoin(boards, eq(boards.id, boardCards.boardId))
            .where(and(boardScope, gte(boardCards.completedAt, weekAgo))),
          db
            .select({ value: count() })
            .from(documents)
            .where(and(docScope, isNull(documents.deletedAt), gte(documents.updatedAt, weekAgo))),
          db
            .select({ value: count() })
            .from(engrenaLinks)
            .where(and(linkScopeWhere(scope), gte(engrenaLinks.createdAt, weekAgo))),
        ])
      : none,
    show("attention")
      ? db
          .select({ id: boardCards.id, title: boardCards.title, at: boardCards.dueAt, boardId: boardCards.boardId, boardName: boards.name })
          .from(boardCards)
          .innerJoin(boards, eq(boards.id, boardCards.boardId))
          .where(and(boardScope, isNull(boardCards.completedAt), lt(boardCards.dueAt, now)))
          .orderBy(asc(boardCards.dueAt))
          .limit(6)
      : none,
    show("attention")
      ? db
          .select({ id: milestones.id, title: milestones.name, at: milestones.dueAt })
          .from(milestones)
          .where(and(milestoneScope, isNull(milestones.completedAt), lt(milestones.dueAt, now)))
          .orderBy(asc(milestones.dueAt))
          .limit(4)
      : none,
  ]);

  const agenda: AgendaItem[] | undefined = show("agenda")
    ? [
        ...(agendaEvents ?? []).map((e) => ({
          id: e.id,
          kind: "event" as const,
          title: e.title,
          at: e.at.toISOString(),
          allDay: e.allDay,
          href: resourceHref("event", e.id, { date: e.at.toISOString() }),
          context: e.location,
        })),
        ...(agendaCards ?? []).map((c) => ({
          id: c.id,
          kind: "card" as const,
          title: c.title,
          at: c.at!.toISOString(),
          allDay: false,
          href: resourceHref("card", c.id, { parentId: c.boardId }),
          context: `Prazo · ${c.boardName}`,
        })),
        ...(agendaGoals ?? []).map((g) => ({
          id: g.id,
          kind: "milestone" as const,
          title: g.title,
          at: g.at!.toISOString(),
          allDay: true,
          href: resourceHref("milestone", g.id),
          context: "Prazo da meta",
        })),
      ]
        .sort((a, b) => a.at.localeCompare(b.at))
        .slice(0, 10)
    : undefined;

  const [reviews, cycles] = await Promise.all([
    show("attention") && scope.type === "team" ? myReviews(scope, { pendingOnly: true }).catch(() => null) : null,
    show("goals") ? currentCycles(scope).catch(() => []) : [],
  ]);

  const attention: AgendaItem[] | undefined = show("attention")
    ? [
        ...(reviews?.received ?? [])
          .filter((r) => r.resource)
          .map((r) => ({
            id: r.id,
            kind: (r.resource!.kind === "card" || r.resource!.kind === "event" || r.resource!.kind === "milestone" ? r.resource!.kind : "document") as AgendaItem["kind"],
            title: r.resource!.title,
            at: r.createdAt,
            allDay: true,
            href: r.resource!.href,
            context: `Revisão pedida por ${r.requestedBy.name ?? "alguém"}`,
          })),
        ...(overdueGoals ?? []).map((g) => ({
          id: g.id,
          kind: "milestone" as const,
          title: g.title,
          at: g.at!.toISOString(),
          allDay: true,
          href: resourceHref("milestone", g.id),
          context: "Meta com prazo vencido",
        })),
        ...(overdueCards ?? []).map((c) => ({
          id: c.id,
          kind: "card" as const,
          title: c.title,
          at: c.at!.toISOString(),
          allDay: false,
          href: resourceHref("card", c.id, { parentId: c.boardId }),
          context: `Tarefa atrasada · ${c.boardName}`,
        })),
      ]
    : undefined;

  return {
    layout,
    visible,
    stations: (await stationsPromise)?.map((s) => stationFor(s, capabilities)) ?? null,
    continue: recent,
    projects: projects?.slice(0, 6),
    tasks: tasks?.map((t) => toTask(t, nowMs)),
    agenda,
    goals: goals?.map((g) => goalProgress(g, nowMs)),
    cycles: cycles.map((c) => ({ id: c.id, name: c.name, endsOn: c.endsOn, done: c.cards.done, total: c.cards.total })),
    documents: docs?.map((d) => ({ id: d.id, title: d.title || "Sem título", icon: d.icon, href: resourceHref("document", d.id), updatedAt: d.updatedAt.toISOString() })),
    thinklab: labs?.map((l) => ({ id: l.id, title: l.title, icon: null, href: resourceHref("thinklab", l.id), updatedAt: l.updatedAt.toISOString(), board: previewBoard(l.config) })),
    tests: testRows?.map((t) => ({
      id: t.id,
      title: t.title,
      icon: null,
      href: resourceHref("test", t.id),
      updatedAt: t.updatedAt.toISOString(),
      context: t.runs ? `${t.runs} ${t.runs === 1 ? "execução" : "execuções"}` : "Sem execuções",
    })),
    pins,
    activity: show("activity") ? (scope.type === "team" ? { teamId: scope.teamId, items: activity ?? [] } : null) : undefined,
    indicators: indicators
      ? {
          executions: capabilities.labtest ? (indicators[0][0]?.value ?? 0) : null,
          cardsDone: indicators[1][0]?.value ?? 0,
          docsEdited: indicators[2][0]?.value ?? 0,
          connections: indicators[3][0]?.value ?? 0,
          openProjects: projects?.length ?? 0,
        }
      : undefined,
    attention,
  };
}
