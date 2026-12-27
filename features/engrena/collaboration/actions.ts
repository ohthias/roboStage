"use server";

import { limitAction } from "@/lib/security/limits";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { notifications } from "@/db/schema";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireAuthenticatedUser, resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, requireUuid, requireUuidList } from "@/features/stagebook/lib/validation";
import { isResourceKind, type ResourceKind } from "../shared/resources";
import {
  addComment,
  deleteComment,
  listComments,
  listReviews,
  requestReview,
  respondReview,
  setMutedTypes,
  audience,
  type CommentDTO,
  type ReviewDTO,
} from "./lib/collaboration.server";

function kindOf(value: unknown): ResourceKind {
  if (!isResourceKind(value)) throw new ValidationError("Tipo de recurso inválido.");
  return value;
}

export type CollaborationData = {
  comments: CommentDTO[];
  reviews: ReviewDTO[];
  people: Array<{ id: string; name: string | null; avatarUrl: string | null }>;
  me: string;
  team: boolean;
};

/** Comentários, revisões e pessoas do espaço de um recurso. */
export async function getCollaboration(kind: string, id: string): Promise<ActionResult<CollaborationData>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const k = kindOf(kind);
    const rid = requireUuid(id);
    const [comments, reviews, people] = await Promise.all([listComments(scope, k, rid), listReviews(scope, k, rid), audience(scope, k)]);
    return { comments, reviews, people, me: scope.userId, team: scope.type === "team" };
  });
}

export async function postComment(kind: string, id: string, body: string, mentions: string[]): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await limitAction("comment", scope.userId);
    await addComment(scope, kindOf(kind), requireUuid(id), { body, mentions });
  });
}

export async function removeComment(commentId: string): Promise<ActionResult> {
  return runAction(async () => deleteComment(await resolveStagebookScope(), requireUuid(commentId, "comentário")));
}

export async function askReview(kind: string, id: string, reviewerId: string, message: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await limitAction("review", scope.userId);
    await requestReview(scope, kindOf(kind), requireUuid(id), { reviewerId, message });
    revalidatePath("/dashboard/engrena/notificacoes");
  });
}

export async function answerReview(reviewId: string, status: "aprovado" | "alteracoes" | "cancelado", response: string): Promise<ActionResult> {
  return runAction(async () => {
    await respondReview(await resolveStagebookScope(), requireUuid(reviewId, "pedido"), { status, response });
    revalidatePath("/dashboard/engrena", "layout");
  });
}

export async function saveNotificationPrefs(muted: string[]): Promise<ActionResult<string[]>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const result = await setMutedTypes(userId, muted);
    revalidatePath("/dashboard/engrena/notificacoes");
    return result;
  });
}

/** Marca notificações como lidas (as próprias) ou como não lidas. */
export async function setNotificationsRead(ids: string[], read: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const clean = requireUuidList(ids, "notificação", 300);
    if (!clean.length) return;
    await db
      .update(notifications)
      .set({ readAt: read ? new Date() : null })
      .where(and(eq(notifications.userId, userId), inArray(notifications.id, clean)));
    revalidatePath("/dashboard", "layout");
  });
}

export async function clearReadNotifications(): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    await db.delete(notifications).where(and(eq(notifications.userId, userId), isNotNull(notifications.readAt)));
    revalidatePath("/dashboard", "layout");
  });
}
