"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { eetReflections } from "@/db/schema";
import { runAction, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { requireUser, requireWriter } from "../lib/access";
import { listMyReflections, reflectionDTO } from "../lib/queries";
import { FEELING_WORDS, findPrompt } from "../lib/content";
import type { ReflectionDTO } from "../types";

/**
 * Pausa para sentir: reflexões PRIVADAS.
 *
 * - Toda leitura e escrita filtra por `user_id` da sessão; não existe ação que
 *   receba o id de outra pessoa.
 * - Não há caminho daqui para os relatos públicos: publicar uma história é
 *   sempre um envio novo, feito pela pessoa no formulário de relatos.
 * - Moderação, mentores e equipe não têm acesso.
 */

const BODY_MAX = 10000;
const UUID_RE = /^[0-9a-f-]{36}$/i;

function normalize(raw: unknown) {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const body = typeof r.body === "string" ? r.body.replace(/\r\n?/g, "\n").trim().slice(0, BODY_MAX) : "";
  const promptKey = typeof r.promptKey === "string" && findPrompt(r.promptKey) ? r.promptKey : null;
  const feelings = Array.isArray(r.feelings)
    ? [...new Set(r.feelings.filter((f): f is string => typeof f === "string" && (FEELING_WORDS as readonly string[]).includes(f)))]
    : [];
  return { body, promptKey, feelings };
}

export async function getMyReflections(): Promise<ActionResult<ReflectionDTO[]>> {
  return runAction(() => listMyReflections());
}

export async function saveReflection(id: string | null, raw: unknown): Promise<ActionResult<ReflectionDTO>> {
  return runAction(async () => {
    const userId = await requireWriter();
    const input = normalize(raw);
    if (!input.body && input.feelings.length === 0) {
      throw new ValidationError("Escreva algo ou escolha ao menos uma palavra para salvar.");
    }
    if (id) {
      if (!UUID_RE.test(id)) throw new ValidationError("Reflexão não encontrada.");
      const [row] = await db
        .update(eetReflections)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(eetReflections.id, id), eq(eetReflections.userId, userId)))
        .returning();
      if (!row) throw new ValidationError("Reflexão não encontrada.");
      return reflectionDTO(row);
    }
    const [row] = await db.insert(eetReflections).values({ userId, ...input }).returning();
    return reflectionDTO(row);
  });
}

export async function deleteReflection(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const userId = await requireUser();
    if (typeof id !== "string" || !UUID_RE.test(id)) throw new ValidationError("Reflexão não encontrada.");
    await db.delete(eetReflections).where(and(eq(eetReflections.id, id), eq(eetReflections.userId, userId)));
  });
}

export async function deleteAllReflections(): Promise<ActionResult<{ deleted: number }>> {
  return runAction(async () => {
    const userId = await requireUser();
    const rows = await db.delete(eetReflections).where(eq(eetReflections.userId, userId)).returning({ id: eetReflections.id });
    return { deleted: rows.length };
  });
}
