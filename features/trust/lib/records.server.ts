import "server-only";

import { db } from "@/db/client";
import { accountEvents, notifications, trustAuditLog } from "@/db/schema";
import { describeError } from "@/lib/security/log";
import type { AccountEventKind } from "./catalog";

/**
 * Anota uma ação importante no histórico da conta. Chame depois que a ação deu
 * certo: falhar aqui nunca desfaz nem impede o que a pessoa fez. Não ponha
 * conteúdo, e-mail nem nome de outra pessoa em `data`.
 */
export async function recordAccountEvent(userId: string, kind: AccountEventKind, data: Record<string, string | number | null> = {}): Promise<void> {
  try {
    await db.insert(accountEvents).values({ userId, kind, data });
  } catch (error) {
    console.error("[conta] histórico não gravado:", describeError(error));
  }
}

/** Aviso que não pode ser silenciado: segurança, medida sobre a conta, resposta a um pedido (Termos, 27). */
export async function notifyImportant(userId: string, title: string, message: string, href: string): Promise<void> {
  try {
    await db.insert(notifications).values({ userId, type: "trust", title, message, data: { href } });
  } catch (error) {
    console.error("[central] aviso não gravado:", describeError(error));
  }
}

/**
 * Registro do que a equipe do RoboStage fez (Termos, 28). Diferente do
 * histórico, aqui falhar IMPEDE a ação: chame antes dela.
 */
export async function recordAudit(entry: { actorId: string; action: string; target?: string | null; subjectId?: string | null; note?: string | null }): Promise<void> {
  await db.insert(trustAuditLog).values({ ...entry, note: entry.note?.slice(0, 1000) ?? null });
}
