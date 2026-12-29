"use server";

import { revalidatePath } from "next/cache";
import { requireSignedInUser } from "@/features/stagebook/lib/scope";
import { ValidationError, requireEmail, requireOneOf, requireText } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { limitAction } from "@/lib/security/limits";
import { sha256 } from "@/lib/security/secrets";
import { hit } from "@/features/quickscout/lib/server/rate-limit";
import { decideAccountGuardian, guardianOf, requestAccountGuardian, type AccountGuardianDecision } from "../lib/account-guardian.server";
import { TRUST } from "../lib/catalog";
import { openCase } from "../lib/cases.server";
import { notifyImportant, recordAccountEvent } from "../lib/records.server";

/** A criança indica o responsável e o link vai para o e-mail dele. */
export async function askGuardian(input: { name: string; email: string }): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireSignedInUser();
    const name = requireText(input?.name, "o nome do responsável", { minLength: 2, maxLength: 120 });
    const email = requireEmail(input.email);
    await limitAction("guardianEmail", userId);
    await requestAccountGuardian(userId, { name, email });
    await recordAccountEvent(userId, "guardian_requested");
    revalidatePath(TRUST.status);
  });
}

const NOTICE = {
  approve: ["guardian_approved", "Seu responsável autorizou a conta", "Pode usar o painel. Bom treino!"],
  decline: ["guardian_declined", "Seu responsável não autorizou a conta", "Conversem sobre isso antes de pedir de novo."],
  revoke: ["guardian_revoked", "Seu responsável retirou a autorização", "O painel ficou fechado. Nada foi apagado."],
} as const;

/** Resposta do responsável. Não exige login: quem autoriza é o código de 256 bits do link. */
export async function answerAccountGuardian(token: string, decision: AccountGuardianDecision): Promise<ActionResult> {
  return runAction(async () => {
    const d = requireOneOf(decision, ["approve", "decline", "revoke"] as const, "Resposta");
    const userId = await decideAccountGuardian(token, d);
    const [event, title, message] = NOTICE[d];
    await recordAccountEvent(userId, event);
    await notifyImportant(userId, title, message, d === "approve" ? "/dashboard" : TRUST.status);
    revalidatePath(TRUST.status);
    revalidatePath("/dashboard", "layout");
  });
}

/** O responsável pede a exclusão da conta da criança. Uma pessoa confere e responde por e-mail. */
export async function requestChildErasure(token: string): Promise<ActionResult<{ code: string }>> {
  return runAction(async () => {
    const guardian = await guardianOf(token);
    if (!(await hit(`child-erasure:${sha256(guardian.userId)}`, 2, 86_400)).ok) throw new ValidationError("Este pedido já foi enviado. Respondemos em até 15 dias.");
    const { code } = await openCase({
      kind: "data",
      category: "removal",
      description: "O responsável, com autorização em vigor, pede a exclusão da conta e dos dados da criança.",
      reporterId: null,
      contactEmail: guardian.email,
      involvesMinor: true,
      subjectId: guardian.userId,
    });
    return { code };
  });
}
