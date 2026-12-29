import "server-only";

import { randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { accountGuardians, users } from "@/db/schema";
import { SITE_URL } from "@/features/leagues/shared/lib/site";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { describeError } from "@/lib/security/log";
import { sha256 } from "@/lib/security/secrets";
import { TRUST } from "./catalog";

/**
 * Autorização do responsável pela CONTA de quem tem menos de 12 anos (LGPD,
 * art. 14, § 1º). Mesmo caminho dos relatos do Faz Parte: um link no e-mail do
 * responsável, que lê o que é guardado e responde. Sem o "sim", o painel não abre.
 */
export const GUARDIAN_LINK_DAYS = 14;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export async function requestAccountGuardian(userId: string, guardian: { name: string; email: string }): Promise<void> {
  const [me] = await db.select({ email: users.email, band: users.ageBand }).from(users).where(eq(users.id, userId));
  if (me?.band !== "under_12") throw new ValidationError("Esta autorização é só para contas de menores de 12 anos.");
  if (me.email && me.email.toLowerCase() === guardian.email) throw new ValidationError("Use o e-mail do responsável, não o da sua conta.");
  if (!isEmailConfigured()) throw new ValidationError("Não conseguimos enviar o e-mail agora. Peça para o seu responsável escrever para robostage.dev@gmail.com.");
  const [approved] = await db.select({ id: accountGuardians.id }).from(accountGuardians).where(and(eq(accountGuardians.userId, userId), eq(accountGuardians.decision, "approved"))).limit(1);
  if (approved) throw new ValidationError("Seu responsável já autorizou a conta.");

  const token = randomBytes(32).toString("base64url");
  const [row] = await db
    .insert(accountGuardians)
    .values({
      userId,
      guardianName: guardian.name,
      guardianEmail: guardian.email,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + GUARDIAN_LINK_DAYS * 86_400_000),
    })
    .returning({ id: accountGuardians.id });
  try {
    await sendEmail({ to: guardian.email, subject: "Autorização para uma criança usar o RoboStage", text: emailText(SITE_URL + TRUST.guardian(token)) });
  } catch (error) {
    await db.delete(accountGuardians).where(eq(accountGuardians.id, row.id));
    console.error("[conta] e-mail ao responsável falhou:", describeError(error));
    throw new ValidationError("Não conseguimos enviar o e-mail ao responsável. Confira o endereço e tente de novo.");
  }
}

// Sem nome da criança: o endereço pode ter sido digitado errado.
function emailText(link: string) {
  return [
    "Olá!",
    "",
    "Uma criança com menos de 12 anos criou uma conta no RoboStage, uma plataforma gratuita para equipes de robótica, e indicou você como responsável.",
    "",
    "A conta só funciona se você autorizar. Para ver o que é guardado e responder, abra:",
    link,
    "",
    `O link vale por ${GUARDIAN_LINK_DAYS} dias. Depois de autorizar, guarde este e-mail: pelo mesmo link você pode voltar atrás ou pedir a exclusão dos dados.`,
    "",
    "Se você não conhece essa criança, ignore esta mensagem. Sem a sua resposta, a conta continua fechada.",
    "",
    "RoboStage",
    "robostage.dev@gmail.com",
  ].join("\n");
}

async function loadByToken(token: unknown) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return null;
  const [row] = await db
    .select({ request: accountGuardians, child: { name: users.name, email: users.email } })
    .from(accountGuardians)
    .innerJoin(users, eq(users.id, accountGuardians.userId))
    .where(eq(accountGuardians.tokenHash, sha256(token)))
    .limit(1);
  if (!row) return null;
  if (row.request.decision === "approved") return row;
  // Pendente: só o último pedido vale, e um pedido já autorizado substitui os outros.
  const others = await db.select({ id: accountGuardians.id, decision: accountGuardians.decision }).from(accountGuardians).where(eq(accountGuardians.userId, row.request.userId)).orderBy(desc(accountGuardians.createdAt), desc(accountGuardians.id));
  if (others.some((o) => o.decision === "approved") || others[0]?.id !== row.request.id) return null;
  return row;
}

export type AccountGuardianView = { state: "waiting" | "approved"; guardianName: string; childName: string; childEmail: string };

/** Null: link inválido, vencido, trocado ou já recusado. */
export async function getAccountGuardianView(token: unknown): Promise<AccountGuardianView | null> {
  const row = await loadByToken(token);
  if (!row) return null;
  const { request, child } = row;
  if (request.decision !== "approved" && (request.decision || request.expiresAt < new Date())) return null;
  return { state: request.decision === "approved" ? "approved" : "waiting", guardianName: request.guardianName, childName: child.name ?? "Sem nome", childEmail: child.email };
}

export type AccountGuardianDecision = "approve" | "decline" | "revoke";

/** Grava a resposta e devolve de quem é a conta. */
export async function decideAccountGuardian(token: unknown, decision: AccountGuardianDecision): Promise<string> {
  const row = await loadByToken(token);
  if (!row) throw new ValidationError("Este link não vale mais.");
  const { request } = row;
  const now = new Date();
  if (decision === "revoke") {
    if (request.decision !== "approved") throw new ValidationError("Esta conta não está autorizada.");
    await db.update(accountGuardians).set({ decision: "revoked", decidedAt: now }).where(eq(accountGuardians.id, request.id));
    return request.userId;
  }
  if (request.decision || request.expiresAt < now) throw new ValidationError("Este link não vale mais.");
  const [saved] = await db
    .update(accountGuardians)
    .set({ decision: decision === "approve" ? "approved" : "declined", decidedAt: now })
    .where(and(eq(accountGuardians.id, request.id), isNull(accountGuardians.decision)))
    .returning({ id: accountGuardians.id });
  if (!saved) throw new ValidationError("Este pedido já foi respondido.");
  return request.userId;
}

/** O responsável com autorização em vigor pede a exclusão dos dados da criança. */
export async function guardianOf(token: unknown) {
  const row = await loadByToken(token);
  if (row?.request.decision !== "approved") throw new ValidationError("Este link não vale mais.");
  return { userId: row.request.userId, email: row.request.guardianEmail };
}

export async function latestGuardianRequest(userId: string) {
  const [row] = await db
    .select({ name: accountGuardians.guardianName, email: accountGuardians.guardianEmail, decision: accountGuardians.decision, decidedAt: accountGuardians.decidedAt, expiresAt: accountGuardians.expiresAt, createdAt: accountGuardians.createdAt })
    .from(accountGuardians)
    .where(eq(accountGuardians.userId, userId))
    .orderBy(desc(accountGuardians.createdAt))
    .limit(1);
  return row ?? null;
}
