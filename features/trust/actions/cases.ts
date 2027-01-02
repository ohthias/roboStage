"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { integrityEvents, integrityResponses } from "@/db/schema";
import { hit, visitorKey } from "@/features/quickscout/lib/server/rate-limit";
import { requireSignedInUser } from "@/features/stagebook/lib/scope";
import { ValidationError, optionalText, requireEmail, requireOneOf, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { limitAction } from "@/lib/security/limits";
import { ANSWER_REASONS, CASE_TEXT_MAX, CASE_TEXT_MIN, TRUST, isCaseCategory, type AnswerReason, type CaseKind } from "../lib/catalog";
import { openCase, ownsRelated, resolveReportedItem } from "../lib/cases.server";
import { recordAccountEvent } from "../lib/records.server";

/**
 * Ações de quem usa o RoboStage. Todas valem também para conta suspensa ou sem
 * autorização do responsável: denunciar, contestar e pedir os próprios dados
 * nunca depende de a conta estar liberada.
 */

function requireBody(value: unknown): string {
  const text = optionalText(value, CASE_TEXT_MAX + 1) ?? "";
  if (text.length < CASE_TEXT_MIN) throw new ValidationError(`Conte o que aconteceu com pelo menos ${CASE_TEXT_MIN} letras.`);
  if (text.length > CASE_TEXT_MAX) throw new ValidationError(`O texto pode ter até ${CASE_TEXT_MAX} letras.`);
  return text;
}

export type ReportInput = {
  kind: "report" | "security";
  category: string;
  description: string;
  involvesMinor: boolean;
  pageUrl?: string | null;
  story?: string | null;
  comment?: string | null;
  contactEmail?: string | null;
};

/** Denúncia ou falha de segurança. Sem login também vale: quem precisa denunciar pode não ter conta. */
export async function sendReport(input: ReportInput): Promise<ActionResult<{ code: string; tracked: boolean }>> {
  return runAction(async () => {
    if (!input || typeof input !== "object") throw new ValidationError("Denúncia inválida.");
    const kind = requireOneOf(input.kind, ["report", "security"] as const, "Tipo");
    if (!isCaseCategory(kind, input.category)) throw new ValidationError("Escolha o que aconteceu.");
    const description = requireBody(input.description);
    const contactEmail = input.contactEmail ? requireEmail(input.contactEmail) : null;

    const { userId } = await auth();
    if (userId) {
      await requireSignedInUser();
      await limitAction("report", userId);
    } else {
      const visitor = visitorKey(new Request("https://robostage.com.br", { headers: new Headers(await headers()) }));
      if (!(await hit(`report:${visitor}`, 5, 3600)).ok) throw new ValidationError("Muitos envios em pouco tempo. Se for urgente, ligue 190 (polícia) ou Disque 100.");
    }

    const item = await resolveReportedItem(userId, { story: optionalText(input.story, 200), comment: input.comment ? requireUuid(input.comment, "Comentário") : null });
    const { code } = await openCase({
      kind,
      category: input.category,
      description,
      reporterId: userId,
      contactEmail: userId ? null : contactEmail,
      involvesMinor: input.involvesMinor === true,
      pageUrl: optionalText(input.pageUrl, 500),
      snapshot: item?.snapshot,
      // Ninguém abre um caso contra si mesmo por engano ao denunciar a própria página.
      subjectId: item?.subjectId === userId ? null : item?.subjectId,
    });
    if (userId) {
      await recordAccountEvent(userId, "case_sent", { code });
      revalidatePath("/dashboard/settings");
    }
    return { code, tracked: Boolean(userId) };
  });
}

/** Pedido do titular (LGPD, art. 18). Resposta em até 15 dias. */
export async function sendDataRequest(input: { category: string; description: string }): Promise<ActionResult<{ code: string }>> {
  return runAction(async () => {
    const userId = await requireSignedInUser();
    if (!isCaseCategory("data", input?.category)) throw new ValidationError("Escolha o que você quer pedir.");
    const description = requireBody(input.description);
    await limitAction("report", userId);
    const { code } = await openCase({ kind: "data", category: input.category, description, reporterId: userId, subjectId: userId });
    await recordAccountEvent(userId, "case_sent", { code });
    revalidatePath("/dashboard/settings");
    return { code };
  });
}

/** Contesta uma medida ou um alerta da própria conta (Termos, 8.1 e 33). */
export async function sendAppeal(input: { about: "measure" | "alert"; id: string; description: string }): Promise<ActionResult<{ code: string }>> {
  return runAction(async () => {
    const userId = await requireSignedInUser();
    const about = requireOneOf(input?.about, ["measure", "alert"] as const, "Tipo");
    const id = requireUuid(input.id, "Item");
    const description = requireBody(input.description);
    if (!(await ownsRelated(userId, about, id))) throw new ValidationError("Não encontramos este item na sua conta.");
    await limitAction("report", userId);
    const { code } = await openCase({ kind: "appeal" satisfies CaseKind, category: about, description, reporterId: userId, subjectId: userId, related: `${about}:${id}` });
    await recordAccountEvent(userId, "case_sent", { code });
    revalidatePath("/dashboard/settings");
    revalidatePath(TRUST.status);
    return { code };
  });
}

/** Explicação sobre um alerta. Cada envio é uma linha nova; o registro original não muda. */
export async function answerAlert(input: { id: string; reason: AnswerReason; body: string }): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireSignedInUser();
    const id = requireUuid(input?.id, "Alerta");
    const reason = requireOneOf(input.reason, ANSWER_REASONS, "Motivo");
    const body = requireBody(input.body);
    await limitAction("report", userId);
    const [alert] = await db.select({ status: integrityEvents.status }).from(integrityEvents).where(and(eq(integrityEvents.id, id), eq(integrityEvents.userId, userId))).limit(1);
    if (!alert) throw new ValidationError("Não encontramos este alerta na sua conta.");
    if (alert.status === "closed" || alert.status === "confirmed") throw new ValidationError("Este alerta já foi encerrado. Para discordar da decisão, use “Contestar”.");
    await db.insert(integrityResponses).values({ eventId: id, reason, body });
    // Em validação técnica o caso segue onde está; a explicação só é acrescentada.
    if (alert.status === "waiting") await db.update(integrityEvents).set({ status: "answered", updatedAt: new Date() }).where(eq(integrityEvents.id, id));
    revalidatePath("/dashboard/settings");
    revalidatePath(TRUST.review);
  });
}
