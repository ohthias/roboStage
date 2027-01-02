import "server-only";
import { describeError } from "@/lib/security/log";

import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gte, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { eetGuardianRequests, eetStories, users } from "@/db/schema";
import { SITE_URL } from "@/features/leagues/shared/lib/site";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { sha256 } from "@/lib/security/secrets";
import { eetHref } from "./content";
import { publicAuthor, type StoryInput, type StoryStatus } from "./story-rules";
import { coverUrl } from "./queries";

/**
 * Autorização do responsável por relatos de menores (LGPD, art. 14, § 5º).
 *
 * Antes, o próprio menor marcava "meu responsável autorizou". Agora o
 * responsável recebe um link por e-mail, lê o relato e responde. Só a resposta
 * dele preenche `guardian_consent_at`, e sem isso a moderação não aprova.
 */
export const GUARDIAN_LINK_DAYS = 14;
/** Envios por conta em 24 h: o formulário não pode virar disparador de e-mail. */
const MAX_PER_DAY = 5;

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export async function requestGuardianConsent(userId: string, storyId: string, input: StoryInput): Promise<void> {
  if (!isEmailConfigured()) {
    throw new ValidationError(
      "O envio de relatos de menores de 18 anos está pausado: não conseguimos falar com o responsável agora. Seu rascunho está salvo.",
    );
  }
  const [me] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
  if (me?.email && me.email.toLowerCase() === input.guardianEmail) {
    throw new ValidationError("Use o e-mail do responsável, não o da sua conta.");
  }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ value: sent }] = await db
    .select({ value: count() })
    .from(eetGuardianRequests)
    .innerJoin(eetStories, eq(eetStories.id, eetGuardianRequests.storyId))
    .where(and(eq(eetStories.authorId, userId), gte(eetGuardianRequests.createdAt, since)));
  if (sent >= MAX_PER_DAY) throw new ValidationError("Você já enviou vários pedidos hoje. Tente de novo amanhã.");

  const token = randomBytes(32).toString("base64url");
  const [request] = await db
    .insert(eetGuardianRequests)
    .values({
      storyId,
      guardianName: input.guardianName,
      guardianEmail: input.guardianEmail,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + GUARDIAN_LINK_DAYS * 24 * 60 * 60 * 1000),
    })
    .returning({ id: eetGuardianRequests.id });

  try {
    await sendEmail({
      to: input.guardianEmail,
      subject: "Autorização para publicar um relato no RoboStage",
      text: guardianEmailText(`${SITE_URL}${eetHref.guardian(token)}`),
    });
  } catch (error) {
    await db.delete(eetGuardianRequests).where(eq(eetGuardianRequests.id, request.id));
    console.error("[eet] e-mail ao responsável falhou:", describeError(error));
    throw new ValidationError("Não conseguimos enviar o e-mail ao responsável. Confira o endereço e tente de novo.");
  }
}

// O e-mail não leva nomes nem o relato: pode ter sido digitado errado.
function guardianEmailText(link: string) {
  return [
    "Olá!",
    "",
    "Uma pessoa menor de 18 anos escreveu um relato sobre robótica para o Faz Parte, do RoboStage, e indicou você como responsável.",
    "",
    "O relato só pode ser publicado se você ler e autorizar. Para ler e responder, abra:",
    link,
    "",
    `O link vale por ${GUARDIAN_LINK_DAYS} dias. Depois de autorizar, guarde este e-mail: pelo mesmo link você pode voltar atrás quando quiser.`,
    "",
    "Se você não conhece essa pessoa, ignore esta mensagem. Sem a sua resposta, nada é publicado.",
    "",
    "RoboStage",
    "robostage.dev@gmail.com",
  ].join("\n");
}

async function loadByToken(token: unknown) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return null;
  const [row] = await db
    .select({ request: eetGuardianRequests, story: eetStories })
    .from(eetGuardianRequests)
    .innerJoin(eetStories, eq(eetStories.id, eetGuardianRequests.storyId))
    .where(eq(eetGuardianRequests.tokenHash, sha256(token)))
    .limit(1);
  if (!row) return null;
  // Só o último pedido vale: um reenvio substitui o link anterior.
  const [latest] = await db
    .select({ id: eetGuardianRequests.id })
    .from(eetGuardianRequests)
    .where(eq(eetGuardianRequests.storyId, row.story.id))
    .orderBy(desc(eetGuardianRequests.createdAt), desc(eetGuardianRequests.id))
    .limit(1);
  return latest?.id === row.request.id ? row : null;
}

export type GuardianView = {
  state: "waiting" | "approved";
  guardianName: string;
  title: string;
  body: string;
  author: string;
  team: string | null;
  hasCover: boolean;
  coverAlt: string | null;
};

/** O que o responsável vê. Null: link inválido, vencido, já recusado ou relato retirado. */
export async function getGuardianView(token: unknown): Promise<GuardianView | null> {
  const row = await loadByToken(token);
  if (!row || row.story.status === "draft" || row.story.removalRequestedAt) return null;
  const { request, story } = row;
  if (request.decision === "approved") {
    // segue: dá para retirar a autorização a qualquer momento
  } else if (request.decision || request.expiresAt < new Date()) return null;
  return {
    state: request.decision === "approved" ? "approved" : "waiting",
    guardianName: request.guardianName,
    title: story.title,
    body: story.body,
    author: publicAuthor(story),
    team: story.anonymous ? null : story.team,
    hasCover: Boolean(coverUrl(story)),
    coverAlt: story.coverAlt,
  };
}

export type GuardianDecision = "approve" | "decline" | "revoke";

/** Grava a resposta. Devolve o relato afetado para a action avisar e revalidar. */
export async function decideGuardianRequest(token: unknown, decision: GuardianDecision) {
  const row = await loadByToken(token);
  if (!row || row.story.status === "draft" || row.story.removalRequestedAt) throw new ValidationError("Este link não vale mais.");
  const { request, story } = row;
  const now = new Date();

  if (decision === "revoke") {
    if (request.decision !== "approved") throw new ValidationError("Este relato não está autorizado.");
    // Primeiro sai do site; o resto é registro.
    await db
      .update(eetStories)
      .set({ removalRequestedAt: now, guardianConsentAt: null, updatedAt: now })
      .where(eq(eetStories.id, story.id));
    await db.update(eetGuardianRequests).set({ decision: "revoked", decidedAt: now }).where(eq(eetGuardianRequests.id, request.id));
    return { story, action: "guardian_revoked" as const };
  }

  if (request.decision || request.expiresAt < now) throw new ValidationError("Este link não vale mais.");
  const [saved] = await db
    .update(eetGuardianRequests)
    .set({ decision: decision === "approve" ? "approved" : "declined", decidedAt: now })
    .where(and(eq(eetGuardianRequests.id, request.id), isNull(eetGuardianRequests.decision)))
    .returning({ id: eetGuardianRequests.id });
  if (!saved) throw new ValidationError("Este pedido já foi respondido.");

  if (decision === "approve") {
    await db.update(eetStories).set({ guardianConsentAt: now, updatedAt: now }).where(eq(eetStories.id, story.id));
    return { story, action: "guardian_approved" as const };
  }
  // Recusado: volta a ser rascunho, fora do alcance da moderação.
  await db
    .update(eetStories)
    .set({ status: "draft" satisfies StoryStatus, submittedAt: null, consentAt: null, guardianConsentAt: null, updatedAt: now })
    .where(eq(eetStories.id, story.id));
  return { story, action: "guardian_declined" as const };
}
