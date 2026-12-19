"use server";

import { revalidatePath } from "next/cache";
import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  boardCardDependencies,
  boardCardHistory,
  boardCardSubtasks,
  boardCards,
  boardColumns,
  boards,
  users,
} from "@/db/schema";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { nextPosition } from "@/features/stagebook/lib/position";
import { ValidationError, optionalDate, requireText, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { logCardChange, HISTORY_TEXT } from "../lib/card-history";
import { cleanRecurrence, type CardRecurrence } from "../lib/recurrence";
import { BOARD_TEMPLATES, cleanFieldDefs, cleanFieldValues, type CustomFieldDef } from "../lib/board-extras";

/**
 * Engrena · Kanban: subtarefas, dependências, recorrência, datas de início,
 * estimativa, campos personalizados, histórico e modelos de quadro.
 * Tudo amarrado ao quadro do espaço ativo, como as actions de board.ts.
 */

const path = (boardId: string) => `/dashboard/kanban/${boardId}`;

async function requireCard(boardId: string, cardId: string) {
  const scope = await resolveStagebookScope();
  requireUuid(boardId, "quadro");
  requireUuid(cardId, "card");
  const [row] = await db
    .select({ card: boardCards, board: boards })
    .from(boardCards)
    .innerJoin(boards, eq(boards.id, boardCards.boardId))
    .where(and(eq(boardCards.id, cardId), eq(boards.id, boardId), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })))
    .limit(1);
  if (!row) throw new ValidationError("Card não encontrado.");
  return { scope, card: row.card, board: row.board };
}

export type CardExtras = {
  startAt: string | null;
  estimate: number | null;
  recurrence: CardRecurrence | null;
  customFields: Record<string, unknown>;
  fieldDefs: CustomFieldDef[];
  subtasks: Array<{ id: string; title: string; done: boolean }>;
  dependsOn: Array<{ linkId: string; id: string; title: string; done: boolean }>;
  blocks: Array<{ id: string; title: string; done: boolean }>;
  candidates: Array<{ id: string; title: string }>;
  history: Array<{ id: string; text: string; actor: string | null; at: string }>;
};

export async function getCardExtras(boardId: string, cardId: string): Promise<ActionResult<CardExtras>> {
  return runAction(async () => {
    const { card, board } = await requireCard(boardId, cardId);
    const [subtasks, deps, blocks, candidates, history] = await Promise.all([
      db.select().from(boardCardSubtasks).where(eq(boardCardSubtasks.cardId, cardId)).orderBy(asc(boardCardSubtasks.position)),
      db
        .select({ linkId: boardCardDependencies.id, id: boardCards.id, title: boardCards.title, done: sql<boolean>`${boardCards.completedAt} is not null` })
        .from(boardCardDependencies)
        .innerJoin(boardCards, eq(boardCards.id, boardCardDependencies.dependsOnId))
        .where(eq(boardCardDependencies.cardId, cardId)),
      db
        .select({ id: boardCards.id, title: boardCards.title, done: sql<boolean>`${boardCards.completedAt} is not null` })
        .from(boardCardDependencies)
        .innerJoin(boardCards, eq(boardCards.id, boardCardDependencies.cardId))
        .where(eq(boardCardDependencies.dependsOnId, cardId)),
      db
        .select({ id: boardCards.id, title: boardCards.title })
        .from(boardCards)
        .where(and(eq(boardCards.boardId, boardId), ne(boardCards.id, cardId)))
        .orderBy(desc(boardCards.updatedAt))
        .limit(200),
      db
        .select({ id: boardCardHistory.id, action: boardCardHistory.action, data: boardCardHistory.data, at: boardCardHistory.createdAt, actor: users.name })
        .from(boardCardHistory)
        .leftJoin(users, eq(users.id, boardCardHistory.actorId))
        .where(eq(boardCardHistory.cardId, cardId))
        .orderBy(desc(boardCardHistory.createdAt))
        .limit(40),
    ]);
    return {
      startAt: card.startAt?.toISOString() ?? null,
      estimate: card.estimate,
      recurrence: cleanRecurrence(card.recurrence),
      customFields: card.customFields ?? {},
      fieldDefs: board.customFields ?? [],
      subtasks: subtasks.map((s) => ({ id: s.id, title: s.title, done: s.done })),
      dependsOn: deps,
      blocks,
      candidates,
      history: history.map((h) => ({ id: h.id, actor: h.actor, at: h.at.toISOString(), text: historyText(h.action, h.data) })),
    };
  });
}

function historyText(action: string, data: Record<string, unknown>) {
  const base = HISTORY_TEXT[action] ?? action;
  const detail =
    (Array.isArray(data.fields) && data.fields.join(", ")) ||
    (typeof data.column === "string" && data.column) ||
    (typeof data.name === "string" && data.name) ||
    (typeof data.title === "string" && `“${data.title}”`) ||
    (typeof data.text === "string" && data.text) ||
    "";
  return detail ? `${base} ${detail}` : base;
}

/** Início, estimativa, repetição e campos personalizados. */
export async function updateCardPlanning(
  boardId: string,
  cardId: string,
  input: { startAt?: string | null; estimate?: number | null; recurrence?: unknown; customFields?: Record<string, unknown> },
): Promise<ActionResult> {
  return runAction(async () => {
    const { scope, card, board } = await requireCard(boardId, cardId);
    const set: Partial<typeof boardCards.$inferInsert> = { updatedAt: new Date(), updatedBy: scope.userId };
    if (input.startAt !== undefined) {
      const start = optionalDate(input.startAt);
      if (start && card.dueAt && start.getTime() > card.dueAt.getTime()) throw new ValidationError("O início precisa ser antes do prazo.");
      set.startAt = start;
    }
    if (input.estimate !== undefined) {
      const n = input.estimate === null ? null : Number(input.estimate);
      if (n !== null && (!Number.isFinite(n) || n < 0 || n > 10_000)) throw new ValidationError("Estimativa inválida.");
      set.estimate = n === null ? null : Math.round(n * 100) / 100;
    }
    if (input.recurrence !== undefined) set.recurrence = input.recurrence === null ? null : cleanRecurrence(input.recurrence);
    if (input.customFields !== undefined) set.customFields = cleanFieldValues(board.customFields ?? [], input.customFields);
    await db.update(boardCards).set(set).where(eq(boardCards.id, cardId));
    await logCardChange({ cardId, boardId, actorId: scope.userId, action: "planning" });
    revalidatePath(path(boardId), "layout");
  });
}

export async function addSubtask(boardId: string, cardId: string, title: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const { scope } = await requireCard(boardId, cardId);
    const clean = requireText(title, "a subtarefa", { maxLength: 200 });
    const existing = await db.select({ position: boardCardSubtasks.position }).from(boardCardSubtasks).where(eq(boardCardSubtasks.cardId, cardId));
    if (existing.length >= 50) throw new ValidationError("Limite de 50 subtarefas por card.");
    const [row] = await db
      .insert(boardCardSubtasks)
      .values({ cardId, title: clean, position: nextPosition(existing.map((e) => e.position)), createdBy: scope.userId })
      .returning({ id: boardCardSubtasks.id });
    await logCardChange({ cardId, boardId, actorId: scope.userId, action: "subtask_added", data: { title: clean } });
    revalidatePath(path(boardId), "layout");
    return row;
  });
}

export async function toggleSubtask(boardId: string, cardId: string, subtaskId: string, done: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const { scope } = await requireCard(boardId, cardId);
    const [row] = await db
      .update(boardCardSubtasks)
      .set({ done, doneAt: done ? new Date() : null, doneBy: done ? scope.userId : null })
      .where(and(eq(boardCardSubtasks.id, requireUuid(subtaskId)), eq(boardCardSubtasks.cardId, cardId)))
      .returning({ title: boardCardSubtasks.title });
    if (!row) throw new ValidationError("Subtarefa não encontrada.");
    await logCardChange({ cardId, boardId, actorId: scope.userId, action: done ? "subtask_done" : "subtask_reopened", data: { title: row.title } });
    revalidatePath(path(boardId), "layout");
  });
}

export async function deleteSubtask(boardId: string, cardId: string, subtaskId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { scope } = await requireCard(boardId, cardId);
    const [row] = await db
      .delete(boardCardSubtasks)
      .where(and(eq(boardCardSubtasks.id, requireUuid(subtaskId)), eq(boardCardSubtasks.cardId, cardId)))
      .returning({ title: boardCardSubtasks.title });
    if (row) await logCardChange({ cardId, boardId, actorId: scope.userId, action: "subtask_removed", data: { title: row.title } });
    revalidatePath(path(boardId), "layout");
  });
}

/** "Este card depende de…": mesmo quadro, sem ciclo (A→B→A). */
export async function addDependency(boardId: string, cardId: string, dependsOnId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { scope } = await requireCard(boardId, cardId);
    requireUuid(dependsOnId, "card");
    if (dependsOnId === cardId) throw new ValidationError("Um card não pode depender de si mesmo.");
    const [other] = await db.select({ id: boardCards.id, title: boardCards.title }).from(boardCards).where(and(eq(boardCards.id, dependsOnId), eq(boardCards.boardId, boardId))).limit(1);
    if (!other) throw new ValidationError("O card precisa ser do mesmo quadro.");
    // Busca em largura a partir do novo pré-requisito: se chegar ao card, fecharia um ciclo.
    const edges = await db
      .select({ from: boardCardDependencies.cardId, to: boardCardDependencies.dependsOnId })
      .from(boardCardDependencies)
      .innerJoin(boardCards, eq(boardCards.id, boardCardDependencies.cardId))
      .where(eq(boardCards.boardId, boardId));
    const seen = new Set<string>();
    const queue = [dependsOnId];
    while (queue.length) {
      const cur = queue.shift()!;
      if (cur === cardId) throw new ValidationError(`“${other.title}” já depende deste card (direta ou indiretamente).`);
      if (seen.has(cur)) continue;
      seen.add(cur);
      for (const e of edges) if (e.from === cur) queue.push(e.to);
    }
    await db.insert(boardCardDependencies).values({ cardId, dependsOnId, createdBy: scope.userId }).onConflictDoNothing();
    await logCardChange({ cardId, boardId, actorId: scope.userId, action: "dependency_added", data: { title: other.title } });
    revalidatePath(path(boardId), "layout");
  });
}

export async function removeDependency(boardId: string, cardId: string, linkId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { scope } = await requireCard(boardId, cardId);
    const [row] = await db
      .delete(boardCardDependencies)
      .where(and(eq(boardCardDependencies.id, requireUuid(linkId)), eq(boardCardDependencies.cardId, cardId)))
      .returning({ dependsOnId: boardCardDependencies.dependsOnId });
    if (row) await logCardChange({ cardId, boardId, actorId: scope.userId, action: "dependency_removed" });
    revalidatePath(path(boardId), "layout");
  });
}

/** Campos personalizados do quadro (definição). */
export async function setBoardCustomFields(boardId: string, defs: unknown): Promise<ActionResult<CustomFieldDef[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const [board] = await db
      .select({ id: boards.id })
      .from(boards)
      .where(and(eq(boards.id, requireUuid(boardId, "quadro")), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })))
      .limit(1);
    if (!board) throw new ValidationError("Quadro não encontrado.");
    const clean = cleanFieldDefs(defs);
    await db.update(boards).set({ customFields: clean, updatedAt: new Date() }).where(eq(boards.id, boardId));
    revalidatePath(path(boardId), "layout");
    return clean;
  });
}

/** Sinais leves para os cartões do quadro: subtarefas e bloqueio por dependência. */
export async function getBoardSignals(boardId: string): Promise<Record<string, { subtasks: [number, number]; blocked: number; recurring: boolean }>> {
  const scope = await resolveStagebookScope();
  const [board] = await db.select({ id: boards.id }).from(boards).where(and(eq(boards.id, boardId), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }))).limit(1);
  if (!board) return {};
  const cards = await db.select({ id: boardCards.id, recurrence: boardCards.recurrence }).from(boardCards).where(eq(boardCards.boardId, boardId));
  const ids = cards.map((c) => c.id);
  if (!ids.length) return {};
  const [subs, blocks] = await Promise.all([
    db
      .select({ cardId: boardCardSubtasks.cardId, total: sql<number>`count(*)`.mapWith(Number), done: sql<number>`count(*) filter (where ${boardCardSubtasks.done})`.mapWith(Number) })
      .from(boardCardSubtasks)
      .where(inArray(boardCardSubtasks.cardId, ids))
      .groupBy(boardCardSubtasks.cardId),
    db
      .select({ cardId: boardCardDependencies.cardId, open: sql<number>`count(*)`.mapWith(Number) })
      .from(boardCardDependencies)
      .innerJoin(boardCards, eq(boardCards.id, boardCardDependencies.dependsOnId))
      .where(and(inArray(boardCardDependencies.cardId, ids), isNull(boardCards.completedAt)))
      .groupBy(boardCardDependencies.cardId),
  ]);
  const out: Record<string, { subtasks: [number, number]; blocked: number; recurring: boolean }> = {};
  for (const c of cards) out[c.id] = { subtasks: [0, 0], blocked: 0, recurring: Boolean(c.recurrence) };
  for (const s of subs) out[s.cardId].subtasks = [s.done, s.total];
  for (const b of blocks) out[b.cardId].blocked = b.open;
  return out;
}

/** Cria um quadro a partir de um modelo (colunas, automações e campos). */
export async function createBoardFromTemplate(templateId: string, name: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const template = BOARD_TEMPLATES.find((t) => t.id === templateId);
    if (!template) throw new ValidationError("Modelo inválido.");
    const existing = await db.select({ position: boards.position }).from(boards).where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }));
    const [board] = await db
      .insert(boards)
      .values({
        ...(scope.type === "personal" ? { userId: scope.userId, teamId: null } : { userId: null, teamId: scope.teamId }),
        name: (name || template.name).trim().slice(0, 120) || template.name,
        icon: template.icon,
        description: template.description,
        customFields: template.fields.map((f) => ({ ...f, id: crypto.randomUUID() })),
        createdBy: scope.userId,
        position: nextPosition(existing.map((b) => b.position)),
      })
      .returning({ id: boards.id });
    const cols = await db
      .insert(boardColumns)
      .values(template.columns.map((c, i) => ({ boardId: board.id, name: c.name, position: (i + 1) * 1024, rules: { autoComplete: Boolean(c.done) } })))
      .returning({ id: boardColumns.id, name: boardColumns.name });
    // "Concluir → mover para a coluna final" quando o modelo pede.
    const doneCol = cols.find((c) => template.columns.find((t) => t.name === c.name)?.done);
    if (doneCol && template.moveDone) {
      for (const c of cols.filter((x) => x.id !== doneCol.id)) {
        await db.update(boardColumns).set({ rules: { moveOnComplete: doneCol.id } }).where(eq(boardColumns.id, c.id));
      }
    }
    revalidatePath("/dashboard/kanban", "layout");
    return board;
  });
}
