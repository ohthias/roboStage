"use server";

import { limitAction } from "@/lib/security/limits";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { eetStories, eetStoryEvents, eetStoryRequests } from "@/db/schema";
import { runAction, type ActionResult } from "@/lib/action-result";
import { deleteObject, headObject, isR2Configured, presignUpload } from "@/lib/r2";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { requireUser, requireWriter, EetAccessError } from "../lib/access";
import { requestGuardianConsent } from "../lib/guardian.server";
import { assertNotRestricted } from "@/features/trust/lib/account-state.server";
import { isDeclaredMinor } from "@/features/account/lib/age.server";
import { coverUrl } from "../lib/queries";
import { EET_BASE, eetHref } from "../lib/content";
import {
  AUTHOR_CAN,
  COVER_MAX_BYTES,
  COVER_TYPES,
  STORY_LIMITS,
  hasErrors,
  normalizeStoryInput,
  validateDraft,
  validateSubmission,
  type StoryErrors,
  type StoryInput,
  type StoryStatus,
} from "../lib/story-rules";

/**
 * Ações da pessoa que escreve um relato. Toda ação confere que o relato é
 * dela (`author_id` = sessão); a moderação tem as próprias ações em
 * `moderation.ts`.
 */

export type SaveStoryResult = { id: string; status: StoryStatus; updatedAt: string };

/** Erro de validação com os campos, para o formulário marcar cada um. */
export type SubmitStoryResult = SaveStoryResult | { fieldErrors: StoryErrors };

const UUID_RE = /^[0-9a-f-]{36}$/i;

function revalidateAuthorViews() {
  revalidatePath(eetHref.myStories);
}

function revalidatePublic(slug?: string | null) {
  revalidatePath(EET_BASE);
  revalidatePath(eetHref.stories);
  if (slug) revalidatePath(eetHref.story(slug));
}

async function loadOwn(userId: string, id: unknown) {
  if (typeof id !== "string" || !UUID_RE.test(id)) throw new ValidationError("Relato não encontrado.");
  const [row] = await db
    .select()
    .from(eetStories)
    .where(and(eq(eetStories.id, id), eq(eetStories.authorId, userId)))
    .limit(1);
  if (!row) throw new EetAccessError("Relato não encontrado.");
  return row;
}

function columnsFrom(input: StoryInput) {
  return {
    title: input.title,
    body: input.body,
    displayName: input.displayName || null,
    anonymous: input.anonymous,
    role: input.role,
    roleOther: input.role === "outro" ? input.roleOther || null : null,
    team: input.team || null,
    modality: input.modality || null,
    season: input.season || null,
    theme: input.theme || "aprendizados-para-vida",
    coverAlt: input.coverAlt || null,
    isMinor: input.isMinor,
    guardianName: input.isMinor ? input.guardianName || null : null,
    thirdPartyAck: input.thirdPartyAck,
  };
}

/** Cria ou atualiza (sem enviar). Usado pelo "Salvar rascunho" e pelo salvamento automático. */
async function upsertDraft(userId: string, id: string | null, input: StoryInput) {
  const values = columnsFrom(input);
  if (!id) {
    const [row] = await db
      .insert(eetStories)
      .values({ authorId: userId, ...values, status: "draft" })
      .returning({ id: eetStories.id, status: eetStories.status, updatedAt: eetStories.updatedAt });
    await db.insert(eetStoryEvents).values({ storyId: row.id, actorId: userId, action: "created", toStatus: "draft" });
    return row;
  }
  const current = await loadOwn(userId, id);
  if (!AUTHOR_CAN.edit(current.status)) {
    throw new ValidationError("Este relato já está com a moderação. Para mudar algo, peça uma correção em Meus relatos.");
  }
  const [row] = await db
    .update(eetStories)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(eetStories.id, current.id), eq(eetStories.authorId, userId)))
    .returning({ id: eetStories.id, status: eetStories.status, updatedAt: eetStories.updatedAt });
  return row;
}

export async function saveStoryDraft(id: string | null, raw: unknown): Promise<ActionResult<SaveStoryResult>> {
  return runAction(async () => {
    const userId = await requireWriter();
    const input = normalizeStoryInput(raw);
    const errors = validateDraft(input);
    if (hasErrors(errors)) throw new ValidationError(Object.values(errors)[0]!);
    const row = await upsertDraft(userId, id, input);
    revalidateAuthorViews();
    return { id: row.id, status: row.status, updatedAt: row.updatedAt.toISOString() };
  });
}

/** Salva e manda para a análise. Nada é publicado sem moderação. */
export async function submitStory(id: string | null, raw: unknown): Promise<ActionResult<SubmitStoryResult>> {
  return runAction(async () => {
    const userId = await requireWriter();
    await assertNotRestricted(userId, "publish");
    const input = normalizeStoryInput(raw);
    // Conta de menor é de menor, mesmo com a chave desligada no formulário.
    if (await isDeclaredMinor(userId)) input.isMinor = true;

    let hasCover = false;
    if (id) hasCover = Boolean((await loadOwn(userId, id)).coverKey);
    const errors = validateSubmission(input, { hasCover });
    if (hasErrors(errors)) return { fieldErrors: errors };

    const saved = await upsertDraft(userId, id, input);
    // Antes de sair do rascunho: se o e-mail não puder ser enviado, nada é enviado.
    if (input.isMinor) await limitAction("guardianEmail", userId);
    if (input.isMinor) await requestGuardianConsent(userId, saved.id, input);
    const now = new Date();
    const [row] = await db
      .update(eetStories)
      .set({
        status: "pending",
        submittedAt: now,
        consentAt: now,
        // Quem preenche é o responsável, pelo link (lib/guardian.server.ts).
        guardianConsentAt: null,
        rejectionReason: null,
        updatedAt: now,
      })
      .where(and(eq(eetStories.id, saved.id), eq(eetStories.authorId, userId)))
      .returning({ id: eetStories.id, status: eetStories.status, updatedAt: eetStories.updatedAt });

    await db.insert(eetStoryEvents).values({
      storyId: row.id,
      actorId: userId,
      action: saved.status === "rejected" ? "resubmitted" : "submitted",
      fromStatus: saved.status,
      toStatus: "pending",
    });
    revalidateAuthorViews();
    revalidatePath("/dashboard/moderacao");
    return { id: row.id, status: row.status, updatedAt: row.updatedAt.toISOString() };
  });
}

/** Volta para rascunho enquanto ninguém começou a ler. */
export async function withdrawStory(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireUser();
    const row = await loadOwn(userId, id);
    if (!AUTHOR_CAN.withdraw(row.status)) throw new ValidationError("A moderação já começou a ler este relato. Peça uma correção, se precisar.");
    await db
      .update(eetStories)
      .set({ status: "draft", submittedAt: null, consentAt: null, guardianConsentAt: null, updatedAt: new Date() })
      .where(and(eq(eetStories.id, row.id), eq(eetStories.status, "pending")));
    await db.insert(eetStoryEvents).values({ storyId: row.id, actorId: userId, action: "withdrawn", fromStatus: "pending", toStatus: "draft" });
    revalidateAuthorViews();
    revalidatePath("/dashboard/moderacao");
  });
}

export async function deleteStory(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireUser();
    const row = await loadOwn(userId, id);
    if (!AUTHOR_CAN.delete(row.status)) {
      throw new ValidationError("Este relato já passou pela moderação. Use \"Pedir remoção\": ele sai do site na hora.");
    }
    await db.delete(eetStories).where(and(eq(eetStories.id, row.id), eq(eetStories.authorId, userId)));
    if (row.coverKey && isR2Configured()) await deleteObject(row.coverKey).catch(() => undefined);
    revalidateAuthorViews();
    revalidatePath("/dashboard/moderacao");
  });
}

/**
 * Pedido de correção ou remoção. Remoção tira o relato do site NA HORA e
 * impede nova publicação; a moderação só confirma a exclusão definitiva.
 */
export async function requestStoryChange(
  id: string,
  kind: "correction" | "removal",
  message: string,
): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireUser();
    const row = await loadOwn(userId, id);
    if (kind !== "correction" && kind !== "removal") throw new ValidationError("Pedido inválido.");
    if (!AUTHOR_CAN.request(row.status)) {
      throw new ValidationError("Este relato ainda está com você: edite ou exclua direto.");
    }
    const text = typeof message === "string" ? message.trim().slice(0, STORY_LIMITS.requestMessage) : "";
    if (kind === "correction" && text.length < 10) throw new ValidationError("Conte o que precisa ser corrigido.");

    const [open] = await db
      .select({ id: eetStoryRequests.id })
      .from(eetStoryRequests)
      .where(and(eq(eetStoryRequests.storyId, row.id), eq(eetStoryRequests.kind, kind), eq(eetStoryRequests.status, "open")))
      .limit(1);
    if (open) {
      await db.update(eetStoryRequests).set({ message: text || null }).where(eq(eetStoryRequests.id, open.id));
    } else {
      await db.insert(eetStoryRequests).values({ storyId: row.id, requesterId: userId, kind, message: text || null });
    }

    if (kind === "removal" && !row.removalRequestedAt) {
      await db.update(eetStories).set({ removalRequestedAt: new Date(), updatedAt: new Date() }).where(eq(eetStories.id, row.id));
      await db.insert(eetStoryEvents).values({ storyId: row.id, actorId: userId, action: "removal_requested", note: text || null });
      revalidatePublic(row.slug);
    } else if (kind === "correction") {
      await db.insert(eetStoryEvents).values({ storyId: row.id, actorId: userId, action: "correction_requested", note: text });
    }
    revalidateAuthorViews();
    revalidatePath("/dashboard/moderacao");
  });
}

/* ------------------------------------------------------------------ capa */

const coverPrefix = (storyId: string) => `eet/stories/${storyId}/`;

function requireR2() {
  if (!isR2Configured()) throw new ValidationError("O envio de imagens não está disponível agora. Você pode enviar o relato sem capa.");
}

export async function requestCoverUpload(
  id: string,
  file: { contentType: string; size: number },
): Promise<ActionResult<{ key: string; uploadUrl: string }>> {
  return runAction(async () => {
    requireR2();
    const userId = await requireWriter();
    const row = await loadOwn(userId, id);
    if (!AUTHOR_CAN.edit(row.status)) throw new ValidationError("Este relato já está com a moderação.");
    if (!(COVER_TYPES as readonly string[]).includes(file.contentType)) throw new ValidationError("Envie uma imagem JPG, PNG ou WEBP.");
    await limitAction("upload", userId);
    if (!(file.size > 0) || file.size > COVER_MAX_BYTES) throw new ValidationError("A imagem pode ter no máximo 8 MB.");
    const ext = file.contentType === "image/png" ? "png" : file.contentType === "image/webp" ? "webp" : "jpg";
    const key = `${coverPrefix(row.id)}${crypto.randomUUID()}.${ext}`;
    return { key, uploadUrl: await presignUpload(key) };
  });
}

export async function confirmCoverUpload(id: string, key: string): Promise<ActionResult<{ coverUrl: string | null }>> {
  return runAction(async () => {
    requireR2();
    const userId = await requireWriter();
    const row = await loadOwn(userId, id);
    if (!AUTHOR_CAN.edit(row.status)) throw new ValidationError("Este relato já está com a moderação.");
    if (typeof key !== "string" || !key.startsWith(coverPrefix(row.id))) throw new ValidationError("Arquivo inválido.");
    const head = await headObject(key);
    if (!head) throw new ValidationError("O envio da imagem não foi concluído. Tente de novo.");
    if (head.size > COVER_MAX_BYTES) {
      await deleteObject(key);
      throw new ValidationError("A imagem pode ter no máximo 8 MB.");
    }
    const [updated] = await db
      .update(eetStories)
      .set({ coverKey: key, updatedAt: new Date() })
      .where(eq(eetStories.id, row.id))
      .returning();
    if (row.coverKey && row.coverKey !== key) await deleteObject(row.coverKey).catch(() => undefined);
    revalidateAuthorViews();
    return { coverUrl: coverUrl(updated) };
  });
}

export async function removeCover(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireUser();
    const row = await loadOwn(userId, id);
    if (!AUTHOR_CAN.edit(row.status)) throw new ValidationError("Este relato já está com a moderação.");
    await db.update(eetStories).set({ coverKey: null, updatedAt: new Date() }).where(eq(eetStories.id, row.id));
    if (row.coverKey && isR2Configured()) await deleteObject(row.coverKey).catch(() => undefined);
    revalidateAuthorViews();
  });
}
