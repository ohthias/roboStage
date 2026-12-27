import "server-only";

import { randomInt } from "node:crypto";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { examAttempts, examQuestions, exams, teamMembers, users, type ExamAttemptRow, type ExamKind, type ExamRow } from "@/db/schema";
import { getAccountAccess } from "@/features/account/lib/capabilities.server";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { StagebookAuthError, resolveStagebookScope, type StagebookScope } from "@/features/stagebook/lib/scope";
import { roleCan } from "@/features/stagebook/lib/team-permissions";
import { requireUuid } from "@/features/stagebook/lib/validation";
import { attemptDeadline, examPhase, grade, isOver, makeCode, pct, questionStats, sumThemes, weakThemes, type ExamPhase } from "./exam-core";

/**
 * Lado do autor. Duas portas separadas, e nenhuma olha a persona para dar
 * acesso a DADOS:
 *  - `managed*`: a prova é do espaço ativo e, na equipe, a pessoa é técnico ou
 *    mentor. Basta para encerrar, ver resultados e exportar.
 *  - criar e editar pedem também a capacidade `exams.create` (nas actions).
 */

export const managesExams = (scope: StagebookScope) => scope.type === "personal" || roleCan(scope.role, "exam.manage");

export async function managerScope(): Promise<StagebookScope> {
  const scope = await resolveStagebookScope();
  requireCapability(scope, "exam.manage");
  return scope;
}

const examScope = (scope: StagebookScope) => scopeWhere(scope, { userId: exams.userId, teamId: exams.teamId });

/** A prova, se for do espaço e a pessoa puder ver os resultados dela. */
export async function findManagedExam(scope: StagebookScope, id: string): Promise<ExamRow | null> {
  if (!managesExams(scope)) return null;
  const [row] = await db.select().from(exams).where(and(eq(exams.id, requireUuid(id, "prova")), examScope(scope))).limit(1);
  return row ?? null;
}
export async function requireManagedExam(scope: StagebookScope, id: string): Promise<ExamRow> {
  requireCapability(scope, "exam.manage");
  const row = await findManagedExam(scope, id);
  if (!row) throw new StagebookAuthError("Prova não encontrada neste espaço.");
  return row;
}

export async function canCreateExams(scope: StagebookScope) {
  return managesExams(scope) && (await getAccountAccess(scope.userId)).capabilities["exams.create"];
}

export type ExamListItem = {
  id: string;
  kind: ExamKind;
  title: string;
  phase: ExamPhase;
  code: string | null;
  questions: number;
  answered: number;
  running: number;
  closesAt: string | null;
  updatedAt: string;
};

export async function listExams(scope: StagebookScope, kind?: ExamKind, limit = 200): Promise<ExamListItem[]> {
  if (!managesExams(scope)) return [];
  const now = new Date();
  const rows = await db
    .select({
      id: exams.id,
      kind: exams.kind,
      title: exams.title,
      status: exams.status,
      code: exams.code,
      opensAt: exams.opensAt,
      closesAt: exams.closesAt,
      updatedAt: exams.updatedAt,
      questions: sql<number>`jsonb_array_length(${exams.items})`.mapWith(Number),
      answered: sql<number>`count(${examAttempts.submittedAt})`.mapWith(Number),
      all: count(examAttempts.id),
    })
    .from(exams)
    .leftJoin(examAttempts, eq(examAttempts.examId, exams.id))
    .where(and(examScope(scope), kind ? eq(exams.kind, kind) : undefined))
    .groupBy(exams.id)
    .orderBy(desc(exams.updatedAt))
    .limit(limit);
  return rows.map(({ all, status, opensAt, closesAt, updatedAt, ...r }) => ({
    ...r,
    phase: examPhase({ status, opensAt, closesAt }, now),
    running: all - r.answered,
    closesAt: closesAt?.toISOString() ?? null,
    updatedAt: updatedAt.toISOString(),
  }));
}

/** Código que ainda não existe. O índice único do banco é a garantia final. */
export async function freshCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = makeCode((max) => randomInt(max));
    const [taken] = await db.select({ id: exams.id }).from(exams).where(eq(exams.code, code)).limit(1);
    if (!taken) return code;
  }
  throw new Error("sem código livre");
}

/* ------------------------------------------------------------------ correção */

/** Entrega a tentativa e guarda a nota. Duas chamadas ao mesmo tempo: só a primeira grava. */
export async function submitAttempt(exam: ExamRow, attempt: Pick<ExamAttemptRow, "id" | "startedAt">, now: Date) {
  const deadline = attemptDeadline(exam, attempt.startedAt);
  // As respostas são relidas do banco: a última pode ter chegado agora há pouco.
  const [current] = await db.select({ answers: examAttempts.answers }).from(examAttempts).where(eq(examAttempts.id, attempt.id)).limit(1);
  const result = grade(exam.items, current?.answers ?? {});
  const end = deadline && deadline < now ? deadline : now;
  await db
    .update(examAttempts)
    .set({ ...result, submittedAt: end < attempt.startedAt ? now : end })
    .where(and(eq(examAttempts.id, attempt.id), isNull(examAttempts.submittedAt)));
}

/** Entrega o que ficou aberto depois do tempo (aluno que fechou a aba, prova encerrada). */
export async function closeOverdue(exam: ExamRow, now = new Date()) {
  const ended = examPhase(exam, now) === "encerrada";
  const open = await db.select({ id: examAttempts.id, startedAt: examAttempts.startedAt }).from(examAttempts).where(and(eq(examAttempts.examId, exam.id), isNull(examAttempts.submittedAt)));
  for (const a of open) if (exam.status === "closed" || (ended && isOver(exam.closesAt, now)) || isOver(attemptDeadline(exam, a.startedAt), now)) await submitAttempt(exam, a, now);
}

/* ----------------------------------------------------------------- resultados */

export type ExamResults = {
  people: {
    key: string;
    attemptId: string;
    name: string;
    guest: boolean;
    attempts: number;
    correct: number;
    total: number;
    pct: number;
    submittedAt: string;
    minutes: number;
    byTheme: { theme: string; correct: number; total: number }[];
    answers: Record<string, number>;
  }[];
  running: number;
  average: number | null;
  themes: { theme: string; correct: number; total: number }[];
  weak: { theme: string; correct: number; total: number }[];
  questions: ReturnType<typeof questionStats>;
  /** Prova de equipe: quem ainda não entregou. */
  missing: string[];
};

/** Chame só com uma prova vinda de `findManagedExam`/`requireManagedExam`. */
export async function examResults(exam: ExamRow): Promise<ExamResults> {
  await closeOverdue(exam);
  const rows = await db
    .select({ a: examAttempts, name: users.name })
    .from(examAttempts)
    .leftJoin(users, eq(users.id, examAttempts.userId))
    .where(eq(examAttempts.examId, exam.id))
    .orderBy(asc(examAttempts.startedAt));
  const best = new Map<string, { row: (typeof rows)[number]; attempts: number }>();
  let running = 0;
  for (const row of rows) {
    if (!row.a.submittedAt) {
      running++;
      continue;
    }
    const key = row.a.userId ?? row.a.tokenHash!;
    const cur = best.get(key);
    best.set(key, { row: cur && (cur.row.a.correct ?? 0) >= (row.a.correct ?? 0) ? cur.row : row, attempts: (cur?.attempts ?? 0) + 1 });
  }
  const people = [...best.values()]
    .map(({ row: { a, name }, attempts }) => ({
      // O hash do código do aluno não sai do servidor: a tentativa basta como chave.
      key: a.id,
      attemptId: a.id,
      name: name ?? a.guestName ?? "Sem nome",
      guest: !a.userId,
      attempts,
      correct: a.correct ?? 0,
      total: a.total ?? 0,
      pct: pct(a.correct ?? 0, a.total ?? 0),
      submittedAt: a.submittedAt!.toISOString(),
      minutes: Math.max(0, Math.round((a.submittedAt!.getTime() - a.startedAt.getTime()) / 60_000)),
      byTheme: a.byTheme ?? [],
      answers: a.answers,
    }))
    .sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
  const themes = sumThemes(people.map((p) => p.byTheme));
  const done = new Set(rows.filter((r) => r.a.submittedAt).map((r) => r.a.userId));
  const members = exam.teamId
    ? await db
        .select({ id: users.id, name: users.name })
        .from(teamMembers)
        .innerJoin(users, eq(users.id, teamMembers.userId))
        .where(and(eq(teamMembers.teamId, exam.teamId), inArray(teamMembers.role, ["competidor", "colaborador"])))
    : [];
  return {
    people,
    running,
    average: people.length ? Math.round(people.reduce((s, p) => s + p.pct, 0) / people.length) : null,
    themes,
    weak: weakThemes(themes),
    questions: questionStats(exam.items, people.map((p) => p.answers)),
    missing: members.filter((m) => !done.has(m.id)).map((m) => m.name ?? "Sem nome"),
  };
}

/* ------------------------------------------------------------ resumo da home */

export async function teachingOverview(scope: StagebookScope) {
  const all = await listExams(scope, undefined, 60);
  const ids = all.map((e) => e.id);
  const recent = ids.length
    ? await db
        .select({ id: examAttempts.id, examId: examAttempts.examId, title: exams.title, name: users.name, guest: examAttempts.guestName, correct: examAttempts.correct, total: examAttempts.total, at: examAttempts.submittedAt })
        .from(examAttempts)
        .innerJoin(exams, eq(exams.id, examAttempts.examId))
        .leftJoin(users, eq(users.id, examAttempts.userId))
        .where(and(inArray(examAttempts.examId, ids), isNotNull(examAttempts.submittedAt)))
        .orderBy(desc(examAttempts.submittedAt))
        .limit(5)
    : [];
  // Questões mais erradas da última prova com respostas.
  const last = recent[0] ? await findManagedExam(scope, recent[0].examId) : null;
  const stats = last ? (await examResults(last)).questions : [];
  const hardest = last
    ? last.items
        .map((item, i) => ({ statement: item.statement, wrong: stats[i].answered - stats[i].correct, answered: stats[i].answered }))
        .filter((x) => x.wrong > 0)
        .sort((a, b) => b.wrong / b.answered - a.wrong / a.answered)
        .slice(0, 3)
    : [];
  return {
    open: all.filter((e) => e.phase === "aberta" || e.phase === "agendada").slice(0, 4),
    recent: recent.map((r) => ({ id: r.id, examId: r.examId, title: r.title, name: r.name ?? r.guest ?? "Sem nome", pct: pct(r.correct ?? 0, r.total ?? 0), at: r.at!.toISOString() })),
    hardest: last ? { examId: last.id, title: last.title, items: hardest } : null,
  };
}

/* ------------------------------------------------------------ questões próprias */

export async function listQuestions(scope: StagebookScope, { q = "", theme = "", limit = 200 } = {}) {
  if (!managesExams(scope)) return [];
  return db
    .select()
    .from(examQuestions)
    .where(
      and(
        scopeWhere(scope, { userId: examQuestions.userId, teamId: examQuestions.teamId }),
        theme ? eq(examQuestions.theme, theme) : undefined,
        q ? sql`${examQuestions.statement} ilike ${`%${q.slice(0, 80).replace(/[%_\\]/g, (c) => `\\${c}`)}%`}` : undefined,
      ),
    )
    .orderBy(desc(examQuestions.updatedAt))
    .limit(limit);
}
export async function findQuestion(scope: StagebookScope, id: string) {
  if (!managesExams(scope)) return null;
  const [row] = await db
    .select()
    .from(examQuestions)
    .where(and(eq(examQuestions.id, requireUuid(id, "questão")), scopeWhere(scope, { userId: examQuestions.userId, teamId: examQuestions.teamId })))
    .limit(1);
  return row ?? null;
}
