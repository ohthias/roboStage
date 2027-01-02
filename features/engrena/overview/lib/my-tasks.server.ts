import { lateBefore } from "@/lib/day";
import "server-only";

import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { boardCardAssignees, boardCardTags, boardCards, boardColumns, boards, tags } from "@/db/schema";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { projectMemberIds } from "../../connections/lib/links.server";
import { resourceHref } from "../../shared/resources";

export type TaskFilters = {
  priority?: string;
  status?: "abertas" | "concluidas" | "todas";
  project?: string;
  board?: string;
  tag?: string;
  due?: "atrasadas" | "semana" | "sem-prazo";
};

export type MyTask = {
  id: string;
  title: string;
  priority: string;
  dueAt: string | null;
  startAt: string | null;
  completedAt: string | null;
  boardId: string;
  boardName: string;
  columnName: string;
  href: string;
  tags: Array<{ id: string; name: string; color: string | null }>;
};

/**
 * "Minhas tarefas": cartões de todos os quadros do espaço. Na equipe, os
 * atribuídos a mim; no pessoal, todos os meus. Mesma fonte do Kanban.
 */
export async function listMyTasks(scope: StagebookScope, f: TaskFilters = {}): Promise<MyTask[]> {
  let projectCards: string[] | null = null;
  let projectBoards: string[] | null = null;
  if (f.project) {
    const members = await projectMemberIds(scope, [f.project]);
    projectCards = members.filter((m) => m.kind === "card").map((m) => m.id);
    projectBoards = members.filter((m) => m.kind === "board").map((m) => m.id);
  }
  // Prazo é só a data: a tarefa de hoje ainda não atrasou.
  const now = lateBefore();
  const week = new Date(now.getTime() + 7 * 86_400_000 + 86_399_999);
  const base = db
    .select({
      id: boardCards.id,
      title: boardCards.title,
      priority: boardCards.priority,
      dueAt: boardCards.dueAt,
      startAt: boardCards.startAt,
      completedAt: boardCards.completedAt,
      boardId: boards.id,
      boardName: boards.name,
      columnName: boardColumns.name,
    })
    .from(boardCards)
    .innerJoin(boards, eq(boards.id, boardCards.boardId))
    .innerJoin(boardColumns, eq(boardColumns.id, boardCards.columnId));
  const filters = and(
    scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }),
    f.priority ? eq(boardCards.priority, f.priority) : undefined,
    f.status === "concluidas" ? isNotNull(boardCards.completedAt) : f.status === "todas" ? undefined : isNull(boardCards.completedAt),
    f.board ? eq(boards.id, f.board) : undefined,
    f.due === "atrasadas" ? sql`${boardCards.dueAt} < ${now}` : undefined,
    f.due === "semana" ? sql`${boardCards.dueAt} between ${now} and ${week}` : undefined,
    f.due === "sem-prazo" ? isNull(boardCards.dueAt) : undefined,
    projectCards || projectBoards
      ? sql`(${projectCards?.length ? inArray(boardCards.id, projectCards) : sql`false`} or ${projectBoards?.length ? inArray(boards.id, projectBoards) : sql`false`})`
      : undefined,
    f.tag ? sql`exists (select 1 from ${boardCardTags} where ${boardCardTags.cardId} = ${boardCards.id} and ${boardCardTags.tagId} = ${f.tag})` : undefined,
  );
  const rows =
    scope.type === "team"
      ? await base
          .innerJoin(boardCardAssignees, and(eq(boardCardAssignees.cardId, boardCards.id), eq(boardCardAssignees.userId, scope.userId)))
          .where(filters)
          .orderBy(sql`${boardCards.dueAt} asc nulls last`, asc(boardCards.createdAt))
          .limit(300)
      : await base.where(filters).orderBy(sql`${boardCards.dueAt} asc nulls last`, asc(boardCards.createdAt)).limit(300);
  const ids = rows.map((r) => r.id);
  const tagRows = ids.length
    ? await db
        .select({ cardId: boardCardTags.cardId, id: tags.id, name: tags.name, color: tags.color })
        .from(boardCardTags)
        .innerJoin(tags, eq(tags.id, boardCardTags.tagId))
        .where(inArray(boardCardTags.cardId, ids))
    : [];
  return rows.map((r) => ({
    ...r,
    dueAt: r.dueAt?.toISOString() ?? null,
    startAt: r.startAt?.toISOString() ?? null,
    completedAt: r.completedAt?.toISOString() ?? null,
    href: resourceHref("card", r.id, { parentId: r.boardId }),
    tags: tagRows.filter((t) => t.cardId === r.id).map(({ id, name, color }) => ({ id, name, color })),
  }));
}

/** Opções dos filtros: quadros e tags do espaço. */
export async function taskFilterOptions(scope: StagebookScope) {
  const [boardRows, tagRows] = await Promise.all([
    db.select({ id: boards.id, name: boards.name }).from(boards).where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })),
    db.select({ id: tags.id, name: tags.name }).from(tags).where(scopeWhere(scope, { userId: tags.userId, teamId: tags.teamId })),
  ]);
  return { boards: boardRows, tags: tagRows };
}
