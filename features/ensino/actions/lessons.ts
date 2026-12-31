"use server";

import { limitAction } from "@/lib/security/limits";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { documents, teachingDocs } from "@/db/schema";
import { requireAccountCapability } from "@/features/account/lib/capabilities.server";
import { liveDocumentWhere } from "@/features/stagebook/documents/lib/history-core";
import { requireCapability } from "@/features/stagebook/lib/permissions";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, requireOneOf, requireUuid } from "@/features/stagebook/lib/validation";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { runAction } from "@/lib/action-result";
import { lessonCheck, publicContent } from "../lib/lessons.server";

const PATH = "/dashboard/ensino/planos";

async function planningScope() {
  const scope = await resolveStagebookScope();
  await requireAccountCapability(scope.userId, "planning");
  return scope;
}
async function requirePage(id: string) {
  const scope = await planningScope();
  const [doc] = await db.select({ id: documents.id, title: documents.title, content: documents.content }).from(documents).where(and(eq(documents.id, requireUuid(id, "página")), liveDocumentWhere(scope))).limit(1);
  if (!doc) throw new ValidationError("Página não encontrada neste espaço.");
  return { scope, doc };
}

/** Marca uma página do Engrena como aula ou plano, para aparecer em Ensino. */
export async function markTeachingDoc(id: string, kind: "aula" | "plano") {
  return runAction(async () => {
    const { doc } = await requirePage(id);
    const k = requireOneOf(kind, ["aula", "plano"] as const, "Tipo");
    await db.insert(teachingDocs).values({ documentId: doc.id, kind: k }).onConflictDoNothing();
    revalidatePath(PATH, "layout");
  });
}

/** Antes de publicar: o que a turma não vai ver. */
export async function checkLesson(id: string) {
  return runAction(async () => {
    const { scope, doc } = await requirePage(id);
    requireCapability(scope, "exam.manage");
    const { removed, exams } = await lessonCheck(scope, doc.content);
    return { removed, exams: exams.map((e) => ({ title: e.title, code: e.code })) };
  });
}

/**
 * Publica (ou atualiza) a aula. Quem tem o link lê; na equipe, só técnico e mentor publicam.
 * `withExams`: as provas abertas da página viram botão, com o código à vista.
 */
export async function publishLesson(id: string, withExams = false) {
  return runAction(async () => {
    const { scope, doc } = await requirePage(id);
    requireCapability(scope, "exam.manage");
    await limitAction("publish", scope.userId);
    const [row] = await db.select().from(teachingDocs).where(eq(teachingDocs.documentId, doc.id)).limit(1);
    if (row?.kind !== "aula") throw new ValidationError("Só aulas podem ser publicadas. O plano fica com você.");
    if (!doc.content) throw new ValidationError("A aula está vazia.");
    const links = withExams ? Object.fromEntries((await lessonCheck(scope, doc.content)).exams.map((e) => [e.id, e])) : {};
    const slug = row.slug ?? randomBytes(12).toString("base64url");
    await db
      .update(teachingDocs)
      .set({ slug, publishedTitle: doc.title, publishedContent: publicContent(doc.content as Record<string, unknown>, links), publishedAt: new Date() })
      .where(eq(teachingDocs.documentId, doc.id));
    revalidatePath(PATH, "layout");
    revalidatePath(`/aula/${slug}`);
    await recordAccountEvent(scope.userId, "published", { what: "a aula", name: doc.title });
    return { slug };
  });
}

/** Tira do ar. O endereço antigo para de abrir e não volta. */
export async function unpublishLesson(id: string) {
  return runAction(async () => {
    const { scope, doc } = await requirePage(id);
    requireCapability(scope, "exam.manage");
    await db.update(teachingDocs).set({ slug: null, publishedTitle: null, publishedContent: null, publishedAt: null, liveStep: null, liveAt: null }).where(eq(teachingDocs.documentId, doc.id));
    revalidatePath(PATH, "layout");
  });
}
