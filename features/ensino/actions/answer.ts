"use server";

import { revalidatePath } from "next/cache";
import { ValidationError, requireText } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { findExam, mergeAnswers, ownAttempt, startAttempt, studentState, type ExamRef, type StudentState } from "../lib/answer.server";
import { attemptDeadline, isOver, toStored } from "../lib/exam-core";
import { submitAttempt } from "../lib/exams.server";

/**
 * Ações do aluno. Funcionam sem login porque o autor pode aplicar assim: a
 * porteira é `findExam` (código válido e aberto, ou membro da equipe) e
 * `ownAttempt` (a tentativa é da conta ou do cookie deste aparelho).
 */

const refOf = (raw: ExamRef): ExamRef => {
  if (raw && "code" in raw && typeof raw.code === "string") return { code: raw.code };
  if (raw && "id" in raw && typeof raw.id === "string") return { id: raw.id };
  throw new ValidationError("Prova não encontrada.");
};

export async function openExam(ref: ExamRef): Promise<ActionResult<StudentState>> {
  return runAction(async () => studentState(await findExam(refOf(ref))));
}

export async function beginExam(ref: ExamRef, name: string | null, another = false): Promise<ActionResult<StudentState>> {
  return runAction(async () => {
    const exam = await findExam(refOf(ref));
    await startAttempt(exam, name ? requireText(name, "seu nome", { minLength: 2, maxLength: 60 }) : null, another === true);
    return studentState(exam);
  });
}

/** Salva o que mudou. Depois do prazo não grava: entrega com o que já estava salvo. */
export async function saveAnswers(ref: ExamRef, attemptId: string, seen: Record<string, number | null>): Promise<ActionResult<{ over: boolean }>> {
  return runAction(async () => {
    const exam = await findExam(refOf(ref));
    const attempt = await ownAttempt(exam, attemptId);
    if (attempt.submittedAt) return { over: true };
    const now = new Date();
    if (exam.status === "closed" || isOver(attemptDeadline(exam, attempt.startedAt), now)) {
      await submitAttempt(exam, attempt, now);
      return { over: true };
    }
    await mergeAnswers(attempt.id, toStored(exam.items, exam, attempt.id, seen));
    return { over: false };
  });
}

export async function finishExam(ref: ExamRef, attemptId: string, seen: Record<string, number | null>): Promise<ActionResult<StudentState>> {
  return runAction(async () => {
    const exam = await findExam(refOf(ref));
    const attempt = await ownAttempt(exam, attemptId);
    if (!attempt.submittedAt) {
      const now = new Date();
      if (exam.status !== "closed" && !isOver(attemptDeadline(exam, attempt.startedAt), now)) await mergeAnswers(attempt.id, toStored(exam.items, exam, attempt.id, seen));
      await submitAttempt(exam, attempt, now);
      revalidatePath("/dashboard/minhas-provas", "layout");
    }
    return studentState(exam);
  });
}
