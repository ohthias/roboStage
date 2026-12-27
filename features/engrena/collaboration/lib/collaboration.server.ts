import "server-only";

import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { engrenaComments, engrenaReviewRequests, notifications, teamMembers, userPreferences, users } from "@/db/schema";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { STAFF_ROLES, canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { notifyUsers } from "@/features/stagebook/lib/notify-internal";
import { recordTeamActivity } from "@/features/stagebook/lib/team-activity";
import { ValidationError, optionalText, requireOneOf, requireText } from "@/features/stagebook/lib/validation";
import { refKey, type ResourceKind } from "../../shared/resources";
import { resolveRef, resolveRefs } from "../../shared/lib/resources.server";
import { isMutableType } from "./notification-types";

/**
 * Colaboração do Engrena em qualquer recurso: comentários com menções e
 * pedidos de revisão. Mesmo espaço do recurso; só membros podem ser citados
 * ou revisores. Notificações respeitam as preferências de cada pessoa.
 */

export const REVIEW_STATUSES = ["pendente", "aprovado", "alteracoes", "cancelado"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** Pessoas do espaço (para menções e revisores). */
export async function spacePeople(scope: StagebookScope) {
  if (scope.type === "personal") {
    return db.select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl }).from(users).where(eq(users.id, scope.userId));
  }
  return db
    .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, scope.teamId));
}

const EXAM_KINDS: ReadonlySet<string> = new Set(["exam", "mock", "question"]);
/** Quem pode ser citado, avisado ou chamado para revisar este recurso. */
export async function audience(scope: StagebookScope, kind: string) {
  const people = await spacePeople(scope);
  if (scope.type !== "team" || !EXAM_KINDS.has(kind)) return people;
  const staff = await db.select({ id: teamMembers.userId }).from(teamMembers).where(and(eq(teamMembers.teamId, scope.teamId), inArray(teamMembers.role, [...STAFF_ROLES])));
  const ids = new Set(staff.map((s) => s.id));
  return people.filter((p) => ids.has(p.id));
}

async function requireResource(scope: StagebookScope, kind: ResourceKind, id: string) {
  const ref = await resolveRef(scope, kind, id);
  if (!ref) throw new StagebookAuthError("Recurso não encontrado neste espaço.");
  // Comentário de revisão pode citar a resposta: em prova, só quem monta lê e escreve.
  if (EXAM_KINDS.has(kind) && scope.type === "team") requireCapability(scope, "exam.manage");
  return ref;
}

export type CommentDTO = {
  id: string;
  body: string;
  mentions: string[];
  createdAt: string;
  editedAt: string | null;
  author: { id: string; name: string | null; avatarUrl: string | null };
  canDelete: boolean;
};

export async function listComments(scope: StagebookScope, kind: ResourceKind, id: string): Promise<CommentDTO[]> {
  await requireResource(scope, kind, id);
  const rows = await db
    .select({
      id: engrenaComments.id,
      body: engrenaComments.body,
      mentions: engrenaComments.mentions,
      createdAt: engrenaComments.createdAt,
      editedAt: engrenaComments.editedAt,
      createdBy: engrenaComments.createdBy,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(engrenaComments)
    .leftJoin(users, eq(users.id, engrenaComments.createdBy))
    .where(
      and(
        scopeWhere(scope, { userId: engrenaComments.userId, teamId: engrenaComments.teamId }),
        eq(engrenaComments.resourceKind, kind),
        eq(engrenaComments.resourceId, id),
      ),
    )
    .orderBy(asc(engrenaComments.createdAt))
    .limit(300);
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    mentions: r.mentions,
    createdAt: r.createdAt.toISOString(),
    editedAt: r.editedAt?.toISOString() ?? null,
    author: { id: r.createdBy, name: r.name, avatarUrl: r.avatarUrl },
    canDelete: r.createdBy === scope.userId || (scope.type === "team" && canDeleteResource(scope.role, r.createdBy, scope.userId)),
  }));
}

export async function addComment(scope: StagebookScope, kind: ResourceKind, id: string, input: { body: unknown; mentions?: unknown }) {
  requireCapability(scope, "tool.create");
  const ref = await requireResource(scope, kind, id);
  const body = requireText(input.body, "o comentário", { maxLength: 4000 }).slice(0, 4000);
  const people = new Set((await audience(scope, kind)).map((p) => p.id));
  const mentions = Array.isArray(input.mentions)
    ? [...new Set(input.mentions.filter((m): m is string => typeof m === "string" && people.has(m) && m !== scope.userId))]
    : [];
  const [row] = await db
    .insert(engrenaComments)
    .values({ ...scopeOwnership(scope), resourceKind: kind, resourceId: id, body, mentions, createdBy: scope.userId })
    .returning();

  const [me] = await db.select({ name: users.name }).from(users).where(eq(users.id, scope.userId));
  const who = me?.name ?? "Alguém";
  const excerpt = body.length > 140 ? `${body.slice(0, 139)}…` : body;
  if (mentions.length) {
    await notifyUsers(mentions, {
      type: "mention",
      title: `${who} citou você em ${ref.title}`,
      message: excerpt,
      data: { href: ref.href, kind, id },
    });
  }
  // Quem já comentou o recurso também fica sabendo (menos quem foi citado e o autor).
  const previous = await db
    .selectDistinct({ by: engrenaComments.createdBy })
    .from(engrenaComments)
    .where(and(eq(engrenaComments.resourceKind, kind), eq(engrenaComments.resourceId, id)));
  const others = previous.map((p) => p.by).filter((u) => u !== scope.userId && !mentions.includes(u) && people.has(u));
  if (others.length) {
    await notifyUsers(others, { type: "comment", title: `${who} comentou em ${ref.title}`, message: excerpt, data: { href: ref.href, kind, id } });
  }
  return row;
}

export async function deleteComment(scope: StagebookScope, commentId: string) {
  const [row] = await db
    .select()
    .from(engrenaComments)
    .where(and(eq(engrenaComments.id, commentId), scopeWhere(scope, { userId: engrenaComments.userId, teamId: engrenaComments.teamId })))
    .limit(1);
  if (!row) throw new StagebookAuthError("Comentário não encontrado.");
  if (row.createdBy !== scope.userId && !(scope.type === "team" && canDeleteResource(scope.role, row.createdBy, scope.userId))) {
    throw new StagebookAuthError("Só quem escreveu, técnicos e mentores podem apagar este comentário.");
  }
  await db.delete(engrenaComments).where(eq(engrenaComments.id, commentId));
}

/* ------------------------------------------------------------------ */
/*  Revisões                                                           */
/* ------------------------------------------------------------------ */

const reviewWhere = (scope: StagebookScope) => scopeWhere(scope, { userId: engrenaReviewRequests.userId, teamId: engrenaReviewRequests.teamId });

export type ReviewDTO = {
  id: string;
  resourceKind: string;
  resourceId: string;
  status: ReviewStatus;
  message: string | null;
  response: string | null;
  createdAt: string;
  respondedAt: string | null;
  requestedBy: { id: string; name: string | null };
  reviewer: { id: string; name: string | null };
  resource?: { title: string; href: string; kind: ResourceKind } | null;
};

async function toReviewDTOs(scope: StagebookScope, rows: (typeof engrenaReviewRequests.$inferSelect)[], withResource = false): Promise<ReviewDTO[]> {
  const ids = [...new Set(rows.flatMap((r) => [r.requestedBy, r.reviewerId]))];
  const names = new Map(ids.length ? (await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids))).map((u) => [u.id, u.name]) : []);
  const refs = withResource ? await resolveRefs(scope, rows.map((r) => ({ kind: r.resourceKind, id: r.resourceId }))) : null;
  return rows.map((r) => {
    const ref = refs?.get(refKey(r.resourceKind, r.resourceId));
    return {
      id: r.id,
      resourceKind: r.resourceKind,
      resourceId: r.resourceId,
      status: (REVIEW_STATUSES as readonly string[]).includes(r.status) ? (r.status as ReviewStatus) : "pendente",
      message: r.message,
      response: r.response,
      createdAt: r.createdAt.toISOString(),
      respondedAt: r.respondedAt?.toISOString() ?? null,
      requestedBy: { id: r.requestedBy, name: names.get(r.requestedBy) ?? null },
      reviewer: { id: r.reviewerId, name: names.get(r.reviewerId) ?? null },
      resource: ref ? { title: ref.title, href: ref.href, kind: ref.kind } : withResource ? null : undefined,
    };
  });
}

export async function listReviews(scope: StagebookScope, kind: ResourceKind, id: string) {
  await requireResource(scope, kind, id);
  const rows = await db
    .select()
    .from(engrenaReviewRequests)
    .where(and(reviewWhere(scope), eq(engrenaReviewRequests.resourceKind, kind), eq(engrenaReviewRequests.resourceId, id)))
    .orderBy(desc(engrenaReviewRequests.createdAt))
    .limit(50);
  return toReviewDTOs(scope, rows);
}

/** Revisões em que a pessoa está envolvida (para a Central e a Bancada). */
export async function myReviews(scope: StagebookScope, { pendingOnly = false } = {}) {
  const rows = await db
    .select()
    .from(engrenaReviewRequests)
    .where(
      and(
        reviewWhere(scope),
        eq(engrenaReviewRequests.reviewerId, scope.userId),
        pendingOnly ? eq(engrenaReviewRequests.status, "pendente") : undefined,
      ),
    )
    .orderBy(desc(engrenaReviewRequests.createdAt))
    .limit(50);
  const sent = await db
    .select()
    .from(engrenaReviewRequests)
    .where(and(reviewWhere(scope), eq(engrenaReviewRequests.requestedBy, scope.userId)))
    .orderBy(desc(engrenaReviewRequests.createdAt))
    .limit(50);
  return { received: (await toReviewDTOs(scope, rows, true)).filter((r) => r.resource), sent: (await toReviewDTOs(scope, sent, true)).filter((r) => r.resource) };
}

export async function requestReview(scope: StagebookScope, kind: ResourceKind, id: string, input: { reviewerId: unknown; message?: unknown }) {
  requireCapability(scope, "tool.create");
  if (scope.type !== "team") throw new ValidationError("Pedidos de revisão existem no espaço de uma equipe.");
  const ref = await requireResource(scope, kind, id);
  const reviewerId = typeof input.reviewerId === "string" ? input.reviewerId : "";
  if (reviewerId === scope.userId) throw new ValidationError("Peça a revisão para outra pessoa da equipe.");
  const people = await audience(scope, kind);
  const reviewer = people.find((p) => p.id === reviewerId);
  if (!reviewer) throw new ValidationError(EXAM_KINDS.has(kind) ? "Só técnicos e mentores revisam provas, porque a revisão mostra o gabarito." : "O revisor precisa ser membro da equipe.");
  const [pending] = await db
    .select({ id: engrenaReviewRequests.id })
    .from(engrenaReviewRequests)
    .where(
      and(
        reviewWhere(scope),
        eq(engrenaReviewRequests.resourceKind, kind),
        eq(engrenaReviewRequests.resourceId, id),
        eq(engrenaReviewRequests.reviewerId, reviewerId),
        eq(engrenaReviewRequests.status, "pendente"),
      ),
    )
    .limit(1);
  if (pending) throw new ValidationError(`${reviewer.name ?? "Essa pessoa"} já tem um pedido pendente para este recurso.`);
  const [row] = await db
    .insert(engrenaReviewRequests)
    .values({ ...scopeOwnership(scope), resourceKind: kind, resourceId: id, requestedBy: scope.userId, reviewerId, message: optionalText(input.message, 1000) })
    .returning();
  const me = people.find((p) => p.id === scope.userId);
  await notifyUsers([reviewerId], {
    type: "review.requested",
    title: `${me?.name ?? "Alguém"} pediu sua revisão em ${ref.title}`,
    message: row.message,
    data: { href: ref.href, kind, id, reviewId: row.id },
  });
  if (!EXAM_KINDS.has(kind)) await recordTeamActivity({
    teamId: scope.teamId,
    actorId: scope.userId,
    verb: "review.requested",
    entityType: "review",
    entityId: row.id,
    data: { title: ref.title, reviewer: reviewer.name },
    aggregate: false,
  });
  return row;
}

export async function respondReview(scope: StagebookScope, reviewId: string, input: { status: unknown; response?: unknown }) {
  const status = requireOneOf(input.status, ["aprovado", "alteracoes", "cancelado"] as const, "Resposta");
  const [row] = await db.select().from(engrenaReviewRequests).where(and(eq(engrenaReviewRequests.id, reviewId), reviewWhere(scope))).limit(1);
  if (!row) throw new StagebookAuthError("Pedido de revisão não encontrado.");
  if (row.status !== "pendente") throw new ValidationError("Este pedido já foi respondido.");
  if (status === "cancelado" ? row.requestedBy !== scope.userId : row.reviewerId !== scope.userId) {
    throw new StagebookAuthError(status === "cancelado" ? "Só quem pediu pode cancelar." : "Só o revisor pode responder.");
  }
  await db
    .update(engrenaReviewRequests)
    .set({ status, response: optionalText(input.response, 2000), respondedAt: new Date() })
    .where(eq(engrenaReviewRequests.id, reviewId));
  if (status !== "cancelado") {
    const ref = await resolveRef(scope, row.resourceKind as ResourceKind, row.resourceId);
    const [me] = await db.select({ name: users.name }).from(users).where(eq(users.id, scope.userId));
    await notifyUsers([row.requestedBy], {
      type: "review.responded",
      title: `${me?.name ?? "O revisor"} ${status === "aprovado" ? "aprovou" : "pediu alterações em"} ${ref?.title ?? "um recurso"}`,
      message: optionalText(input.response, 280),
      data: { href: ref?.href ?? "/dashboard/engrena/notificacoes", reviewId },
    });
  }
}

/* ------------------------------------------------------------------ */
/*  Central de notificações                                            */
/* ------------------------------------------------------------------ */

export async function listNotifications(userId: string, { unreadOnly = false, type, limit = 100 }: { unreadOnly?: boolean; type?: string; limit?: number } = {}) {
  return db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), unreadOnly ? isNull(notifications.readAt) : undefined, type ? eq(notifications.type, type) : undefined))
    .orderBy(desc(notifications.createdAt))
    .limit(Math.min(limit, 300));
}

export async function getMutedTypes(userId: string): Promise<string[]> {
  const [row] = await db.select({ prefs: userPreferences.notificationPrefs }).from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  return row?.prefs?.muted ?? [];
}

export async function setMutedTypes(userId: string, muted: unknown) {
  if (!Array.isArray(muted)) throw new ValidationError("Preferências inválidas.");
  const clean = [...new Set(muted.filter(isMutableType))];
  await db
    .insert(userPreferences)
    .values({ userId, notificationPrefs: { muted: clean } })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { notificationPrefs: { muted: clean }, updatedAt: new Date() } });
  return clean;
}
