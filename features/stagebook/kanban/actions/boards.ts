"use server";

import { lateBefore } from "@/lib/day";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { boards, boardCards, boardColumns } from "@/db/schema";
import { resolveStagebookScope, scopeOwnership } from "@/features/stagebook/lib/scope";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { nextPosition } from "@/features/stagebook/lib/position";
import { cleanText, optionalText } from "@/features/stagebook/lib/validation";
import { checkAdmin } from "@/features/trust/lib/integrity.server";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { runAction } from "@/lib/action-result";

const DEFAULT_COLUMNS = ["A fazer", "Em andamento", "Concluído"];
const BOARD_ICON_NAMES = [
  "LayoutDashboard",
  "ListTodo",
  "FolderKanban",
  "Rocket",
  "Target",
  "CalendarDays",
  "Lightbulb",
  "Briefcase",
  "GraduationCap",
  "Users",
  "Star",
  "Flag",
] as const;

export async function listBoards() {
  const scope = await resolveStagebookScope();
  return db
    .select()
    .from(boards)
    .where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }))
    .orderBy(boards.position);
}

/** Contagens de cards por board (total, concluídos e atrasados) para a lista. */
export async function listBoardStats(boardIds: string[]) {
  if (boardIds.length === 0) return {} as Record<string, { total: number; done: number; overdue: number }>;
  // Só ids que o escopo atual enxerga (evita contar boards de outra conta).
  const visible = (await listBoards()).map((b) => b.id).filter((id) => boardIds.includes(id));
  if (visible.length === 0) return {} as Record<string, { total: number; done: number; overdue: number }>;
  const rows = await db
    .select({
      boardId: boardCards.boardId,
      total: sql<number>`count(*)::int`,
      done: sql<number>`count(${boardCards.completedAt})::int`,
      overdue: sql<number>`count(*) filter (where ${boardCards.completedAt} is null and ${boardCards.dueAt} < ${lateBefore().toISOString()})::int`,
    })
    .from(boardCards)
    .where(inArray(boardCards.boardId, visible))
    .groupBy(boardCards.boardId);
  return Object.fromEntries(rows.map((r) => [r.boardId, { total: r.total, done: r.done, overdue: r.overdue }]));
}

export async function createBoard(name: string) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const clean = cleanText(name, { fallback: "Novo board", maxLength: 120 });

    const existing = await db
      .select({ position: boards.position })
      .from(boards)
      .where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }));

    const [board] = await db
      .insert(boards)
      .values({
        ...scopeOwnership(scope),
        name: clean,
        createdBy: scope.userId,
        position: nextPosition(existing.map((b) => b.position)),
      })
      .returning({ id: boards.id });

    await db.insert(boardColumns).values(
      DEFAULT_COLUMNS.map((columnName, index) => ({
        boardId: board.id,
        name: columnName,
        position: (index + 1) * 1024,
      }))
    );

    revalidatePath("/dashboard/kanban", "layout");
    return board;
  });
}

export async function renameBoard(
  id: string,
  name: string,
  description?: string,
  icon?: string,
) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const clean = cleanText(name, { fallback: "Novo board", maxLength: 120 });
    const cleanIcon = icon && BOARD_ICON_NAMES.includes(icon as (typeof BOARD_ICON_NAMES)[number])
      ? icon
      : undefined;
    await db
      .update(boards)
      .set({
        name: clean,
        ...(description !== undefined
          ? { description: optionalText(description, 4000) }
          : {}),
        ...(cleanIcon ? { icon: cleanIcon } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(boards.id, id), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })));
    revalidatePath("/dashboard/kanban", "layout");
  });
}

export async function deleteBoard(id: string) {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const [gone] = await db
      .delete(boards)
      .where(and(eq(boards.id, id), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })))
      .returning({ name: boards.name });
    if (gone) {
      await recordAccountEvent(scope.userId, "item_deleted", { what: "o quadro", name: gone.name });
      await checkAdmin(scope.userId, null);
    }
    revalidatePath("/dashboard/kanban", "layout");
  });
}
