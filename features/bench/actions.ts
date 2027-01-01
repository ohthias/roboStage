"use server";

import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { boardCardAssignees, boardCards, boardColumns, boards, calendarEvents, documents } from "@/db/schema";
import { deniedReason } from "@/features/account/lib/capabilities";
import { getAccountAccess, resolveToolScope } from "@/features/account/lib/capabilities.server";
import { connectionsOf, createLink } from "@/features/engrena/connections/lib/links.server";
import { addToProjectIn, requireProject } from "@/features/engrena/projects/lib/projects.server";
import { resourceHref } from "@/features/engrena/shared/resources";
import { createReviewTask } from "@/features/ensino/actions/exams";
import { pct, weakThemes } from "@/features/ensino/lib/exam-core";
import { examResults, managerScope, requireManagedExam } from "@/features/ensino/lib/exams.server";
import { createCard } from "@/features/stagebook/kanban/actions/board";
import { createBoard } from "@/features/stagebook/kanban/actions/boards";
import { createBoardFromTemplate } from "@/features/stagebook/kanban/actions/card-extras";
import { nextPosition } from "@/features/stagebook/lib/position";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, cleanText, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { byVersion, loadFocusTest } from "./lib/focus.server";
import { loadNotebook } from "./lib/notebook.server";
import { cleanBlocks, cleanHooks, extraFunctions, toggleFunction, type BlockLayout } from "./lib/profile";
import { eventPage, notebookPage, testPage } from "./lib/pages";
import { saveProfilePrefs } from "./lib/prefs.server";
import { clip } from "./lib/thread";

type Made = { href: string; title: string };

/** Ação chamada por outra: o motivo da recusa chega à pessoa, em vez da mensagem genérica. */
function must<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new ValidationError(result.error);
  return result.data;
}

/* ------------------------------------------------------------ preferências */

/**
 * Liga ou desliga uma função a mais. A principal vem do tipo de conta e não
 * passa por aqui. Só organiza a tela: não muda o que a conta pode usar.
 */
export async function setBenchFunction(id: string, on: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const { persona, capabilities } = await getAccountAccess(scope.userId);
    const extra = extraFunctions(persona, capabilities).find((f) => f.id === id);
    if (!extra) throw new ValidationError("Esta função não faz parte do seu tipo de conta.");
    if (on && extra.blocked) throw new ValidationError(deniedReason(persona, extra.needs!).reason);
    await saveProfilePrefs(scope, (own) => toggleFunction(persona, own, capabilities, extra.id, on === true));
    revalidatePath("/dashboard", "layout");
  });
}

/** Ferramentas da barra. `null` volta às do perfil. */
export async function setBenchHooks(hooks: string[] | null): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await saveProfilePrefs(scope, (own) => ({ ...own, hooks: hooks === null ? undefined : cleanHooks(hooks) }));
    revalidatePath("/dashboard", "layout");
  });
}

/** Ordem e blocos ocultos da página inicial. `null` volta ao padrão. */
export async function setBenchBlocks(layout: BlockLayout | null): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await saveProfilePrefs(scope, (own) => ({ ...own, blocks: layout === null ? undefined : cleanBlocks(layout) }));
    revalidatePath("/dashboard");
  });
}

/* ----------------------------------------------------------------- tarefas */

/** Quadro que recebe a tarefa: o mexido por último, ou um novo quando o espaço não tem nenhum. */
async function defaultBoard(scope: StagebookScope) {
  const where = scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId });
  const rows = await db.select({ id: boards.id, name: boards.name }).from(boards).where(where).orderBy(desc(boards.updatedAt)).limit(10);
  const columns = rows.length
    ? await db.select({ id: boardColumns.id, boardId: boardColumns.boardId, rules: boardColumns.rules }).from(boardColumns).where(inArray(boardColumns.boardId, rows.map((r) => r.id))).orderBy(boardColumns.position)
    : [];
  for (const board of rows) {
    // Coluna que conclui sozinha não serve de entrada.
    const column = columns.find((c) => c.boardId === board.id && !c.rules?.autoComplete);
    if (column) return { board, column };
  }
  const created = must(await createBoard("Tarefas"));
  const [column] = await db.select({ id: boardColumns.id }).from(boardColumns).where(eq(boardColumns.boardId, created.id)).orderBy(boardColumns.position).limit(1);
  return { board: { id: created.id, name: "Tarefas" }, column };
}

async function makeCard(scope: StagebookScope, title: string, description?: string) {
  const { board, column } = await defaultBoard(scope);
  const card = must(await createCard(board.id, column.id, title));
  if (description) await db.update(boardCards).set({ description: description.slice(0, 2000) }).where(eq(boardCards.id, card.id));
  // Na equipe, "minhas tarefas" são as atribuídas a mim: quem anota fica com ela.
  if (scope.type === "team") await db.insert(boardCardAssignees).values({ cardId: card.id, userId: scope.userId }).onConflictDoNothing();
  return { cardId: card.id, board };
}

/** Anotar uma tarefa sem sair da bancada. */
export async function quickTask(title: string): Promise<ActionResult<{ board: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const clean = cleanText(title, { fallback: "", maxLength: 200 });
    if (!clean) throw new ValidationError("Escreva a tarefa.");
    const { board } = await makeCard(scope, clean);
    revalidatePath("/dashboard");
    return { board: board.name };
  });
}

/* ------------------------------------------------------- levar adiante */

async function requireTest(scope: StagebookScope, testId: string) {
  const test = await loadFocusTest(scope, requireUuid(testId, "teste"));
  if (!test) throw new ValidationError("Teste não encontrado neste espaço.");
  return test;
}

/** Teste → cartão no Kanban, com o resultado na descrição e o vínculo na Trama. Repetir devolve o mesmo cartão. */
export async function testToTask(testId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await resolveToolScope("labtest");
    requireCapability(scope, "tool.create");
    const test = await requireTest(scope, testId);
    if (test.task && !test.task.done) return { href: test.task.href, title: test.task.title };
    const last = byVersion(test).at(-1);
    const title = test.conclusion?.kind === "proximo_passo" ? clip(test.conclusion.body, 190) : `Aplicar o resultado de “${clip(test.name, 150)}”`;
    const facts = [
      test.conclusion?.body,
      last && `${last.label}: média de ${Math.round(last.mean)} pts em ${last.runs.length} ${last.runs.length === 1 ? "execução" : "execuções"}.`,
      `Teste: ${test.name}`,
    ].filter(Boolean);
    const { cardId, board } = await makeCard(scope, title, facts.join("\n\n"));
    await createLink(scope, { sourceKind: "test", sourceId: test.id, targetKind: "card", targetId: cardId, relation: "origina" });
    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/labtest/${test.id}`);
    return { href: resourceHref("card", cardId, { parentId: board.id }), title };
  });
}

async function makePage(scope: StagebookScope, title: string, content: Record<string, unknown>) {
  const siblings = await db
    .select({ position: documents.position })
    .from(documents)
    .where(and(scopeWhere(scope, { userId: documents.userId, teamId: documents.teamId }), isNull(documents.folderId), isNull(documents.parentId), isNull(documents.deletedAt)));
  const [page] = await db
    .insert(documents)
    .values({ ...scopeOwnership(scope), title: clip(title, 200), content, createdBy: scope.userId, position: nextPosition(siblings.map((s) => s.position)) })
    .returning({ id: documents.id });
  revalidatePath("/dashboard/documents", "layout");
  return page.id;
}

/** Teste → página com o gráfico vivo, as versões e a conclusão. */
export async function testToPage(testId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await resolveToolScope("labtest");
    requireCapability(scope, "tool.create");
    const test = await requireTest(scope, testId);
    if (test.page) return test.page;
    const title = `Resultado: ${test.name}`;
    const id = await makePage(scope, title, testPage({ id: test.id, name: test.name, runs: test.runs, conclusion: test.conclusion?.body ?? null, versions: byVersion(test) }));
    await createLink(scope, { sourceKind: "document", sourceId: id, targetKind: "test", targetId: test.id, relation: "documenta" });
    revalidatePath("/dashboard");
    return { href: resourceHref("document", id), title };
  });
}

async function requireEvent(scope: StagebookScope, eventId: string) {
  const [event] = await db
    .select({ id: calendarEvents.id, title: calendarEvents.title, startAt: calendarEvents.startAt, endAt: calendarEvents.endAt, allDay: calendarEvents.allDay, location: calendarEvents.location })
    .from(calendarEvents)
    .where(and(eq(calendarEvents.id, requireUuid(eventId, "evento")), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId })))
    .limit(1);
  if (!event) throw new ValidationError("Evento não encontrado neste espaço.");
  return event;
}

/** Evento do calendário → quadro de preparação, já ligado ao evento. */
export async function eventToBoard(eventId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const event = await requireEvent(scope, eventId);
    const linked = (await connectionsOf(scope, "event", event.id)).find((l) => l.resource.kind === "board");
    if (linked) return { href: linked.resource.href, title: linked.resource.title };
    const board = must(await createBoardFromTemplate("competicao", event.title));
    await createLink(scope, { sourceKind: "board", sourceId: board.id, targetKind: "event", targetId: event.id });
    revalidatePath("/dashboard");
    return { href: resourceHref("board", board.id), title: event.title };
  });
}

/** Evento do calendário → página de roteiro (programação, salas, avaliadores, voluntários). */
export async function eventToPage(eventId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const event = await requireEvent(scope, eventId);
    const linked = (await connectionsOf(scope, "event", event.id)).find((l) => l.resource.kind === "document");
    if (linked) return { href: linked.resource.href, title: linked.resource.title };
    const title = `Roteiro: ${event.title}`;
    const id = await makePage(scope, title, eventPage(event));
    await createLink(scope, { sourceKind: "document", sourceId: id, targetKind: "event", targetId: event.id, relation: "documenta" });
    revalidatePath("/dashboard");
    return { href: resourceHref("document", id), title };
  });
}

/** Projeto → quadro de tarefas, já dentro do projeto. */
export async function projectToBoard(projectId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const project = await requireProject(scope, requireUuid(projectId, "projeto"));
    const board = must(await createBoardFromTemplate("simples", project.name));
    await addToProjectIn(scope, project.id, "board", board.id);
    revalidatePath("/dashboard/engrena", "layout");
    return { href: resourceHref("board", board.id), title: project.name };
  });
}

/** Caderno do robô → página com as versões, os diagramas e o teste ligado. */
export async function notebookToPage(notebookId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    requireCapability(scope, "tool.create");
    const notebook = await loadNotebook(scope, requireUuid(notebookId, "caderno"));
    if (!notebook) throw new ValidationError("Caderno não encontrado neste espaço.");
    if (notebook.page) return notebook.page;
    const title = `Robô: ${notebook.name}`;
    const id = await makePage(scope, title, notebookPage(notebook));
    await createLink(scope, { sourceKind: "document", sourceId: id, targetKind: "quickbrick", targetId: notebook.id, relation: "documenta" });
    revalidatePath("/dashboard/quickbrick");
    return { href: resourceHref("document", id), title };
  });
}

/** Tema em que a turma mais errou → tarefa de revisão, ligada à prova. Sem nome de aluno. */
export async function examToReview(examId: string): Promise<ActionResult<Made>> {
  return runAction(async () => {
    const scope = await managerScope();
    const exam = await requireManagedExam(scope, examId);
    const [weak] = weakThemes((await examResults(exam)).themes);
    if (!weak) throw new ValidationError("Nenhum tema desta prova ficou abaixo do esperado.");
    const { board } = await defaultBoard(scope);
    const { href } = must(await createReviewTask(exam.id, weak.theme, board.id));
    revalidatePath("/dashboard");
    return { href, title: `Revisar ${weak.theme} (${pct(weak.correct, weak.total)}% de acerto)` };
  });
}
