import "server-only";

import { and, desc, eq, inArray, isNotNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { engrenaAssets, engrenaLinks, quickbrickNotebooks, quickbrickPhotos, type EngrenaAssetRow } from "@/db/schema";
import { creatorScopeWhere, requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, scopeKey, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { ValidationError, optionalText, requireOneOf } from "@/features/stagebook/lib/validation";
import { deleteObject, headObject, isR2Configured, presignUpload } from "@/lib/r2";
import { createFileLink } from "@/lib/security/file-links";
import { refKey, resourceHref } from "../../shared/resources";
import { resolveRefs } from "../../shared/lib/resources.server";
import { createLink, linkScopeWhere, projectMemberIds } from "../../connections/lib/links.server";
import {
  ASSET_CATEGORIES,
  ASSET_MAX_BYTES,
  categoryFor,
  extensionOf,
  type AssetCategory,
  type AssetItem,
  type AssetSource,
} from "./asset-core";

/**
 * Acervo: visão central dos arquivos do espaço. Arquivos enviados aqui ficam
 * em `engrena_assets` (R2, URL pré-assinada); fotos do robô e projetos do
 * Studio 2.0 continuam nas tabelas do QuickBrick e só são listados (nada é
 * copiado). "Usado em" vem da ferramenta de origem, dos projetos e da Trama.
 */

const assetWhere = (scope: StagebookScope) => scopeWhere(scope, { userId: engrenaAssets.userId, teamId: engrenaAssets.teamId });

/** Prefixo das chaves do espaço: a confirmação só aceita chaves daqui. */
function keyPrefix(scope: StagebookScope) {
  return `engrena/${scopeKey(scope).replace(":", "-")}/`;
}

function requireStorage() {
  if (!isR2Configured()) throw new ValidationError("O armazenamento de arquivos não está configurado neste ambiente.");
}

export async function prepareAssetUpload(scope: StagebookScope, input: { fileName: unknown; size: unknown }) {
  requireCapability(scope, "tool.create");
  requireStorage();
  const fileName = typeof input.fileName === "string" ? input.fileName.trim().slice(0, 200) : "";
  if (!fileName) throw new ValidationError("Arquivo sem nome.");
  const size = Number(input.size);
  if (!(size > 0) || size > ASSET_MAX_BYTES) throw new ValidationError("O arquivo pode ter no máximo 80 MB.");
  const ext = extensionOf(fileName) || "bin";
  const key = `${keyPrefix(scope)}${crypto.randomUUID()}.${ext}`;
  return { key, uploadUrl: await presignUpload(key) };
}

export type ConfirmAssetInput = {
  key: unknown;
  fileName: unknown;
  contentType?: unknown;
  title?: unknown;
  description?: unknown;
  season?: unknown;
  category?: unknown;
  projectId?: unknown;
};

/**
 * Confirma o envio: confere a chave, o objeto e o tamanho real. Se o mesmo
 * arquivo (nome + tamanho) já está no Acervo do espaço, o novo envio é
 * descartado e o existente é devolvido — o Acervo não duplica arquivos.
 */
export async function confirmAssetUpload(scope: StagebookScope, input: ConfirmAssetInput) {
  requireCapability(scope, "tool.create");
  requireStorage();
  if (typeof input.key !== "string" || !input.key.startsWith(keyPrefix(scope))) throw new ValidationError("Arquivo inválido.");
  const fileName = typeof input.fileName === "string" ? input.fileName.trim().slice(0, 200) : "";
  if (!fileName) throw new ValidationError("Arquivo sem nome.");
  const head = await headObject(input.key);
  if (!head) throw new ValidationError("O envio não foi concluído. Tente novamente.");
  if (head.size > ASSET_MAX_BYTES) {
    await deleteObject(input.key);
    throw new ValidationError("O arquivo pode ter no máximo 80 MB.");
  }
  const contentType = (typeof input.contentType === "string" && input.contentType) || head.contentType || "application/octet-stream";

  const [duplicate] = await db
    .select()
    .from(engrenaAssets)
    .where(and(assetWhere(scope), eq(engrenaAssets.fileName, fileName), eq(engrenaAssets.size, head.size)))
    .limit(1);
  let asset: EngrenaAssetRow;
  let reused = false;
  if (duplicate) {
    await deleteObject(input.key).catch(() => undefined);
    asset = duplicate;
    reused = true;
  } else {
    const category = input.category ? requireOneOf(input.category, ASSET_CATEGORIES, "Categoria") : categoryFor(fileName, contentType);
    [asset] = await db
      .insert(engrenaAssets)
      .values({
        ...scopeOwnership(scope),
        objectKey: input.key,
        fileName,
        contentType: contentType.slice(0, 120),
        size: head.size,
        category,
        title: optionalText(input.title, 160),
        description: optionalText(input.description, 1000),
        season: optionalText(input.season, 40),
        createdBy: scope.userId,
      })
      .returning();
  }
  if (typeof input.projectId === "string" && input.projectId) {
    await createLink(scope, { sourceKind: "project", sourceId: input.projectId, targetKind: "asset", targetId: asset.id, relation: "contem" });
  }
  return { asset, reused };
}

export async function requireAsset(scope: StagebookScope, id: string) {
  const [row] = await db.select().from(engrenaAssets).where(and(eq(engrenaAssets.id, id), assetWhere(scope))).limit(1);
  if (!row) throw new StagebookAuthError("Arquivo não encontrado neste espaço.");
  return row;
}

export async function updateAssetIn(
  scope: StagebookScope,
  id: string,
  patch: { title?: unknown; description?: unknown; season?: unknown; category?: unknown },
) {
  requireCapability(scope, "tool.create");
  await requireAsset(scope, id);
  const set: Partial<typeof engrenaAssets.$inferInsert> = { updatedAt: new Date() };
  if (patch.title !== undefined) set.title = optionalText(patch.title, 160);
  if (patch.description !== undefined) set.description = optionalText(patch.description, 1000);
  if (patch.season !== undefined) set.season = optionalText(patch.season, 40);
  if (patch.category !== undefined) set.category = requireOneOf(patch.category, ASSET_CATEGORIES, "Categoria");
  await db.update(engrenaAssets).set(set).where(eq(engrenaAssets.id, id));
}

/** Exclui do Acervo e do armazenamento (quem enviou, ou técnico/mentor). */
export async function deleteAssetIn(scope: StagebookScope, id: string) {
  const row = await requireAsset(scope, id);
  if (scope.type === "team" && !canDeleteResource(scope.role, row.createdBy, scope.userId)) {
    throw new StagebookAuthError("Só quem enviou o arquivo, técnicos e mentores podem excluí-lo.");
  }
  await db
    .delete(engrenaLinks)
    .where(
      and(
        linkScopeWhere(scope),
        or(
          and(eq(engrenaLinks.sourceKind, "asset"), eq(engrenaLinks.sourceId, id)),
          and(eq(engrenaLinks.targetKind, "asset"), eq(engrenaLinks.targetId, id)),
        ),
      ),
    );
  await db.delete(engrenaAssets).where(eq(engrenaAssets.id, id));
  if (isR2Configured()) await deleteObject(row.objectKey).catch(() => undefined);
}

/** URL temporária para ver/baixar (confere o espaço antes de assinar). */
export async function assetUrl(scope: StagebookScope, source: AssetSource, id: string) {
  requireStorage();
  if (source === "acervo") {
    const row = await requireAsset(scope, id);
    return { url: await createFileLink(row.objectKey, { fileName: row.fileName }), fileName: row.fileName, contentType: row.contentType };
  }
  if (source === "quickbrick-photo") {
    const [row] = await db
      .select({ key: quickbrickPhotos.objectKey, fileName: quickbrickPhotos.fileName, contentType: quickbrickPhotos.contentType })
      .from(quickbrickPhotos)
      .innerJoin(quickbrickNotebooks, eq(quickbrickNotebooks.id, quickbrickPhotos.notebookId))
      .where(and(eq(quickbrickPhotos.id, id), creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId })))
      .limit(1);
    if (!row) throw new StagebookAuthError("Arquivo não encontrado neste espaço.");
    return { url: await createFileLink(row.key, { fileName: row.fileName }), fileName: row.fileName, contentType: row.contentType };
  }
  const [nb] = await db
    .select({ key: quickbrickNotebooks.studioKey, fileName: quickbrickNotebooks.studioFileName })
    .from(quickbrickNotebooks)
    .where(and(eq(quickbrickNotebooks.id, id), creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId })))
    .limit(1);
  if (!nb?.key || !nb.fileName) throw new StagebookAuthError("Arquivo não encontrado neste espaço.");
  return { url: await createFileLink(nb.key, { fileName: nb.fileName }), fileName: nb.fileName, contentType: "application/octet-stream" };
}

export type AcervoFilters = { q?: string; category?: AssetCategory; season?: string; project?: string; source?: AssetSource };

/** Todos os arquivos do espaço, com "usado em". Três consultas + uma por tipo de vínculo. */
export async function listAcervo(scope: StagebookScope, filters: AcervoFilters = {}): Promise<AssetItem[]> {
  const nbScope = creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId });
  const [assets, photos, studios] = await Promise.all([
    !filters.source || filters.source === "acervo"
      ? db.select().from(engrenaAssets).where(assetWhere(scope)).orderBy(desc(engrenaAssets.createdAt)).limit(500)
      : [],
    !filters.source || filters.source === "quickbrick-photo"
      ? db
          .select({
            id: quickbrickPhotos.id,
            fileName: quickbrickPhotos.fileName,
            title: quickbrickPhotos.title,
            notes: quickbrickPhotos.notes,
            contentType: quickbrickPhotos.contentType,
            size: quickbrickPhotos.size,
            createdAt: quickbrickPhotos.createdAt,
            createdBy: quickbrickPhotos.userId,
            notebookId: quickbrickNotebooks.id,
            notebookName: quickbrickNotebooks.name,
            season: quickbrickNotebooks.season,
          })
          .from(quickbrickPhotos)
          .innerJoin(quickbrickNotebooks, eq(quickbrickNotebooks.id, quickbrickPhotos.notebookId))
          .where(nbScope)
          .orderBy(desc(quickbrickPhotos.createdAt))
          .limit(500)
      : [],
    !filters.source || filters.source === "studio"
      ? db
          .select({
            id: quickbrickNotebooks.id,
            name: quickbrickNotebooks.name,
            fileName: quickbrickNotebooks.studioFileName,
            size: quickbrickNotebooks.studioSize,
            at: quickbrickNotebooks.studioUploadedAt,
            season: quickbrickNotebooks.season,
            createdBy: quickbrickNotebooks.userId,
          })
          .from(quickbrickNotebooks)
          .where(and(nbScope, isNotNull(quickbrickNotebooks.studioKey)))
      : [],
  ]);

  // Vínculos da Trama dos arquivos do Acervo (projetos inclusos), numa consulta.
  const assetIds = assets.map((a) => a.id);
  const links = assetIds.length
    ? await db
        .select()
        .from(engrenaLinks)
        .where(
          and(
            linkScopeWhere(scope),
            or(
              and(eq(engrenaLinks.targetKind, "asset"), inArray(engrenaLinks.targetId, assetIds)),
              and(eq(engrenaLinks.sourceKind, "asset"), inArray(engrenaLinks.sourceId, assetIds)),
            ),
          ),
        )
    : [];
  const otherEnds = links.map((l) => (l.targetKind === "asset" && assetIds.includes(l.targetId) ? { kind: l.sourceKind, id: l.sourceId } : { kind: l.targetKind, id: l.targetId }));
  const refs = await resolveRefs(scope, otherEnds);
  const usedBy = new Map<string, AssetItem["usedIn"]>();
  links.forEach((l, i) => {
    const assetId = l.targetKind === "asset" && assetIds.includes(l.targetId) ? l.targetId : l.sourceId;
    const ref = refs.get(refKey(otherEnds[i].kind, otherEnds[i].id));
    if (!ref) return;
    usedBy.set(assetId, [...(usedBy.get(assetId) ?? []), { kind: ref.kind, id: ref.id, title: ref.title, href: ref.href }]);
  });

  let items: AssetItem[] = [
    ...assets.map((a) => ({
      source: "acervo" as const,
      id: a.id,
      name: a.title || a.fileName,
      fileName: a.fileName,
      contentType: a.contentType,
      size: a.size,
      category: (ASSET_CATEGORIES as readonly string[]).includes(a.category) ? (a.category as AssetCategory) : "outro",
      season: a.season,
      description: a.description,
      createdAt: a.createdAt.toISOString(),
      createdBy: a.createdBy,
      usedIn: usedBy.get(a.id) ?? [],
    })),
    ...photos.map((p) => ({
      source: "quickbrick-photo" as const,
      id: p.id,
      name: p.title || p.fileName,
      fileName: p.fileName,
      contentType: p.contentType,
      size: p.size,
      category: "imagem" as const,
      season: p.season,
      description: p.notes,
      createdAt: p.createdAt.toISOString(),
      createdBy: p.createdBy,
      usedIn: [{ kind: "quickbrick", id: p.notebookId, title: p.notebookName, href: resourceHref("quickbrick", p.notebookId) }],
    })),
    ...studios.map((s) => ({
      source: "studio" as const,
      id: s.id,
      name: s.fileName ?? "Projeto do Studio",
      fileName: s.fileName ?? "projeto.io",
      contentType: "application/octet-stream",
      size: s.size ?? 0,
      category: "studio" as const,
      season: s.season,
      description: null,
      createdAt: (s.at ?? new Date(0)).toISOString(),
      createdBy: s.createdBy,
      usedIn: [{ kind: "quickbrick", id: s.id, title: s.name, href: resourceHref("quickbrick", s.id) }],
    })),
  ];

  if (filters.project) {
    const members = await projectMemberIds(scope, [filters.project]);
    const inProject = new Set(members.map((m) => refKey(m.kind, m.id)));
    items = items.filter(
      (it) =>
        (it.source === "acervo" && inProject.has(refKey("asset", it.id))) ||
        it.usedIn.some((u) => inProject.has(refKey(u.kind, u.id))),
    );
  }
  const q = filters.q?.trim().toLowerCase();
  return items
    .filter(
      (it) =>
        (!filters.category || it.category === filters.category) &&
        (!filters.season || it.season === filters.season) &&
        (!q || `${it.name} ${it.fileName} ${it.description ?? ""}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
