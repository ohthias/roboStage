"use server";

import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { documents, tests, thinklab } from "@/db/schema";
import { liveDocumentWhere } from "@/features/stagebook/documents/lib/history-core";
import { lexicalToPlainText } from "@/features/stagebook/lib/lexical-text";
import { requireAuthenticatedUser, resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireUuid, requireUuidList } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { findPersonalData, textOf, type Finding } from "../lib/data-guard";

/**
 * Data Guard para o que a tela não tem carregado: o servidor confere o texto e
 * devolve só o que achou, mascarado. Nada é gravado.
 */
const MAX = 200_000;

/** Aula que está para ser publicada. */
export async function scanLesson(id: string): Promise<ActionResult<Finding[]>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const [doc] = await db.select({ title: documents.title, content: documents.content }).from(documents).where(and(eq(documents.id, requireUuid(id, "Página")), liveDocumentWhere(scope))).limit(1);
    return doc ? findPersonalData(doc.title, lexicalToPlainText(doc.content, MAX)) : [];
  });
}

/** Itens do espaço pessoal que estão para virar da equipe (páginas de uma pasta entram junto). */
export async function scanTransfer(ids: string[]): Promise<ActionResult<Finding[]>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const list = requireUuidList(ids, "Item", 200);
    if (!list.length) return [];
    const [docs, boards, labs] = await Promise.all([
      db.select({ title: documents.title, content: documents.content }).from(documents).where(and(eq(documents.userId, userId), isNull(documents.teamId), or(inArray(documents.id, list), inArray(documents.folderId, list), inArray(documents.parentId, list)))).limit(300),
      db.select({ name: thinklab.name, config: thinklab.config }).from(thinklab).where(and(eq(thinklab.userId, userId), isNull(thinklab.teamId), inArray(thinklab.id, list))),
      db.select({ name: tests.name, description: tests.description }).from(tests).where(and(eq(tests.userId, userId), isNull(tests.teamId), inArray(tests.id, list))),
    ]);
    return findPersonalData(...docs.flatMap((d) => [d.title, lexicalToPlainText(d.content, MAX)]), ...boards.map((b) => `${b.name}\n${textOf(b.config)}`), ...labs.flatMap((t) => [t.name, t.description]));
  });
}
