"use server";

import { revalidatePath } from "next/cache";
import { describeError } from "@/lib/security/log";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { eetStories, eetStoryEvents, eetStoryRequests } from "@/db/schema";
import { runAction, type ActionResult } from "@/lib/action-result";
import { deleteObject, isR2Configured } from "@/lib/r2";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { notifyUsers } from "@/features/stagebook/lib/notify-internal";
import { requireModerator } from "../lib/access";
import { EET_BASE, eetHref, isStoryTheme } from "../lib/content";
import {
  MODERATION_TRANSITIONS,
  STORY_LIMITS,
  canTransition,
  normalizeStoryInput,
  storySlug,
  type ModerationAction,
} from "../lib/story-rules";

/**
 * Moderação dos relatos (equipe RoboStage). Toda ação exige
 * `requireModerator()`. Rascunhos não são acessíveis aqui, e as reflexões
 * privadas da Pausa para sentir não têm nenhuma ação de moderação.
 */

const MOD_PATH = "/dashboard/moderacao";
const UUID_RE = /^[0-9a-f-]{36}$/i;

async function loadForModeration(id: unknown) {
  if (typeof id !== "string" || !UUID_RE.test(id)) throw new ValidationError("Relato não encontrado.");
  const [row] = await db.select().from(eetStories).where(eq(eetStories.id, id)).limit(1);
  if (!row || row.status === "draft") throw new ValidationError("Relato não encontrado.");
  return row;
}

function refresh(id: string, slug?: string | null) {
  revalidatePath(MOD_PATH);
  revalidatePath(`${MOD_PATH}/${id}`);
  revalidatePath(EET_BASE);
  revalidatePath(eetHref.stories);
  revalidatePath(eetHref.myStories);
  if (slug) revalidatePath(eetHref.story(slug));
}

const notifyAuthor = (authorId: string, title: string, message: string) =>
  notifyUsers([authorId], { type: "eet_story", title, message, data: { href: eetHref.myStories } }).catch((error) =>
    console.error("[eet] aviso à pessoa autora falhou:", describeError(error)),
  );

export async function moderateStory(
  id: string,
  action: ModerationAction,
  opts: { reason?: string; note?: string } = {},
): Promise<ActionResult<{ status: string; slug: string | null }>> {
  return runAction(async () => {
    const moderatorId = await requireModerator();
    const story = await loadForModeration(id);
    const transition = MODERATION_TRANSITIONS[action];
    if (!transition) throw new ValidationError("Ação inválida.");
    if (!canTransition(action, story.status)) {
      throw new ValidationError(`Não dá para "${transition.label.toLowerCase()}" um relato com este status.`);
    }
    if (story.authorId === moderatorId && action !== "unpublish") {
      throw new ValidationError("Você não pode moderar o próprio relato. Peça para outra pessoa da equipe.");
    }
    if (story.removalRequestedAt && (action === "approve" || action === "publish" || action === "back_to_review")) {
      throw new ValidationError("A pessoa autora pediu remoção. O relato não pode voltar a ser publicado.");
    }
    if (action === "approve" || action === "publish") {
      if (!story.consentAt) throw new ValidationError("Falta o consentimento de publicação.");
      if (story.isMinor && (!story.guardianConsentAt || !story.guardianName)) {
        throw new ValidationError("O responsável ainda não autorizou este relato. A aprovação fica liberada quando ele responder ao e-mail.");
      }
      if (!isStoryTheme(story.theme)) throw new ValidationError("Escolha um tema válido antes de aprovar.");
    }

    const reason = typeof opts.reason === "string" ? opts.reason.trim().slice(0, STORY_LIMITS.rejectionReason) : "";
    if (action === "reject" && reason.length < 10) {
      throw new ValidationError("Explique o motivo para a pessoa autora (pelo menos 10 caracteres).");
    }

    const now = new Date();
    const slug = action === "publish" ? story.slug ?? storySlug(story.title, story.id) : story.slug;
    const [updated] = await db
      .update(eetStories)
      .set({
        status: transition.to,
        reviewerId: moderatorId,
        reviewedAt: now,
        updatedAt: now,
        ...(action === "publish" ? { slug, publishedAt: story.publishedAt ?? now } : {}),
        ...(action === "reject" ? { rejectionReason: reason } : {}),
        ...(action === "back_to_review" ? { rejectionReason: null } : {}),
      })
      // Trava otimista: só muda se ninguém mudou o status no meio do caminho.
      .where(and(eq(eetStories.id, story.id), eq(eetStories.status, story.status)))
      .returning({ status: eetStories.status, slug: eetStories.slug });
    if (!updated) throw new ValidationError("O relato mudou enquanto você analisava. Recarregue a página.");

    await db.insert(eetStoryEvents).values({
      storyId: story.id,
      actorId: moderatorId,
      action,
      fromStatus: story.status,
      toStatus: transition.to,
      note: action === "reject" ? reason : opts.note?.trim().slice(0, 500) || null,
    });

    if (action === "publish") {
      await notifyAuthor(story.authorId, "Seu relato foi publicado", `"${story.title}" já está no Faz Parte.`);
    } else if (action === "reject") {
      await notifyAuthor(story.authorId, "Seu relato não foi publicado", "Veja o motivo em Meus relatos. Você pode ajustar e enviar de novo.");
    } else if (action === "approve") {
      await notifyAuthor(story.authorId, "Seu relato foi aprovado", `"${story.title}" será publicado em breve.`);
    }

    refresh(story.id, updated.slug);
    return { status: updated.status, slug: updated.slug };
  });
}

/**
 * Edição pela moderação (ajustes de texto, retirar dados de terceiros).
 * Só anonimiza: a moderação nunca troca um relato anônimo por um nome.
 */
export async function editStoryAsModerator(id: string, raw: unknown, note?: string): Promise<ActionResult> {
  return runAction(async () => {
    const moderatorId = await requireModerator();
    const story = await loadForModeration(id);
    if (story.authorId === moderatorId) throw new ValidationError("Você não pode moderar o próprio relato.");
    const input = normalizeStoryInput(raw);
    if (input.title.length < STORY_LIMITS.titleMin) throw new ValidationError("O título ficou curto demais.");
    if (input.body.length < 40) throw new ValidationError("O texto ficou curto demais.");

    const changed = input.title !== story.title || input.body !== story.body;
    await db
      .update(eetStories)
      .set({
        title: input.title,
        body: input.body,
        theme: input.theme || story.theme,
        anonymous: story.anonymous || input.anonymous,
        displayName: story.anonymous || input.anonymous ? story.displayName : input.displayName || story.displayName,
        team: input.team || null,
        modality: input.modality || null,
        season: input.season || null,
        coverAlt: input.coverAlt || null,
        editedByModeration: story.editedByModeration || changed,
        updatedAt: new Date(),
      })
      .where(eq(eetStories.id, story.id));
    await db.insert(eetStoryEvents).values({
      storyId: story.id,
      actorId: moderatorId,
      action: "edited",
      note: note?.trim().slice(0, 500) || null,
    });
    refresh(story.id, story.slug);
  });
}

export async function saveModeratorNote(id: string, note: string): Promise<ActionResult> {
  return runAction(async () => {
    await requireModerator();
    const story = await loadForModeration(id);
    const text = typeof note === "string" ? note.trim().slice(0, STORY_LIMITS.moderatorNote) : "";
    await db.update(eetStories).set({ moderatorNote: text || null }).where(eq(eetStories.id, story.id));
    revalidatePath(`${MOD_PATH}/${story.id}`);
  });
}

export async function removeCoverAsModerator(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const moderatorId = await requireModerator();
    const story = await loadForModeration(id);
    if (!story.coverKey) return;
    await db.update(eetStories).set({ coverKey: null, coverAlt: null, updatedAt: new Date() }).where(eq(eetStories.id, story.id));
    if (isR2Configured()) await deleteObject(story.coverKey).catch(() => undefined);
    await db.insert(eetStoryEvents).values({ storyId: story.id, actorId: moderatorId, action: "cover_removed" });
    refresh(story.id, story.slug);
  });
}

/** Responde a um pedido de correção (feito ou recusado, com resposta para a pessoa). */
export async function resolveCorrectionRequest(
  requestId: string,
  status: "done" | "declined",
  response: string,
): Promise<ActionResult> {
  return runAction(async () => {
    const moderatorId = await requireModerator();
    if (typeof requestId !== "string" || !UUID_RE.test(requestId)) throw new ValidationError("Pedido não encontrado.");
    if (status !== "done" && status !== "declined") throw new ValidationError("Resposta inválida.");
    const [req] = await db.select().from(eetStoryRequests).where(eq(eetStoryRequests.id, requestId)).limit(1);
    if (!req || req.kind !== "correction" || req.status !== "open") throw new ValidationError("Pedido não encontrado ou já respondido.");
    const text = typeof response === "string" ? response.trim().slice(0, STORY_LIMITS.requestMessage) : "";
    if (status === "declined" && text.length < 10) throw new ValidationError("Explique por que a correção não foi feita.");

    await db
      .update(eetStoryRequests)
      .set({ status, response: text || null, resolvedBy: moderatorId, resolvedAt: new Date() })
      .where(eq(eetStoryRequests.id, req.id));
    await db.insert(eetStoryEvents).values({
      storyId: req.storyId,
      actorId: moderatorId,
      action: status === "done" ? "correction_done" : "correction_declined",
      note: text || null,
    });
    await notifyAuthor(
      req.requesterId,
      status === "done" ? "Correção feita no seu relato" : "Resposta ao seu pedido de correção",
      text || "Veja os detalhes em Meus relatos.",
    );
    refresh(req.storyId);
  });
}

/**
 * Remoção pedida pela pessoa autora: o relato já saiu do site no pedido;
 * aqui ele é excluído de vez (texto, capa, histórico e pedidos).
 */
export async function confirmStoryRemoval(storyId: string): Promise<ActionResult> {
  return runAction(async () => {
    await requireModerator();
    const story = await loadForModeration(storyId);
    if (!story.removalRequestedAt) throw new ValidationError("Não há pedido de remoção para este relato.");
    await deleteStoryRow(story);
    await notifyAuthor(story.authorId, "Seu relato foi removido", "O relato e a imagem foram apagados do RoboStage.");
  });
}

/** Exclusão pela moderação (spam, conteúdo fora do propósito). */
export async function deleteStoryAsModerator(storyId: string, reason: string): Promise<ActionResult> {
  return runAction(async () => {
    const moderatorId = await requireModerator();
    const story = await loadForModeration(storyId);
    if (story.authorId === moderatorId) throw new ValidationError("Você não pode moderar o próprio relato.");
    const text = typeof reason === "string" ? reason.trim() : "";
    if (text.length < 10) throw new ValidationError("Explique o motivo da exclusão (pelo menos 10 caracteres).");
    await deleteStoryRow(story);
    await notifyAuthor(story.authorId, "Um relato seu foi excluído", text.slice(0, 300));
  });
}

async function deleteStoryRow(story: { id: string; coverKey: string | null; slug: string | null }) {
  await db.delete(eetStories).where(eq(eetStories.id, story.id));
  if (story.coverKey && isR2Configured()) await deleteObject(story.coverKey).catch(() => undefined);
  refresh(story.id, story.slug);
}
