"use server";

import { auth } from "@clerk/nextjs/server";
import { and, desc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db/client";
import { quizAttempts } from "@/db/schema";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { conferirEnvio, type Envio } from "./lib/attempt";
import type { NivelId } from "./lib/teorica";
import type { Tentativa } from "./lib/teorica-quiz";

/** Quantas tentativas guardamos por pessoa. */
const MAX = 100;

/** Histórico da conta. `null` = sem login: a tela usa o do navegador. */
export async function listarTentativas(): Promise<Tentativa[] | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const rows = await db.select().from(quizAttempts).where(eq(quizAttempts.userId, userId)).orderBy(desc(quizAttempts.createdAt)).limit(MAX);
  return rows.map((r) => ({
    nivel: r.level as NivelId,
    modo: r.mode,
    acertos: r.correct,
    total: r.total,
    pct: r.total ? Math.round((r.correct / r.total) * 100) : 0,
    data: r.createdAt.toISOString(),
    tempo: r.seconds ?? undefined,
    simulado: r.mockId,
    porTema: r.byTheme as Tentativa["porTema"],
  }));
}

/** Guarda uma tentativa. O servidor refaz a correção: o navegador só diz o que marcou. */
export async function registrarTentativa(envio: Envio): Promise<ActionResult<Tentativa[]>> {
  return runAction(async () => {
    const userId = await requireAuthenticatedUser();
    const r = conferirEnvio(envio);
    if (!r) throw new ValidationError("Não foi possível conferir esta tentativa.");
    await db.insert(quizAttempts).values({
      userId,
      level: r.nivel,
      mode: r.modo,
      mockId: r.simulado,
      correct: r.acertos,
      total: r.total,
      byTheme: r.porTema,
      wrong: r.erradas,
      seconds: r.segundos,
    });
    const keep = await db.select({ id: quizAttempts.id }).from(quizAttempts).where(eq(quizAttempts.userId, userId)).orderBy(desc(quizAttempts.createdAt)).limit(MAX);
    if (keep.length === MAX) await db.delete(quizAttempts).where(and(eq(quizAttempts.userId, userId), notInArray(quizAttempts.id, keep.map((k) => k.id))));
    return (await listarTentativas()) ?? [];
  });
}
