import "server-only";
import { describeError } from "@/lib/security/log";

import { and, asc, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { eetReflections, eetStories, eetStoryEvents, eetStoryRequests, users, type EetStoryRow } from "@/db/schema";
import { excerpt } from "./story-markup";
import { countWords, publicAuthor, readingMinutes, roleLabel, STORY_SLUG_RE, type StoryInput, type StoryStatus } from "./story-rules";
import { isStoryTheme } from "./content";
import { isModerator, requireModerator, requireUser } from "./access";
import type {
  AuthorStoryDTO,
  ModerationListItem,
  ModerationStoryDTO,
  PublicStory,
  PublicStoryCard,
  ReflectionDTO,
  StoryEditDTO,
  StoryRequestDTO,
} from "../types";

/** URL da capa pela rota que confere permissão (o bucket do R2 é privado). */
export const coverUrl = (row: { id: string; coverKey: string | null; updatedAt: Date }) =>
  row.coverKey ? `/api/faz-parte/cover/${row.id}?v=${row.updatedAt.getTime().toString(36)}` : null;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/** Só o que está publicado E sem pedido de remoção aparece no site. */
const isPublic = and(eq(eetStories.status, "published"), isNull(eetStories.removalRequestedAt));

const PUBLIC_COLUMNS = {
  id: eetStories.id,
  slug: eetStories.slug,
  title: eetStories.title,
  body: eetStories.body,
  displayName: eetStories.displayName,
  anonymous: eetStories.anonymous,
  role: eetStories.role,
  roleOther: eetStories.roleOther,
  theme: eetStories.theme,
  team: eetStories.team,
  modality: eetStories.modality,
  season: eetStories.season,
  coverKey: eetStories.coverKey,
  coverAlt: eetStories.coverAlt,
  publishedAt: eetStories.publishedAt,
  updatedAt: eetStories.updatedAt,
};

type PublicRow = { [K in keyof typeof PUBLIC_COLUMNS]: EetStoryRow[K] };

function toCard(row: PublicRow): PublicStoryCard {
  return {
    slug: row.slug ?? "",
    title: row.title,
    excerpt: excerpt(row.body),
    author: publicAuthor(row),
    role: roleLabel(row.role, row.roleOther),
    theme: row.theme,
    team: row.anonymous ? null : row.team,
    modality: row.modality,
    season: row.season,
    publishedAt: iso(row.publishedAt) ?? iso(row.updatedAt)!,
    readingMinutes: readingMinutes(row.body),
    coverUrl: coverUrl(row),
    coverAlt: row.coverAlt,
  };
}

/* ================================================================ público */

export async function listPublishedStories(opts: { theme?: string | null; page?: number; pageSize?: number } = {}) {
  const pageSize = Math.min(Math.max(opts.pageSize ?? 12, 1), 48);
  const page = Math.max(1, Math.floor(opts.page ?? 1));
  const where = opts.theme && isStoryTheme(opts.theme) ? and(isPublic, eq(eetStories.theme, opts.theme)) : isPublic;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select(PUBLIC_COLUMNS)
      .from(eetStories)
      .where(where)
      .orderBy(desc(eetStories.publishedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(eetStories).where(where),
  ]);
  return { items: rows.map(toCard), total, page, pageSize };
}

/** Para a home da iniciativa: nunca quebra a página se o banco falhar. */
export async function listRecentStories(limit = 3): Promise<PublicStoryCard[]> {
  try {
    return (await listPublishedStories({ pageSize: limit })).items;
  } catch (error) {
    console.error("[eet] relatos recentes indisponíveis:", describeError(error));
    return [];
  }
}

/** Relatos de alguns temas (páginas de leitura). Nunca quebra a página. */
export async function listStoriesByThemes(themes: readonly string[], limit = 3): Promise<PublicStoryCard[]> {
  const valid = themes.filter(isStoryTheme);
  if (!valid.length) return [];
  try {
    const rows = await db
      .select(PUBLIC_COLUMNS)
      .from(eetStories)
      .where(and(isPublic, inArray(eetStories.theme, valid)))
      .orderBy(desc(eetStories.publishedAt))
      .limit(limit);
    return rows.map(toCard);
  } catch (error) {
    console.error("[eet] relatos por tema indisponíveis:", describeError(error));
    return [];
  }
}

export async function countPublishedByTheme(): Promise<Record<string, number>> {
  const rows = await db
    .select({ theme: eetStories.theme, n: count() })
    .from(eetStories)
    .where(isPublic)
    .groupBy(eetStories.theme);
  return Object.fromEntries(rows.map((r) => [r.theme, r.n]));
}

export async function getPublishedStory(slug: string): Promise<{ story: PublicStory; related: PublicStoryCard[] } | null> {
  if (!STORY_SLUG_RE.test(slug)) return null;
  const [row] = await db.select(PUBLIC_COLUMNS).from(eetStories).where(and(isPublic, eq(eetStories.slug, slug))).limit(1);
  if (!row) return null;
  const related = await db
    .select(PUBLIC_COLUMNS)
    .from(eetStories)
    .where(and(isPublic, eq(eetStories.theme, row.theme), ne(eetStories.id, row.id)))
    .orderBy(desc(eetStories.publishedAt))
    .limit(3);
  return { story: { ...toCard(row), body: row.body }, related: related.map(toCard) };
}

export async function listPublishedSlugs() {
  return db
    .select({ slug: eetStories.slug, updatedAt: eetStories.updatedAt })
    .from(eetStories)
    .where(isPublic)
    .orderBy(desc(eetStories.publishedAt))
    .limit(5000);
}

/* ============================================================ pessoa autora */

function rowToInput(row: EetStoryRow): StoryInput {
  return {
    title: row.title,
    body: row.body,
    displayName: row.displayName ?? "",
    anonymous: row.anonymous,
    role: (row.role as StoryInput["role"]) ?? "competidor",
    roleOther: row.roleOther ?? "",
    team: row.team ?? "",
    modality: row.modality ?? "",
    season: row.season ?? "",
    theme: isStoryTheme(row.theme) ? row.theme : "",
    coverAlt: row.coverAlt ?? "",
    isMinor: row.isMinor,
    guardianName: row.guardianName ?? "",
    // Só vive em `eet_guardian_requests`; é pedido de novo a cada envio.
    guardianEmail: "",
    // O consentimento é dado de novo a cada envio.
    consent: false,
    thirdPartyAck: row.thirdPartyAck,
  };
}

const requestDTO = (r: typeof eetStoryRequests.$inferSelect): StoryRequestDTO => ({
  id: r.id,
  kind: r.kind === "removal" ? "removal" : "correction",
  message: r.message,
  status: r.status === "done" || r.status === "declined" ? r.status : "open",
  response: r.response,
  createdAt: r.createdAt.toISOString(),
  resolvedAt: iso(r.resolvedAt),
});

export async function listMyStories(): Promise<AuthorStoryDTO[]> {
  const userId = await requireUser();
  const rows = await db.select().from(eetStories).where(eq(eetStories.authorId, userId)).orderBy(desc(eetStories.updatedAt));
  const ids = rows.map((r) => r.id);
  const requests = ids.length
    ? await db.select().from(eetStoryRequests).where(inArray(eetStoryRequests.storyId, ids)).orderBy(desc(eetStoryRequests.createdAt))
    : [];
  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    slug: r.slug,
    title: r.title || "Sem título",
    theme: r.theme,
    wordCount: countWords(r.body),
    rejectionReason: r.status === "rejected" ? r.rejectionReason : null,
    editedByModeration: r.editedByModeration,
    removalRequested: Boolean(r.removalRequestedAt),
    waitingGuardian: r.isMinor && !r.guardianConsentAt && (r.status === "pending" || r.status === "in_review"),
    submittedAt: iso(r.submittedAt),
    publishedAt: iso(r.publishedAt),
    updatedAt: r.updatedAt.toISOString(),
    requests: requests.filter((q) => q.storyId === r.id).map(requestDTO),
  }));
}

/** Relato da própria pessoa, para reabrir no formulário. */
export async function getMyStoryForEdit(id: string): Promise<StoryEditDTO | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const userId = await requireUser();
  const [row] = await db
    .select()
    .from(eetStories)
    .where(and(eq(eetStories.id, id), eq(eetStories.authorId, userId)))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    input: rowToInput(row),
    coverUrl: coverUrl(row),
    rejectionReason: row.status === "rejected" ? row.rejectionReason : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/* ============================================================== moderação */

/** Fila da moderação. Rascunhos nunca aparecem (são privados de quem escreve). */
export async function listModerationQueue(filter: StoryStatus | "requests" | "all" = "all"): Promise<{ items: ModerationListItem[]; counts: Record<string, number> }> {
  await requireModerator();
  const notDraft = ne(eetStories.status, "draft");

  const openReq = db
    .select({ storyId: eetStoryRequests.storyId, n: count().as("n") })
    .from(eetStoryRequests)
    .where(eq(eetStoryRequests.status, "open"))
    .groupBy(eetStoryRequests.storyId)
    .as("open_req");

  let where = notDraft;
  if (filter === "requests") where = and(notDraft, sql`${openReq.n} > 0`)!;
  else if (filter !== "all") where = and(notDraft, eq(eetStories.status, filter))!;

  const rows = await db
    .select({
      id: eetStories.id,
      status: eetStories.status,
      title: eetStories.title,
      theme: eetStories.theme,
      displayName: eetStories.displayName,
      anonymous: eetStories.anonymous,
      isMinor: eetStories.isMinor,
      coverKey: eetStories.coverKey,
      removalRequestedAt: eetStories.removalRequestedAt,
      submittedAt: eetStories.submittedAt,
      updatedAt: eetStories.updatedAt,
      openRequests: openReq.n,
    })
    .from(eetStories)
    .leftJoin(openReq, eq(openReq.storyId, eetStories.id))
    .where(where)
    // Mais antigos primeiro: quem enviou antes é lido antes.
    .orderBy(asc(sql`coalesce(${eetStories.submittedAt}, ${eetStories.updatedAt})`))
    .limit(200);

  const countRows = await db
    .select({ status: eetStories.status, n: count() })
    .from(eetStories)
    .where(notDraft)
    .groupBy(eetStories.status);
  const [{ n: requestCount }] = await db
    .select({ n: count() })
    .from(eetStoryRequests)
    .where(eq(eetStoryRequests.status, "open"));

  return {
    items: rows.map((r) => ({
      id: r.id,
      status: r.status,
      title: r.title || "Sem título",
      theme: r.theme,
      author: publicAuthor(r),
      isMinor: r.isMinor,
      hasCover: Boolean(r.coverKey),
      removalRequested: Boolean(r.removalRequestedAt),
      openRequests: Number(r.openRequests ?? 0),
      submittedAt: iso(r.submittedAt),
      updatedAt: r.updatedAt.toISOString(),
    })),
    counts: { ...Object.fromEntries(countRows.map((c) => [c.status, c.n])), requests: requestCount },
  };
}

export async function getModerationStory(id: string): Promise<ModerationStoryDTO | null> {
  const moderatorId = await requireModerator();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db
    .select({ story: eetStories, accountName: users.name })
    .from(eetStories)
    .leftJoin(users, eq(users.id, eetStories.authorId))
    .where(and(eq(eetStories.id, id), ne(eetStories.status, "draft")))
    .limit(1);
  if (!row) return null;
  const s = row.story;

  const [events, requests] = await Promise.all([
    db
      .select({ e: eetStoryEvents, actor: users.name })
      .from(eetStoryEvents)
      .leftJoin(users, eq(users.id, eetStoryEvents.actorId))
      .where(eq(eetStoryEvents.storyId, id))
      .orderBy(desc(eetStoryEvents.createdAt))
      .limit(100),
    db.select().from(eetStoryRequests).where(eq(eetStoryRequests.storyId, id)).orderBy(desc(eetStoryRequests.createdAt)),
  ]);

  return {
    id: s.id,
    status: s.status,
    slug: s.slug,
    input: { ...rowToInput(s), consent: Boolean(s.consentAt) },
    accountName: row.accountName || "Conta sem nome",
    isOwn: s.authorId === moderatorId,
    coverUrl: coverUrl(s),
    consentAt: iso(s.consentAt),
    guardianConsentAt: iso(s.guardianConsentAt),
    rejectionReason: s.rejectionReason,
    moderatorNote: s.moderatorNote,
    editedByModeration: s.editedByModeration,
    removalRequestedAt: iso(s.removalRequestedAt),
    submittedAt: iso(s.submittedAt),
    publishedAt: iso(s.publishedAt),
    updatedAt: s.updatedAt.toISOString(),
    events: events.map(({ e, actor }) => ({
      id: e.id,
      action: e.action,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      note: e.note,
      actor: e.actorId === s.authorId ? "Pessoa autora" : actor,
      createdAt: e.createdAt.toISOString(),
    })),
    requests: requests.map(requestDTO),
  };
}

/** Badge da navegação: quantos relatos esperam a moderação. */
export async function moderationBadgeCount(userId: string | null): Promise<number | null> {
  if (!userId || !(await isModerator(userId))) return null;
  try {
    const [{ n }] = await db
      .select({ n: count() })
      .from(eetStories)
      .where(inArray(eetStories.status, ["pending", "in_review", "approved"]));
    return n;
  } catch {
    return 0;
  }
}

/* ============================================================== reflexões */

/** Só as reflexões da própria sessão. Não existe consulta "de outra pessoa". */
export async function listMyReflections(limit = 100): Promise<ReflectionDTO[]> {
  const userId = await requireUser();
  const rows = await db
    .select()
    .from(eetReflections)
    .where(eq(eetReflections.userId, userId))
    .orderBy(desc(eetReflections.updatedAt))
    .limit(limit);
  return rows.map(reflectionDTO);
}

export const reflectionDTO = (r: typeof eetReflections.$inferSelect): ReflectionDTO => ({
  id: r.id,
  promptKey: r.promptKey,
  feelings: r.feelings ?? [],
  body: r.body,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});
