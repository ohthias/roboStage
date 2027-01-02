import "server-only";

import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import katex from "katex";
import { db } from "@/db/client";
import { documents, engrenaAssets, exams, teachingDocs, teachingTrails, users } from "@/db/schema";
import { createFileLink } from "@/lib/security/file-links";
import { isR2Configured } from "@/lib/r2";
import { scopeWhere } from "@/features/stagebook/lib/permissions";
import { liveDocumentWhere } from "@/features/stagebook/documents/lib/history-core";
import { collectImageAssetIds, documentToFragment, type JsonNode } from "@/features/stagebook/editor/export-document";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { examPhase, showCode } from "./exam-core";
import { liveNow, splitSections } from "./sections";
import { readLook, slidesOf, type Look, type Slide } from "./slides";

/** Aulas e planos do espaço: páginas do Engrena marcadas em `teaching_docs`. */
export async function listTeachingDocs(scope: StagebookScope) {
  const rows = await db
    .select({ id: documents.id, title: documents.title, icon: documents.icon, updatedAt: documents.updatedAt, kind: teachingDocs.kind, slug: teachingDocs.slug, publishedAt: teachingDocs.publishedAt, className: teachingDocs.className, subject: teachingDocs.subject, minutes: teachingDocs.minutes, scheduledOn: teachingDocs.scheduledOn, taughtAt: teachingDocs.taughtAt, trailId: teachingDocs.trailId, trailOrder: teachingDocs.trailOrder, pairId: teachingDocs.pairId })
    .from(teachingDocs)
    .innerJoin(documents, eq(documents.id, teachingDocs.documentId))
    .where(liveDocumentWhere(scope))
    .orderBy(desc(documents.updatedAt))
    .limit(400);
  return rows.map((r) => ({ ...r, taughtAt: r.taughtAt?.toISOString() ?? null, updatedAt: r.updatedAt.toISOString(), publishedAt: r.publishedAt?.toISOString() ?? null, changed: !!r.publishedAt && r.updatedAt.getTime() > r.publishedAt.getTime() + 1000 }));
}
export type TeachingDoc = Awaited<ReturnType<typeof listTeachingDocs>>[number];

/**
 * O que vai para a página pública. Blocos vivos e sincronizados saem: eles
 * mostram dados do espaço (tarefas, provas, resultados), que não são da turma.
 * Menção a outra página vira só o texto.
 */
export type ExamLink = { title: string; code: string };
export function publicContent(state: Record<string, unknown>, examLinks: Record<string, ExamLink> = {}): Record<string, unknown> {
  const clean = (n: JsonNode): JsonNode[] => {
    // Prova: o bloco sai, e entra só o botão, se o professor pediu.
    const exam = n.type === "stagebook-embed" ? examLinks[examIdOf(n) ?? ""] : undefined;
    if (exam) return [{ type: "paragraph", children: [{ type: "link", url: `/prova/${exam.code}`, children: [{ type: "text", text: `Fazer a prova: ${exam.title}`, format: 1 }] }] }];
    if (n.type === "stagebook-embed" || n.type === "synced-block" || n.type === "smart-block") return [];
    if (n.type === "page-mention" || n.docId) return [{ type: "text", text: n.title || "página", format: 0 }];
    return [n.children ? { ...n, children: n.children.flatMap(clean) } : n];
  };
  const root = (state as { root?: JsonNode }).root;
  return { root: { ...root, type: "root", children: (root?.children ?? []).flatMap(clean) } };
}

const examIdOf = (n: JsonNode) => (n.type === "stagebook-embed" ? (/^(?:exam|mock):([0-9a-f-]{36})$/i.exec(n.refId ?? "")?.[1] ?? null) : null);
const REMOVED: Record<string, string> = { "synced-block": "Bloco sincronizado", "smart-block": "Bloco inteligente" };

/** O que não vai para a turma, e as provas abertas que podem virar botão. */
export async function lessonCheck(scope: StagebookScope, state: unknown): Promise<{ removed: string[]; exams: (ExamLink & { id: string })[] }> {
  const removed: string[] = [];
  const ids = new Set<string>();
  const walk = (n: JsonNode) => {
    const exam = examIdOf(n);
    if (exam) ids.add(exam);
    else if (n.type === "stagebook-embed") removed.push(n.label?.trim() || "Bloco do painel");
    else if (REMOVED[n.type]) removed.push(REMOVED[n.type]);
    n.children?.forEach(walk);
  };
  ((state as { root?: JsonNode } | null)?.root?.children ?? []).forEach(walk);
  const rows = ids.size
    ? await db.select().from(exams).where(and(inArray(exams.id, [...ids]), scopeWhere(scope, { userId: exams.userId, teamId: exams.teamId })))
    : [];
  const open = rows.flatMap((e) => (e.code && ["aberta", "agendada"].includes(examPhase(e, new Date())) ? [{ id: e.id, title: e.title, code: showCode(e.code) }] : []));
  for (const e of rows) if (!open.some((o) => o.id === e.id)) removed.push(`Prova “${e.title}” (sem código aberto)`);
  return { removed, exams: open };
}

export type LessonSection = { title: string; minutes: number | null; html: string };
export type PublicLesson = { slug: string; title: string; by: string | null; publishedAt: Date; html: string; sections: LessonSection[] };

async function published(slug: string) {
  if (!/^[\w-]{12,40}$/.test(slug)) return null;
  const [row] = await db
    .select({ title: teachingDocs.publishedTitle, content: teachingDocs.publishedContent, publishedAt: teachingDocs.publishedAt, userId: documents.userId, teamId: documents.teamId, by: users.name })
    .from(teachingDocs)
    .innerJoin(documents, eq(documents.id, teachingDocs.documentId))
    .leftJoin(users, eq(users.id, documents.createdBy))
    // Página na lixeira some do ar na hora.
    .where(and(eq(teachingDocs.slug, slug), isNull(documents.deletedAt), isNotNull(teachingDocs.publishedAt)))
    .limit(1);
  return row?.content ? row : null;
}

export async function getPublicLesson(slug: string): Promise<PublicLesson | null> {
  const row = await published(slug);
  if (!row) return null;
  const images = Object.fromEntries(collectImageAssetIds(row.content).map((id) => [id, `/api/aula/${slug}/${id}`]));
  return {
    slug,
    title: row.title ?? "Aula",
    by: row.by,
    publishedAt: row.publishedAt!,
    html: documentToFragment(row.content, { images, renderMath }),
    sections: sectionsOf(row.content, images),
  };
}
const renderMath = (latex: string, display: boolean) => katex.renderToString(latex, { displayMode: display, throwOnError: false });
const sectionsOf = (state: unknown, images: Record<string, string>): LessonSection[] =>
  splitSections(state).map((s) => ({ title: s.title, minutes: s.minutes, html: documentToFragment({ root: { type: "root", children: s.nodes } }, { images, renderMath }) }));

/** Em que parte o professor está. Nulo = a aula não está ao vivo. */
export async function liveStep(slug: string): Promise<number | null> {
  if (!/^[\w-]{12,40}$/.test(slug)) return null;
  const [row] = await db.select({ step: teachingDocs.liveStep, at: teachingDocs.liveAt }).from(teachingDocs).where(eq(teachingDocs.slug, slug)).limit(1);
  return row ? liveNow(row.step, row.at) : null;
}

/* --------------------------------------------------------------- apresentar */

export type PresentSection = { title: string; minutes: number | null; slides: Slide[] };
export type Presentation = { id: string; title: string; className: string | null; slug: string | null; changed: boolean; look: Look; sections: PresentSection[]; plan: { title: string; html: string } | null };

/** A aula para o telão. É o rascunho, limpo como na publicação: o telão também é público. */
export async function getPresentation(scope: StagebookScope, id: string): Promise<Presentation | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const load = async (docId: string) =>
    (
      await db
        .select({ title: documents.title, content: documents.content, updatedAt: documents.updatedAt, kind: teachingDocs.kind, slug: teachingDocs.slug, publishedAt: teachingDocs.publishedAt, className: teachingDocs.className, pairId: teachingDocs.pairId, look: teachingDocs.look })
        .from(teachingDocs)
        .innerJoin(documents, eq(documents.id, teachingDocs.documentId))
        .where(and(eq(documents.id, docId), liveDocumentWhere(scope)))
        .limit(1)
    )[0];
  const row = await load(id);
  if (!row || row.kind !== "aula") return null;
  const content = publicContent((row.content ?? {}) as Record<string, unknown>);
  const images = await privateImages(scope, content);
  const pair = row.pairId ? await load(row.pairId) : undefined;
  return {
    id,
    title: row.title,
    className: row.className,
    slug: row.slug,
    changed: !!row.publishedAt && row.updatedAt.getTime() > row.publishedAt.getTime() + 1000,
    look: readLook(row.look),
    sections: splitSections(content).map((s) => ({ title: s.title, minutes: s.minutes, slides: slidesOf(s.title, s.nodes, { images, renderMath }) })),
    plan: pair ? { title: pair.title, html: documentToFragment(publicContent((pair.content ?? {}) as Record<string, unknown>), { renderMath }) } : null,
  };
}
async function privateImages(scope: StagebookScope, state: unknown): Promise<Record<string, string>> {
  const ids = collectImageAssetIds(state).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  if (!ids.length || !isR2Configured()) return {};
  const rows = await db.select({ id: engrenaAssets.id, key: engrenaAssets.objectKey, name: engrenaAssets.fileName }).from(engrenaAssets).where(and(inArray(engrenaAssets.id, ids), scopeWhere(scope, { userId: engrenaAssets.userId, teamId: engrenaAssets.teamId })));
  // Uma aula dura mais que o padrão de uma hora do link.
  return Object.fromEntries(await Promise.all(rows.map(async (r) => [r.id, await createFileLink(r.key, { fileName: r.name, expiresIn: 6 * 3600 })] as const)));
}

/* ------------------------------------------------------------------ trilhas */

export async function listTrails(scope: StagebookScope) {
  return db
    .select({ id: teachingTrails.id, title: teachingTrails.title, description: teachingTrails.description, slug: teachingTrails.slug })
    .from(teachingTrails)
    .where(scopeWhere(scope, { userId: teachingTrails.userId, teamId: teachingTrails.teamId }))
    .orderBy(asc(teachingTrails.title))
    .limit(100);
}
export type Trail = Awaited<ReturnType<typeof listTrails>>[number];

export type PublicTrail = { slug: string; title: string; description: string | null; lessons: { slug: string; title: string; minutes: number | null }[] };
/** Só as aulas publicadas, na ordem. Rascunho não aparece nem como "em breve". */
export async function getPublicTrail(slug: string): Promise<PublicTrail | null> {
  if (!/^[\w-]{12,40}$/.test(slug)) return null;
  const [trail] = await db.select().from(teachingTrails).where(eq(teachingTrails.slug, slug)).limit(1);
  if (!trail) return null;
  const rows = await db
    .select({ slug: teachingDocs.slug, title: teachingDocs.publishedTitle, minutes: teachingDocs.minutes })
    .from(teachingDocs)
    .innerJoin(documents, eq(documents.id, teachingDocs.documentId))
    .where(and(eq(teachingDocs.trailId, trail.id), isNotNull(teachingDocs.slug), isNotNull(teachingDocs.publishedAt), isNull(documents.deletedAt)))
    .orderBy(asc(teachingDocs.trailOrder), asc(teachingDocs.createdAt));
  return { slug, title: trail.title, description: trail.description, lessons: rows.map((r) => ({ slug: r.slug!, title: r.title ?? "Aula", minutes: r.minutes })) };
}

/** Imagem de uma aula publicada: precisa estar na versão no ar e ser do mesmo espaço da página. */
export async function lessonImage(slug: string, assetId: string) {
  const row = await published(slug);
  if (!row || !collectImageAssetIds(row.content).includes(assetId)) return null;
  const [asset] = await db
    .select({ key: engrenaAssets.objectKey, type: engrenaAssets.contentType, name: engrenaAssets.fileName })
    .from(engrenaAssets)
    .where(and(eq(engrenaAssets.id, assetId), row.teamId ? eq(engrenaAssets.teamId, row.teamId) : and(eq(engrenaAssets.userId, row.userId!), isNull(engrenaAssets.teamId))))
    .limit(1);
  return asset && /^image\/(png|jpe?g|webp|gif|avif)$/.test(asset.type) ? asset : null;
}
