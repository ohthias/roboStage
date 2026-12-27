import "server-only";

import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import katex from "katex";
import { db } from "@/db/client";
import { documents, engrenaAssets, teachingDocs, users } from "@/db/schema";
import { liveDocumentWhere } from "@/features/stagebook/documents/lib/history-core";
import { collectImageAssetIds, documentToFragment, type JsonNode } from "@/features/stagebook/editor/export-document";
import type { StagebookScope } from "@/features/stagebook/lib/scope";

/** Aulas e planos do espaço: páginas do Engrena marcadas em `teaching_docs`. */
export async function listTeachingDocs(scope: StagebookScope) {
  const rows = await db
    .select({ id: documents.id, title: documents.title, icon: documents.icon, updatedAt: documents.updatedAt, kind: teachingDocs.kind, slug: teachingDocs.slug, publishedAt: teachingDocs.publishedAt })
    .from(teachingDocs)
    .innerJoin(documents, eq(documents.id, teachingDocs.documentId))
    .where(liveDocumentWhere(scope))
    .orderBy(desc(documents.updatedAt))
    .limit(200);
  return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString(), publishedAt: r.publishedAt?.toISOString() ?? null, changed: !!r.publishedAt && r.updatedAt.getTime() > r.publishedAt.getTime() + 1000 }));
}
export type TeachingDoc = Awaited<ReturnType<typeof listTeachingDocs>>[number];

/**
 * O que vai para a página pública. Blocos vivos e sincronizados saem: eles
 * mostram dados do espaço (tarefas, provas, resultados), que não são da turma.
 * Menção a outra página vira só o texto.
 */
export function publicContent(state: Record<string, unknown>): Record<string, unknown> {
  const clean = (n: JsonNode): JsonNode[] => {
    if (n.type === "stagebook-embed" || n.type === "synced-block" || n.type === "smart-block") return [];
    if (n.type === "page-mention" || n.docId) return [{ type: "text", text: n.title || "página", format: 0 }];
    return [n.children ? { ...n, children: n.children.flatMap(clean) } : n];
  };
  const root = (state as { root?: JsonNode }).root;
  return { root: { ...root, type: "root", children: (root?.children ?? []).flatMap(clean) } };
}

export type PublicLesson = { slug: string; title: string; by: string | null; publishedAt: Date; html: string };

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
    html: documentToFragment(row.content, { images, renderMath: (latex, display) => katex.renderToString(latex, { displayMode: display, throwOnError: false }) }),
  };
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
