"use server";

import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { boardCards, boardColumns, boards, documents } from "@/db/schema";
import { tests } from "@/db/schema/labtest";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import { createLink } from "@/features/engrena/connections/lib/links.server";
import { resolveRef } from "@/features/engrena/shared/lib/resources.server";
import type { FllMissionDefinition } from "@/features/labtest/lib/fll";
import { loadLabTestViewData } from "@/features/labtest/lib/view-data.server";
import { createDocument } from "@/features/stagebook/documents/actions/documents";
import { createCard } from "@/features/stagebook/kanban/actions/board";
import { creatorScopeWhere, requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope, type StagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, cleanText, requireUuid } from "@/features/stagebook/lib/validation";
import { MISSIONS_CATALOG } from "@/lib/data/static-data";
import { runAction, unwrapAction, type ActionResult } from "@/lib/action-result";
import { newId } from "../lib/board";
import { boardPage } from "../lib/board-page";
import { chartFromTest, type TestNumbers } from "../lib/test-chart";
import { testNumbers } from "../lib/test-numbers";
import { createThinkLab } from "./thinklab";

/**
 * O que liga o ThinkLab ao resto do painel: números do LabTest entram no quadro,
 * e o quadro vira página, tarefa e conexão da Trama. Projeto usa a action da
 * própria Trama (`connectResources`).
 */

async function requireLabTest(scope: StagebookScope) {
  if (!(await getAccountAccess(scope.userId)).capabilities.labtest) throw new ValidationError("O LabTest não faz parte deste tipo de conta.");
}

async function requireBoard(scope: StagebookScope, id: string) {
  const ref = await resolveRef(scope, "thinklab", requireUuid(id, "quadro"));
  if (!ref) throw new ValidationError("Quadro não encontrado neste espaço.");
  return ref;
}

export type TestOption = { id: string; name: string; season: string | null; updatedAt: string };

/** Testes do espaço, dos mais recentes para os mais antigos. */
export async function listChartTests(): Promise<ActionResult<TestOption[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await requireLabTest(scope);
    const rows = await db
      .select({ id: tests.id, name: tests.name, season: tests.season, updatedAt: tests.updatedAt })
      .from(tests)
      .where(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }))
      .orderBy(desc(tests.updatedAt))
      .limit(200);
    return rows.map((r) => ({ ...r, updatedAt: new Date(r.updatedAt).toISOString() }));
  });
}

async function numbersOf(scope: StagebookScope, testId: string): Promise<TestNumbers> {
  await requireLabTest(scope);
  const { test, fields, entries } = await loadLabTestViewData(scope, requireUuid(testId, "teste"));
  const catalog = MISSIONS_CATALOG as unknown as Record<string, FllMissionDefinition[] | undefined>;
  const season = test.season ? String(test.season) : "";
  return testNumbers(test, fields, entries, Object.prototype.hasOwnProperty.call(catalog, season) ? catalog[season] : null);
}

export async function getTestNumbers(testId: string): Promise<ActionResult<TestNumbers>> {
  return runAction(async () => numbersOf(await resolveStagebookScope(), testId));
}

/** Botão "Gráfico no ThinkLab" da página do teste: quadro novo, já ligado ao teste. */
export async function createBoardFromTest(testId: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const data = await numbersOf(scope, testId);
    if (!data.fields.length) throw new ValidationError("Este teste ainda não tem execuções com números.");
    const chart = chartFromTest(data, {});
    const board = await createThinkLab(`Gráfico: ${data.title}`, null, { version: 2, look: "stage", items: [{ id: newId(), type: "chart", x: 0, y: 0, w: 640, h: 380, chart }] });
    await createLink(scope, { sourceKind: "thinklab", sourceId: board.id, targetKind: "test", targetId: data.id, relation: "documenta" });
    return { id: board.id };
  });
}

/** Página nova do Engrena com o quadro dentro. O bloco é vivo: mudou aqui, mudou lá. */
export async function createPageWithBoard(boardId: string): Promise<ActionResult<{ href: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const ref = await requireBoard(scope, boardId);
    const page = unwrapAction(await createDocument(null, null));
    await db
      .update(documents)
      .set({ title: ref.title, content: boardPage(ref.id, ref.title) })
      .where(eq(documents.id, page.id));
    await createLink(scope, { sourceKind: "document", sourceId: page.id, targetKind: "thinklab", targetId: ref.id, relation: "documenta" });
    revalidatePath("/dashboard/documents", "layout");
    return { href: `/dashboard/documents/${page.id}` };
  });
}

export async function listTaskBoards(): Promise<ActionResult<{ id: string; name: string }[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    return db.select({ id: boards.id, name: boards.name }).from(boards).where(scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId })).orderBy(boards.name).limit(200);
  });
}

/** Tarefa na primeira coluna do Kanban escolhido, ligada ao quadro. */
export async function createTaskFromBoard(boardId: string, input: { kanbanId: string; title: string }): Promise<ActionResult<{ href: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    requireCapability(scope, "tool.create");
    const ref = await requireBoard(scope, boardId);
    const kanbanId = requireUuid(input?.kanbanId, "Kanban");
    const [kanban] = await db.select({ id: boards.id }).from(boards).where(and(eq(boards.id, kanbanId), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }))).limit(1);
    if (!kanban) throw new ValidationError("Kanban não encontrado neste espaço.");
    const [column] = await db.select({ id: boardColumns.id }).from(boardColumns).where(eq(boardColumns.boardId, kanban.id)).orderBy(boardColumns.position).limit(1);
    if (!column) throw new ValidationError("Este Kanban ainda não tem colunas.");
    const card = unwrapAction(await createCard(kanban.id, column.id, cleanText(input.title, { fallback: ref.title, maxLength: 200 })));
    await db.update(boardCards).set({ description: `Quadro do ThinkLab: ${ref.title}` }).where(eq(boardCards.id, card.id));
    await createLink(scope, { sourceKind: "card", sourceId: card.id, targetKind: "thinklab", targetId: ref.id });
    return { href: `/dashboard/kanban/${kanban.id}` };
  });
}
