"use server";

import { limitAction } from "@/lib/security/limits";
import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import { revalidatePath } from "next/cache";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { leagues, teams } from "@/db/schema";
import { quickbrickProfile, type QuickbrickProfile } from "@/features/stagebook/lib/league-features";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import { type StagebookScope } from "@/features/stagebook/lib/scope";
import { creatorScopeWhere, requireRole } from "@/features/stagebook/lib/permissions";
import { runAction, type ActionResult } from "@/lib/action-result";
import {
  ValidationError,
  optionalDate,
  optionalText,
  requireText,
  requireUuid,
} from "@/features/stagebook/lib/validation";
import { milestonesForResources, tagsForResources } from "@/features/stagebook/lib/labels-core";
import {
  deleteObject,
  deleteObjects,
  headObject,
  isR2Configured,
  presignUpload,
} from "@/lib/r2";
import { createFileLink } from "@/lib/security/file-links";
import {
  COVER_COLORS,
  DIAGRAM_META,
  NOTEBOOK_MAX_PHOTOS,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  STUDIO_MAX_BYTES,
  diagramAllowed,
  isDiagramKind,
  seasonForProfile,
  seasonsFor,
  summarizeDiagram,
  type DiagramKind,
  type NotebookCardDTO,
  type NotebookDTO,
  type NotebookDiagramDTO,
  type NotebookLeagueDTO,
  type NotebookPhotoDTO,
  type QuickbrickLeague,
} from "@/features/quickbrick/notebook/lib/notebook";
import { cleanDiagram, starterDiagram } from "@/features/quickbrick/robot-diagrams/lib";
import { dayKey } from "@/lib/day";
import { readArena, type NotebookArena } from "@/features/quickbrick/obr-resgate/lib/arena";
import { quickbrickDiagrams, quickbrickNotebooks, quickbrickPhotos } from "@/db/schema/quickbrick";

/**
 * QuickBrick Studio — caderno do robô.
 *
 * Mesmo modelo de escopo do ThinkLab/LabTest: `userId` guarda o criador e
 * `teamId` (opcional) define o espaço da equipe. Toda leitura/escrita passa
 * por `creatorScopeWhere`, então itens de outro espaço nunca vazam.
 *
 * Integração com as competições: todo caderno pertence a uma liga que o
 * usuário acompanha em "Ligas e Competições". O perfil da liga (ver
 * `features/stagebook/lib/league-features.ts`) decide quais diagramas e
 * temporadas valem: FLL Challenge, FTC e OBR têm os seus; as outras usam os
 * que falam do robô.
 */

const MAX_DIAGRAMS = 30;
const BASE = "/dashboard/quickbrick";

type NotebookRow = typeof quickbrickNotebooks.$inferSelect;

const notebookScope = (scope: StagebookScope) =>
  creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId });

async function requireNotebook(scope: StagebookScope, id: string): Promise<NotebookRow> {
  requireUuid(id, "caderno");
  const [row] = await db
    .select()
    .from(quickbrickNotebooks)
    .where(and(eq(quickbrickNotebooks.id, id), notebookScope(scope)))
    .limit(1);
  if (!row) throw new ValidationError("Caderno não encontrado.");
  return row;
}

async function touch(id: string) {
  await db.update(quickbrickNotebooks).set({ updatedAt: new Date() }).where(eq(quickbrickNotebooks.id, id));
}

function refresh(id?: string) {
  revalidatePath(BASE);
  if (id) revalidatePath(`${BASE}/${id}`);
}

function parseSeason(value: unknown, profile: QuickbrickProfile | null) {
  if (!value) return null;
  return seasonsFor(profile).some((s) => s.id === value) ? String(value) : null;
}

function parseColor(value: unknown) {
  return typeof value === "string" && (COVER_COLORS as readonly string[]).includes(value) ? value : COVER_COLORS[0];
}

function requireR2() {
  if (!isR2Configured()) {
    throw new ValidationError("O armazenamento de arquivos ainda não foi configurado neste servidor.");
  }
}

const iso = (d: Date | string) => new Date(d).toISOString();

// ---------------------------------------------------------------------------
// Competições
// ---------------------------------------------------------------------------

/** Ligas que o usuário acompanha, marcando quais têm o QuickBrick liberado. */
export async function listQuickbrickLeagues(): Promise<QuickbrickLeague[]> {
  const scope = await resolveToolScope("quickbrick");
  const rows = await getUserLeagues(scope.userId);
  return rows
    .map((r) => ({
      id: r.leagueId,
      code: r.code,
      name: r.name,
      relation: r.relationType,
      season: r.season,
      ...supportOf(r),
    }))
    .sort((a, b) => Number(b.supported) - Number(a.supported));
}

function supportOf(league: { code: string; name: string }) {
  const profile = quickbrickProfile(league);
  return { profile, supported: profile !== null };
}

/**
 * Valida a liga escolhida para um caderno: precisa existir, estar entre as
 * competições do usuário e ter o QuickBrick liberado.
 */
async function requireSupportedLeague(scope: StagebookScope, leagueId: unknown) {
  if (!leagueId) throw new ValidationError("Escolha a competição do caderno.");
  const id = requireUuid(leagueId, "competição");
  const league = (await getUserLeagues(scope.userId)).find((l) => l.leagueId === id);
  const row = league && { id: league.leagueId, code: league.code, name: league.name };
  if (!row) {
    throw new ValidationError("Adicione esta competição em Ligas e Competições antes de criar o caderno.");
  }
  const { profile } = supportOf(row);
  if (!profile) {
    throw new ValidationError(`O QuickBrick Studio ainda não tem suporte para ${row.code}. `);
  }
  return { ...row, profile };
}

/** Liga de cada caderno (por id), já com a marca de suporte. */
async function leaguesById(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((v): v is string => Boolean(v)))];
  if (!unique.length) return new Map<string, NonNullable<NotebookLeagueDTO>>();
  const rows = await db
    .select({ id: leagues.id, code: leagues.code, name: leagues.name })
    .from(leagues)
    .where(inArray(leagues.id, unique));
  return new Map(rows.map((r) => [r.id, { ...r, ...supportOf(r) }]));
}

/** Bloqueia escrita de conteúdo em cadernos de liga sem suporte. */
async function requireNotebookSupported(row: NotebookRow) {
  const league = (await leaguesById([row.leagueId])).get(row.leagueId ?? "");
  if (!league) throw new ValidationError("Defina a competição do caderno em “Editar” para continuar.");
  if (!league.profile) {
    throw new ValidationError(`O QuickBrick Studio ainda não tem suporte para ${league.code}.`);
  }
  return { ...league, profile: league.profile };
}

function toNotebookDTO(
  row: NotebookRow,
  extras: Pick<NotebookDTO, "tags" | "milestone" | "league">,
): NotebookDTO {
  return {
    id: row.id,
    name: row.name,
    robotName: row.robotName,
    description: row.description,
    season: row.season,
    coverColor: row.coverColor,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    studio:
      row.studioKey && row.studioFileName
        ? {
            fileName: row.studioFileName,
            size: row.studioSize ?? 0,
            uploadedAt: iso(row.studioUploadedAt ?? row.updatedAt),
          }
        : null,
    ...extras,
  };
}

async function toPhotoDTO(row: typeof quickbrickPhotos.$inferSelect): Promise<NotebookPhotoDTO> {
  return {
    id: row.id,
    url: isR2Configured() ? await createFileLink(row.objectKey, { fileName: row.fileName }) : "",
    fileName: row.fileName,
    contentType: row.contentType,
    size: row.size,
    title: row.title,
    notes: row.notes,
    takenAt: iso(row.takenAt),
    createdAt: iso(row.createdAt),
  };
}

// ---------------------------------------------------------------------------
// Cadernos
// ---------------------------------------------------------------------------

export async function listNotebooks(): Promise<NotebookCardDTO[]> {
  const scope = await resolveToolScope("quickbrick");
  const rows = await db
    .select()
    .from(quickbrickNotebooks)
    .where(notebookScope(scope))
    .orderBy(desc(quickbrickNotebooks.updatedAt));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const [leagueMap, tagMap, milestoneMap, photoStats, diagramStats, covers] = await Promise.all([
    leaguesById(rows.map((r) => r.leagueId)),
    tagsForResources("quickbrick", ids),
    milestonesForResources("quickbrick", ids),
    db
      .select({ id: quickbrickPhotos.notebookId, n: sql<number>`count(*)::int` })
      .from(quickbrickPhotos)
      .where(inArray(quickbrickPhotos.notebookId, ids))
      .groupBy(quickbrickPhotos.notebookId),
    db
      .select({ id: quickbrickDiagrams.notebookId, n: sql<number>`count(*)::int` })
      .from(quickbrickDiagrams)
      .where(inArray(quickbrickDiagrams.notebookId, ids))
      .groupBy(quickbrickDiagrams.notebookId),
    // Foto mais recente de cada caderno vira a "capa".
    db
      .selectDistinctOn([quickbrickPhotos.notebookId], {
        id: quickbrickPhotos.notebookId,
        key: quickbrickPhotos.objectKey,
      })
      .from(quickbrickPhotos)
      .where(inArray(quickbrickPhotos.notebookId, ids))
      .orderBy(quickbrickPhotos.notebookId, desc(quickbrickPhotos.takenAt)),
  ]);

  const photoCount = new Map(photoStats.map((r) => [r.id, r.n]));
  const diagramCount = new Map(diagramStats.map((r) => [r.id, r.n]));
  const coverKey = new Map(covers.map((r) => [r.id, r.key]));
  const canSign = isR2Configured();

  return Promise.all(
    rows.map(async (row) => {
      const key = coverKey.get(row.id);
      return {
        ...toNotebookDTO(row, {
          league: (row.leagueId && leagueMap.get(row.leagueId)) || null,
          tags: tagMap.get(row.id) ?? [],
          milestone: milestoneMap.get(row.id) ?? null,
        }),
        photoCount: photoCount.get(row.id) ?? 0,
        diagramCount: diagramCount.get(row.id) ?? 0,
        coverUrl: key && canSign ? await createFileLink(key, { expiresIn: 3600 }) : null,
      };
    }),
  );
}

export async function createNotebook(input: {
  leagueId: string;
  name: string;
  robotName?: string;
  description?: string;
  season?: string;
  coverColor?: string;
}): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const league = await requireSupportedLeague(scope, input.leagueId);
    const [created] = await db
      .insert(quickbrickNotebooks)
      .values({
        userId: scope.userId,
        teamId: scope.type === "team" ? scope.teamId : null,
        leagueId: league.id,
        name: requireText(input.name, "o nome do caderno", { maxLength: 100 }),
        robotName: optionalText(input.robotName, 80),
        description: optionalText(input.description, 1000),
        season: parseSeason(input.season, league.profile) ?? seasonsFor(league.profile)[0].id,
        coverColor: parseColor(input.coverColor),
      })
      .returning({ id: quickbrickNotebooks.id });
    refresh();
    return { id: created.id };
  });
}

export async function updateNotebook(
  id: string,
  input: {
    leagueId?: string;
    name?: string;
    robotName?: string | null;
    description?: string | null;
    season?: string | null;
    coverColor?: string;
  },
): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const current = await requireNotebook(scope, id);
    const patch: Partial<NotebookRow> = { updatedAt: new Date() };
    let profile: QuickbrickProfile | null = null;
    if (input.leagueId !== undefined && input.leagueId !== current.leagueId) {
      const league = await requireSupportedLeague(scope, input.leagueId);
      patch.leagueId = league.id;
      profile = league.profile;
      // Trocar de competição troca as temporadas válidas (FLL × OBR).
      if (input.season === undefined) patch.season = seasonForProfile(current.season, profile);
    } else {
      profile = (await leaguesById([current.leagueId])).get(current.leagueId ?? "")?.profile ?? null;
    }
    if (input.name !== undefined) patch.name = requireText(input.name, "o nome do caderno", { maxLength: 100 });
    if (input.robotName !== undefined) patch.robotName = optionalText(input.robotName, 80);
    if (input.description !== undefined) patch.description = optionalText(input.description, 1000);
    if (input.season !== undefined) patch.season = parseSeason(input.season, profile);
    if (input.coverColor !== undefined) patch.coverColor = parseColor(input.coverColor);
    await db.update(quickbrickNotebooks).set(patch).where(eq(quickbrickNotebooks.id, id));
    refresh(id);
  });
}

export async function deleteNotebook(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const notebook = await requireNotebook(scope, id);
    // Na equipe, só quem criou ou owner/mentor apaga o caderno inteiro.
    if (scope.type === "team" && notebook.userId !== scope.userId) requireRole(scope, ["owner", "mentor"]);

    const photos = await db
      .select({ key: quickbrickPhotos.objectKey })
      .from(quickbrickPhotos)
      .where(eq(quickbrickPhotos.notebookId, id));
    const keys = photos.map((p) => p.key);
    if (notebook.studioKey) keys.push(notebook.studioKey);

    await db.delete(quickbrickNotebooks).where(eq(quickbrickNotebooks.id, id));
    if (keys.length && isR2Configured()) await deleteObjects(keys);
    refresh();
  });
}

export type NotebookDetail = {
  notebook: NotebookDTO;
  photos: NotebookPhotoDTO[];
  diagrams: NotebookDiagramDTO[];
  storageReady: boolean;
  /** Competições do usuário (para trocar a liga do caderno). */
  leagues: QuickbrickLeague[];
};

export async function getNotebook(id: string): Promise<NotebookDetail | null> {
  const scope = await resolveToolScope("quickbrick");
  let row: NotebookRow;
  try {
    row = await requireNotebook(scope, id);
  } catch {
    return null;
  }

  const [photos, diagrams, tagMap, milestoneMap, leagueMap] = await Promise.all([
    db
      .select()
      .from(quickbrickPhotos)
      .where(eq(quickbrickPhotos.notebookId, id))
      .orderBy(asc(quickbrickPhotos.takenAt)),
    db
      .select()
      .from(quickbrickDiagrams)
      .where(eq(quickbrickDiagrams.notebookId, id))
      .orderBy(asc(quickbrickDiagrams.createdAt)),
    tagsForResources("quickbrick", [id]),
    milestonesForResources("quickbrick", [id]),
    leaguesById([row.leagueId]),
  ]);
  await db.update(quickbrickNotebooks).set({ lastAccessAt: new Date() }).where(eq(quickbrickNotebooks.id, id));

  return {
    notebook: toNotebookDTO(row, {
      league: (row.leagueId && leagueMap.get(row.leagueId)) || null,
      tags: tagMap.get(id) ?? [],
      milestone: milestoneMap.get(id) ?? null,
    }),
    photos: await Promise.all(photos.map(toPhotoDTO)),
    diagrams: diagrams.map((d) => ({
      id: d.id,
      kind: d.kind,
      title: d.title,
      season: d.season,
      summary: summarizeDiagram(d.kind, d.data),
      updatedAt: iso(d.updatedAt),
    })),
    storageReady: isR2Configured(),
    leagues: await listQuickbrickLeagues(),
  };
}

// ---------------------------------------------------------------------------
// Fotos (versões do robô) — envio direto ao R2 por URL pré-assinada
// ---------------------------------------------------------------------------

const extFrom = (fileName: string, fallback: string) => {
  const m = /\.([a-z0-9]{1,5})$/i.exec(fileName);
  return (m?.[1] ?? fallback).toLowerCase();
};

/**
 * Envio direto ao R2 em duas etapas, igual para fotos e projeto do Studio:
 * `prepareR2Upload` valida o tamanho e devolve a chave + URL pré-assinada;
 * depois do PUT no navegador, `verifyR2Upload` confere a chave, se o objeto
 * existe e o tamanho real (apagando o que passar do limite).
 */
const R2_UPLOADS = {
  photo: {
    folder: "photos",
    maxBytes: PHOTO_MAX_BYTES,
    tooLarge: "A foto pode ter no máximo 12 MB.",
    incomplete: "O envio da foto não foi concluído. Tente novamente.",
  },
  studio: {
    folder: "studio",
    maxBytes: STUDIO_MAX_BYTES,
    tooLarge: "O arquivo do Studio pode ter no máximo 60 MB.",
    incomplete: "O envio do arquivo não foi concluído. Tente novamente.",
  },
} as const;

type R2UploadKind = keyof typeof R2_UPLOADS;

const r2UploadPrefix = (kind: R2UploadKind, notebookId: string) =>
  `notebooks/${notebookId}/${R2_UPLOADS[kind].folder}/`;

async function prepareR2Upload(kind: R2UploadKind, notebookId: string, size: number, ext: string) {
  if (!(size > 0) || size > R2_UPLOADS[kind].maxBytes) {
    throw new ValidationError(R2_UPLOADS[kind].tooLarge);
  }
  const key = `${r2UploadPrefix(kind, notebookId)}${crypto.randomUUID()}.${ext}`;
  return { key, uploadUrl: await presignUpload(key) };
}

async function verifyR2Upload(kind: R2UploadKind, notebookId: string, key: unknown) {
  if (typeof key !== "string" || !key.startsWith(r2UploadPrefix(kind, notebookId))) {
    throw new ValidationError("Arquivo inválido.");
  }
  const head = await headObject(key);
  if (!head) throw new ValidationError(R2_UPLOADS[kind].incomplete);
  if (head.size > R2_UPLOADS[kind].maxBytes) {
    await deleteObject(key);
    throw new ValidationError(R2_UPLOADS[kind].tooLarge);
  }
  return { key, size: head.size };
}

export async function requestPhotoUpload(
  notebookId: string,
  file: { fileName: string; contentType: string; size: number },
): Promise<ActionResult<{ key: string; uploadUrl: string }>> {
  return runAction(async () => {
    requireR2();
    const scope = await resolveToolScope("quickbrick");
    await limitAction("upload", scope.userId);
    await requireNotebookSupported(await requireNotebook(scope, notebookId));
    if (!(PHOTO_TYPES as readonly string[]).includes(file.contentType)) {
      throw new ValidationError("Envie uma imagem JPG, PNG ou WEBP.");
    }
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(quickbrickPhotos)
      .where(eq(quickbrickPhotos.notebookId, notebookId));
    if (n >= NOTEBOOK_MAX_PHOTOS) {
      throw new ValidationError(`Este caderno já tem ${NOTEBOOK_MAX_PHOTOS} fotos. Remova uma para enviar outra.`);
    }
    return prepareR2Upload("photo", notebookId, file.size, extFrom(file.fileName, "jpg"));
  });
}

export async function confirmPhotoUpload(
  notebookId: string,
  input: { key: string; fileName: string; contentType: string; title?: string; notes?: string; takenAt?: string },
): Promise<ActionResult<NotebookPhotoDTO>> {
  return runAction(async () => {
    requireR2();
    const scope = await resolveToolScope("quickbrick");
    await requireNotebook(scope, notebookId);
    const head = await verifyR2Upload("photo", notebookId, input.key);

    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(quickbrickPhotos)
      .where(eq(quickbrickPhotos.notebookId, notebookId));
    if (n >= NOTEBOOK_MAX_PHOTOS) {
      await deleteObject(input.key);
      throw new ValidationError(`Este caderno já tem ${NOTEBOOK_MAX_PHOTOS} fotos.`);
    }

    const contentType = (PHOTO_TYPES as readonly string[]).includes(input.contentType) ? input.contentType : "image/jpeg";
    const [row] = await db
      .insert(quickbrickPhotos)
      .values({
        notebookId,
        userId: scope.userId,
        objectKey: input.key,
        fileName: requireText(input.fileName, "o nome do arquivo", { maxLength: 200 }),
        contentType,
        size: head.size,
        title: optionalText(input.title, 80),
        notes: optionalText(input.notes, 4000),
        takenAt: optionalDate(input.takenAt) ?? new Date(),
      })
      .returning();
    await touch(notebookId);
    refresh(notebookId);
    return toPhotoDTO(row);
  });
}

async function requirePhoto(scope: StagebookScope, photoId: string) {
  requireUuid(photoId, "foto");
  const [row] = await db
    .select({ photo: quickbrickPhotos })
    .from(quickbrickPhotos)
    .innerJoin(quickbrickNotebooks, eq(quickbrickNotebooks.id, quickbrickPhotos.notebookId))
    .where(and(eq(quickbrickPhotos.id, photoId), notebookScope(scope)))
    .limit(1);
  if (!row) throw new ValidationError("Foto não encontrada.");
  return row.photo;
}

export async function updatePhoto(
  photoId: string,
  input: { title?: string | null; notes?: string | null; takenAt?: string },
): Promise<ActionResult<NotebookPhotoDTO>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const photo = await requirePhoto(scope, photoId);
    const patch: Partial<typeof quickbrickPhotos.$inferInsert> = { updatedAt: new Date() };
    if (input.title !== undefined) patch.title = optionalText(input.title, 80);
    if (input.notes !== undefined) patch.notes = optionalText(input.notes, 4000);
    if (input.takenAt !== undefined) {
      const d = optionalDate(input.takenAt);
      if (!d) throw new ValidationError("Data e hora inválidas.");
      patch.takenAt = d;
    }
    const [row] = await db.update(quickbrickPhotos).set(patch).where(eq(quickbrickPhotos.id, photoId)).returning();
    await touch(photo.notebookId);
    return toPhotoDTO(row);
  });
}

export async function deletePhoto(photoId: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const photo = await requirePhoto(scope, photoId);
    await db.delete(quickbrickPhotos).where(eq(quickbrickPhotos.id, photoId));
    if (isR2Configured()) await deleteObject(photo.objectKey).catch(() => undefined);
    await touch(photo.notebookId);
    refresh(photo.notebookId);
  });
}

// ---------------------------------------------------------------------------
// Projeto do BrickLink Studio 2.0 (.io)
// ---------------------------------------------------------------------------

export async function requestStudioUpload(
  notebookId: string,
  file: { fileName: string; size: number },
): Promise<ActionResult<{ key: string; uploadUrl: string }>> {
  return runAction(async () => {
    requireR2();
    const scope = await resolveToolScope("quickbrick");
    await limitAction("upload", scope.userId);
    await requireNotebookSupported(await requireNotebook(scope, notebookId));
    if (!/\.io$/i.test(file.fileName)) throw new ValidationError("Envie um arquivo .io do BrickLink Studio 2.0.");
    return prepareR2Upload("studio", notebookId, file.size, "io");
  });
}

export async function confirmStudioUpload(
  notebookId: string,
  input: { key: string; fileName: string },
): Promise<ActionResult<NonNullable<NotebookDTO["studio"]>>> {
  return runAction(async () => {
    requireR2();
    const scope = await resolveToolScope("quickbrick");
    const notebook = await requireNotebook(scope, notebookId);
    const head = await verifyR2Upload("studio", notebookId, input.key);
    const now = new Date();
    const fileName = requireText(input.fileName, "o nome do arquivo", { maxLength: 200 });
    await db
      .update(quickbrickNotebooks)
      .set({ studioKey: input.key, studioFileName: fileName, studioSize: head.size, studioUploadedAt: now, updatedAt: now })
      .where(eq(quickbrickNotebooks.id, notebookId));
    // Substitui o arquivo anterior.
    if (notebook.studioKey && notebook.studioKey !== input.key) {
      await deleteObject(notebook.studioKey).catch(() => undefined);
    }
    refresh(notebookId);
    return { fileName, size: head.size, uploadedAt: now.toISOString() };
  });
}

/** URL nova (curta) para o visualizador 3D baixar o .io. */
export async function getStudioFileUrl(notebookId: string): Promise<ActionResult<{ url: string; fileName: string }>> {
  return runAction(async () => {
    requireR2();
    const scope = await resolveToolScope("quickbrick");
    const notebook = await requireNotebook(scope, notebookId);
    if (!notebook.studioKey || !notebook.studioFileName) throw new ValidationError("Nenhum arquivo do Studio enviado.");
    return {
      url: await createFileLink(notebook.studioKey, { expiresIn: 900, fileName: notebook.studioFileName }),
      fileName: notebook.studioFileName,
    };
  });
}

export async function removeStudioFile(notebookId: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const notebook = await requireNotebook(scope, notebookId);
    await db
      .update(quickbrickNotebooks)
      .set({ studioKey: null, studioFileName: null, studioSize: null, studioUploadedAt: null, updatedAt: new Date() })
      .where(eq(quickbrickNotebooks.id, notebookId));
    if (notebook.studioKey && isR2Configured()) await deleteObject(notebook.studioKey).catch(() => undefined);
    refresh(notebookId);
  });
}

// ---------------------------------------------------------------------------
// Diagramas
// ---------------------------------------------------------------------------

export async function createDiagram(
  notebookId: string,
  input: { kind: string; title?: string; season?: string | null },
): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const notebook = await requireNotebook(scope, notebookId);
    const league = await requireNotebookSupported(notebook);
    if (!isDiagramKind(input.kind)) throw new ValidationError("Tipo de diagrama inválido.");
    if (!diagramAllowed(input.kind, league.profile)) {
      throw new ValidationError(`${DIAGRAM_META[input.kind].label} não faz parte do Studio de ${league.code}.`);
    }
    await requireRoom(notebookId);

    const meta = DIAGRAM_META[input.kind];
    const season = meta.needsSeason
      ? (parseSeason(input.season, league.profile) ?? seasonForProfile(notebook.season, league.profile))
      : null;
    const [row] = await db
      .insert(quickbrickDiagrams)
      .values({
        notebookId,
        kind: input.kind,
        title: optionalText(input.title, 80) ?? meta.label,
        season,
        data: starterDiagram(input.kind, league.profile, input.kind === "evolucao" ? await versionsOf(notebookId) : []),
      })
      .returning({ id: quickbrickDiagrams.id });
    await touch(notebookId);
    refresh(notebookId);
    return { id: row.id };
  });
}

async function versionsOf(notebookId: string) {
  const photos = await db
    .select({ title: quickbrickPhotos.title, notes: quickbrickPhotos.notes, takenAt: quickbrickPhotos.takenAt })
    .from(quickbrickPhotos)
    .where(eq(quickbrickPhotos.notebookId, notebookId))
    .orderBy(asc(quickbrickPhotos.takenAt));
  return photos.map((p, i) => ({ title: p.title?.trim() || `Versão ${i + 1}`, day: dayKey(p.takenAt), notes: p.notes }));
}

async function requireRoom(notebookId: string) {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(quickbrickDiagrams).where(eq(quickbrickDiagrams.notebookId, notebookId));
  if (n >= MAX_DIAGRAMS) throw new ValidationError(`Limite de ${MAX_DIAGRAMS} diagramas por caderno.`);
}

/** Copia o diagrama no mesmo caderno ou leva para outro do espaço. */
export async function copyDiagram(diagramId: string, targetNotebookId?: string): Promise<ActionResult<{ id: string; notebookId: string }>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const { diagram } = await requireDiagram(scope, diagramId);
    const notebookId = targetNotebookId ?? diagram.notebookId;
    const target = await requireNotebook(scope, notebookId);
    const league = await requireNotebookSupported(target);
    if (!diagramAllowed(diagram.kind, league.profile)) throw new ValidationError(`${DIAGRAM_META[diagram.kind].label} não faz parte do Studio de ${league.code}.`);
    await requireRoom(notebookId);
    const same = notebookId === diagram.notebookId;
    const [row] = await db
      .insert(quickbrickDiagrams)
      .values({ notebookId, kind: diagram.kind, title: same ? `${diagram.title.slice(0, 72)} (cópia)` : diagram.title, season: diagram.season, data: diagram.data })
      .returning({ id: quickbrickDiagrams.id });
    await touch(notebookId);
    refresh(notebookId);
    return { id: row.id, notebookId };
  });
}

/** Caderno novo com os mesmos diagramas: ponto de partida da próxima temporada. Fotos e .io ficam no original. */
export async function copyNotebook(id: string): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const source = await requireNotebook(scope, id);
    await requireNotebookSupported(source);
    const diagrams = await db.select().from(quickbrickDiagrams).where(eq(quickbrickDiagrams.notebookId, id)).orderBy(asc(quickbrickDiagrams.createdAt));
    const [created] = await db
      .insert(quickbrickNotebooks)
      .values({ userId: scope.userId, teamId: source.teamId, leagueId: source.leagueId, name: `${source.name.slice(0, 92)} (cópia)`, robotName: source.robotName, description: source.description, season: source.season, coverColor: source.coverColor })
      .returning({ id: quickbrickNotebooks.id });
    if (diagrams.length) {
      const now = Date.now();
      // Um milissegundo entre eles mantém a ordem da lista.
      await db.insert(quickbrickDiagrams).values(diagrams.map((d, i) => ({ notebookId: created.id, kind: d.kind, title: d.title, season: d.season, data: d.data, createdAt: new Date(now + i) })));
    }
    refresh();
    return { id: created.id };
  });
}

/** Os cadernos do espaço que aceitam este tipo de diagrama. */
export async function listCopyTargets(diagramId: string): Promise<ActionResult<{ id: string; name: string }[]>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const { diagram } = await requireDiagram(scope, diagramId);
    const rows = await db.select({ id: quickbrickNotebooks.id, name: quickbrickNotebooks.name, leagueId: quickbrickNotebooks.leagueId }).from(quickbrickNotebooks).where(notebookScope(scope)).orderBy(desc(quickbrickNotebooks.updatedAt)).limit(200);
    const profiles = await leaguesById(rows.map((r) => r.leagueId));
    return rows.filter((r) => r.id !== diagram.notebookId && diagramAllowed(diagram.kind, profiles.get(r.leagueId ?? "")?.profile)).map(({ id, name }) => ({ id, name }));
  });
}

/** Todos os diagramas do caderno com o conteúdo, para o dossiê impresso. */
export async function listDiagramContents(notebookId: string): Promise<(NotebookDiagramDTO & { data: unknown })[]> {
  const scope = await resolveToolScope("quickbrick");
  await requireNotebook(scope, notebookId);
  const rows = await db.select().from(quickbrickDiagrams).where(eq(quickbrickDiagrams.notebookId, notebookId)).orderBy(asc(quickbrickDiagrams.createdAt));
  return rows.map((d) => ({ id: d.id, kind: d.kind, title: d.title, season: d.season, summary: summarizeDiagram(d.kind, d.data), updatedAt: iso(d.updatedAt), data: d.data }));
}

/** Nome da equipe dona do caderno (`null` no espaço pessoal). */
export async function getNotebookTeamName(notebookId: string): Promise<string | null> {
  const scope = await resolveToolScope("quickbrick");
  const { teamId } = await requireNotebook(scope, notebookId);
  if (!teamId) return null;
  const [team] = await db.select({ name: teams.name }).from(teams).where(eq(teams.id, teamId)).limit(1);
  return team?.name ?? null;
}

async function requireDiagram(scope: StagebookScope, diagramId: string) {
  requireUuid(diagramId, "diagrama");
  const [row] = await db
    .select({
      diagram: quickbrickDiagrams,
      notebookName: quickbrickNotebooks.name,
      leagueId: quickbrickNotebooks.leagueId,
      studioKey: quickbrickNotebooks.studioKey,
    })
    .from(quickbrickDiagrams)
    .innerJoin(quickbrickNotebooks, eq(quickbrickNotebooks.id, quickbrickDiagrams.notebookId))
    .where(and(eq(quickbrickDiagrams.id, diagramId), notebookScope(scope)))
    .limit(1);
  if (!row) throw new ValidationError("Diagrama não encontrado.");
  return row;
}

export type DiagramDetail = {
  id: string;
  notebookId: string;
  notebookName: string;
  /** Perfil do Studio da liga do caderno (decide os recursos do editor). */
  profile: QuickbrickProfile | null;
  kind: DiagramKind;
  title: string;
  season: string | null;
  data: unknown;
  updatedAt: string;
  /** Os outros diagramas do caderno, para trocar sem voltar. */
  siblings: { id: string; kind: DiagramKind; title: string }[];
  /** O caderno tem o arquivo do Studio 2.0 (a lista de peças conta por ele). */
  hasStudio: boolean;
};

export async function getDiagram(diagramId: string): Promise<DiagramDetail | null> {
  const scope = await resolveToolScope("quickbrick");
  try {
    const { diagram, notebookName, leagueId, studioKey } = await requireDiagram(scope, diagramId);
    const [leagueMap, siblings] = await Promise.all([
      leaguesById([leagueId]),
      db.select({ id: quickbrickDiagrams.id, kind: quickbrickDiagrams.kind, title: quickbrickDiagrams.title }).from(quickbrickDiagrams).where(eq(quickbrickDiagrams.notebookId, diagram.notebookId)).orderBy(asc(quickbrickDiagrams.createdAt)),
    ]);
    const league = leagueMap.get(leagueId ?? "");
    return {
      id: diagram.id,
      notebookId: diagram.notebookId,
      notebookName,
      profile: league?.profile ?? null,
      kind: diagram.kind,
      title: diagram.title,
      season: diagram.season,
      data: diagram.data,
      updatedAt: iso(diagram.updatedAt),
      siblings,
      hasStudio: !!studioKey,
    };
  } catch {
    return null;
  }
}

const MAX_DIAGRAM_BYTES = 2 * 1024 * 1024;

const CONFLICT = "Alguém salvou este diagrama enquanto você editava.";

/**
 * `base` = a versão que a tela carregou ou salvou por último. Se o banco já andou,
 * nada é gravado: duas pessoas no mesmo diagrama apagavam o trabalho uma da outra.
 */
export async function saveDiagram(diagramId: string, data: unknown, base?: string): Promise<ActionResult<{ updatedAt: string } | { conflict: string }>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const { diagram } = await requireDiagram(scope, diagramId);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new ValidationError("Dados inválidos.");
    if (JSON.stringify(data).length > MAX_DIAGRAM_BYTES) {
      throw new ValidationError("O diagrama ficou grande demais para salvar (máx. 2 MB).");
    }
    if (base && base !== iso(diagram.updatedAt)) return { conflict: CONFLICT };
    const now = new Date();
    await db.update(quickbrickDiagrams).set({ data: cleanDiagram(diagram.kind, data), updatedAt: now }).where(eq(quickbrickDiagrams.id, diagramId));
    await touch(diagram.notebookId);
    return { updatedAt: now.toISOString() };
  });
}

export async function renameDiagram(diagramId: string, title: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const { diagram } = await requireDiagram(scope, diagramId);
    await db
      .update(quickbrickDiagrams)
      // Não mexe em `updatedAt`: ele marca a versão do conteúdo.
      .set({ title: requireText(title, "o título", { maxLength: 80 }) })
      .where(eq(quickbrickDiagrams.id, diagramId));
    await touch(diagram.notebookId);
    refresh(diagram.notebookId);
  });
}

export async function deleteDiagram(diagramId: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    const { diagram } = await requireDiagram(scope, diagramId);
    await db.delete(quickbrickDiagrams).where(eq(quickbrickDiagrams.id, diagramId));
    await touch(diagram.notebookId);
    refresh(diagram.notebookId);
  });
}

// ---------------------------------------------------------------------------
// OBR Resgate — arenas do caderno (fonte para Mapa de Falhas e Desafios)
// ---------------------------------------------------------------------------

/** Arenas montadas nos diagramas "Arena do Resgate" do caderno, mais recentes primeiro. */
export async function listNotebookArenas(notebookId: string): Promise<ActionResult<NotebookArena[]>> {
  return runAction(async () => {
    const scope = await resolveToolScope("quickbrick");
    await requireNotebook(scope, notebookId);
    const rows = await db
      .select({
        id: quickbrickDiagrams.id,
        title: quickbrickDiagrams.title,
        data: quickbrickDiagrams.data,
        updatedAt: quickbrickDiagrams.updatedAt,
      })
      .from(quickbrickDiagrams)
      .where(and(eq(quickbrickDiagrams.notebookId, notebookId), eq(quickbrickDiagrams.kind, "arena-resgate")))
      .orderBy(desc(quickbrickDiagrams.updatedAt));
    return rows.flatMap((r) => {
      const arena = readArena((r.data as { arena?: unknown } | null)?.arena);
      return arena ? [{ id: r.id, title: r.title, arena, updatedAt: iso(r.updatedAt) }] : [];
    });
  });
}
