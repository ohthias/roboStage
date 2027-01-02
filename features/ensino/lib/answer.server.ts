import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { examAttempts, exams, quickscoutRateLimits, teamMembers, teams, users, type ExamAttemptRow, type ExamRow } from "@/db/schema";
import { hit, visitorKey } from "@/features/quickscout/lib/server/rate-limit";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { attemptDeadline, examPhase, feedbackFor, isOver, orderFor, parseCode, pct, toSeen, toStudentItems, weakThemes, type StudentItem } from "./exam-core";
import { submitAttempt } from "./exams.server";

/**
 * Lado do aluno. Nada aqui recebe id de prova solto: a referência é o código
 * (provas do professor) ou a participação na equipe. O que sai para o
 * navegador passa por `toStudentItems`, que não leva gabarito nem tema.
 */

export type ExamRef = { code: string } | { id: string };
type Identity = { userId: string; name: string } | { tokenHash: string; name: string | null } | null;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const cookieName = (examId: string) => `rs_prova_${examId.slice(0, 8)}`;
const COOKIE_DAYS = 30;

/* --------------------------------------------------- adivinhar código custa caro */

const WRONG_LIMIT = 20;
const WRONG_WINDOW = 600;
export const requestVisitor = async () => visitorKey(new Request("http://local", { headers: await headers() }));

async function tooManyWrong(key: string) {
  const start = new Date(Date.now() - (Date.now() % (WRONG_WINDOW * 1000)));
  const [row] = await db.select({ count: quickscoutRateLimits.count, start: quickscoutRateLimits.windowStart }).from(quickscoutRateLimits).where(eq(quickscoutRateLimits.key, key)).limit(1);
  return !!row && row.start >= start && row.count >= WRONG_LIMIT;
}
/**
 * Acha a prova pelo código. Só o erro conta no limite: uma turma inteira atrás
 * da mesma rede entra sem travar, e quem fica chutando é bloqueado.
 */
async function byCode(raw: string): Promise<ExamRow> {
  const key = `exam-code:${await requestVisitor()}`;
  if (await tooManyWrong(key)) throw new ValidationError("Muitos códigos errados. Espere 10 minutos e tente de novo.");
  const code = parseCode(raw);
  const [exam] = code ? await db.select().from(exams).where(and(eq(exams.code, code), eq(exams.status, "open"))).limit(1) : [];
  if (!exam) {
    await hit(key, WRONG_LIMIT, WRONG_WINDOW);
    throw new ValidationError("Código não encontrado. Confira com quem aplicou a prova: ele pode ter sido trocado ou encerrado.");
  }
  return exam;
}

/* ----------------------------------------------------------------- quem responde */

const nameOf = async (userId: string) => (await db.select({ name: users.name }).from(users).where(eq(users.id, userId)).limit(1))[0]?.name ?? "Sem nome";

async function identify(exam: ExamRow): Promise<Identity> {
  const { userId } = await auth();
  if (userId) {
    await requireAuthenticatedUser();
    return { userId, name: await nameOf(userId) };
  }
  if (exam.requireLogin) return null;
  const token = (await cookies()).get(cookieName(exam.id))?.value;
  return token ? { tokenHash: hash(token), name: null } : null;
}
const whose = (me: NonNullable<Identity>) => ("userId" in me ? eq(examAttempts.userId, me.userId) : eq(examAttempts.tokenHash, me.tokenHash));
const attemptsBy = (exam: ExamRow, me: Identity) =>
  me ? db.select().from(examAttempts).where(and(eq(examAttempts.examId, exam.id), whose(me))).orderBy(asc(examAttempts.number)) : Promise.resolve([] as ExamAttemptRow[]);

/**
 * Por código: qualquer pessoa, enquanto a prova estiver aberta. Por id: quem é
 * da equipe ou já tem tentativa (na conta ou neste aparelho). Assim quem entrou
 * continua e vê o resultado mesmo que o autor troque o código ou encerre.
 */
export async function findExam(ref: ExamRef): Promise<ExamRow> {
  if ("code" in ref) return byCode(ref.code);
  const [exam] = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ref.id) ? await db.select().from(exams).where(and(eq(exams.id, ref.id), inArray(exams.status, ["open", "closed"]))).limit(1) : [];
  if (exam) {
    const me = await identify(exam);
    if (exam.teamId) {
      // Prova de equipe: quem saiu da equipe perde o acesso.
      if (me && "userId" in me) {
        const [member] = await db.select({ id: teamMembers.userId }).from(teamMembers).where(and(eq(teamMembers.teamId, exam.teamId), eq(teamMembers.userId, me.userId))).limit(1);
        if (member) return exam;
      }
    } else if ((await attemptsBy(exam, me)).length) return exam;
  }
  throw new ValidationError("Prova não encontrada neste aparelho. Entre com o código de novo.");
}

/* ---------------------------------------------------------------------- estado */

export type ReviewItem = { statement: string; code?: string; options: string[]; picked: number | null; correct: number; explanation: string; theme: string };
export type StudentState = {
  exam: { id: string; title: string; description: string | null; kind: "prova" | "simulado"; phase: "agendada" | "aberta" | "encerrada"; by: string; team: boolean; questions: number; durationMinutes: number | null; maxAttempts: number; requireLogin: boolean; opensAt: string | null; closesAt: string | null; reveal: ExamRow["reveal"] };
  /** Quem está respondendo; `account` diz se é a conta ou só um nome digitado. */
  me: { name: string; account: boolean } | null;
  needsLogin: boolean;
  running: { id: string; number: number; items: StudentItem[]; answers: Record<string, number>; deadline: string | null; now: string } | null;
  done: { id: string; number: number; submittedAt: string; score: { correct: number; total: number; pct: number; weak: string[] } | null; review: ReviewItem[] | null }[];
  canStart: boolean;
};

export async function studentState(exam: ExamRow): Promise<StudentState> {
  const now = new Date();
  const me = await identify(exam);
  let attempts = await attemptsBy(exam, me);
  const late = attempts.find((a) => !a.submittedAt && (exam.status === "closed" || isOver(attemptDeadline(exam, a.startedAt), now)));
  if (late) {
    await submitAttempt(exam, late, now);
    attempts = await attemptsBy(exam, me);
  }
  const phase = examPhase(exam, now) as "agendada" | "aberta" | "encerrada";
  const open = attempts.find((a) => !a.submittedAt);
  const sent = attempts.filter((a) => a.submittedAt);
  const fb = feedbackFor(exam, sent.length, now);
  const [owner] = exam.teamId
    ? await db.select({ name: teams.name }).from(teams).where(eq(teams.id, exam.teamId)).limit(1)
    : await db.select({ name: users.name }).from(users).where(eq(users.id, exam.userId!)).limit(1);
  const guest = attempts.at(-1)?.guestName ?? null;
  return {
    exam: {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      kind: exam.kind,
      phase,
      by: owner?.name ?? "RoboStage",
      team: !!exam.teamId,
      questions: exam.items.length,
      durationMinutes: exam.durationMinutes,
      maxAttempts: exam.maxAttempts,
      requireLogin: exam.requireLogin,
      opensAt: exam.opensAt?.toISOString() ?? null,
      closesAt: exam.closesAt?.toISOString() ?? null,
      reveal: exam.reveal,
    },
    me: me && ("userId" in me || guest) ? { name: me.name ?? guest!, account: "userId" in me } : null,
    needsLogin: exam.requireLogin && !me,
    running: open
      ? {
          id: open.id,
          number: open.number,
          items: toStudentItems(exam.items, exam, open.id),
          answers: toSeen(exam.items, exam, open.id, open.answers),
          deadline: attemptDeadline(exam, open.startedAt)?.toISOString() ?? null,
          now: now.toISOString(),
        }
      : null,
    done: sent.map((a) => ({
      id: a.id,
      number: a.number,
      submittedAt: a.submittedAt!.toISOString(),
      score: fb.score ? { correct: a.correct ?? 0, total: a.total ?? 0, pct: pct(a.correct ?? 0, a.total ?? 0), weak: weakThemes(a.byTheme ?? []).map((t) => t.theme) } : null,
      review: fb.key
        ? orderFor(exam.items, exam, a.id).map(({ item, options }) => {
            const picked = options.indexOf(a.answers[item.id]);
            return { statement: item.statement, ...(item.code ? { code: item.code } : {}), options: options.map((o) => item.options[o]), picked: picked < 0 ? null : picked, correct: options.indexOf(item.correct), explanation: item.explanation, theme: item.theme };
          })
        : null,
    })),
    canStart: phase === "aberta" && !open && sent.length < exam.maxAttempts && !(exam.requireLogin && !me),
  };
}

/* ------------------------------------------------------------------ responder */

/** Começa (ou retoma) a tentativa. `another` = outro aluno no mesmo aparelho. */
export async function startAttempt(exam: ExamRow, guestName: string | null, another = false) {
  const now = new Date();
  if (examPhase(exam, now) !== "aberta") throw new ValidationError(examPhase(exam, now) === "agendada" ? "Esta prova ainda não abriu." : "Esta prova já foi encerrada.");
  let me = await identify(exam);
  if (!me && exam.requireLogin) throw new ValidationError("Esta prova pede login.");
  if (!me || (another && "tokenHash" in me)) {
    if (!guestName) throw new ValidationError("Escreva seu nome.");
    // Uma rede de escola inteira cabe aqui; um robô criando tentativas, não.
    if (!(await hit(`exam-start:${await requestVisitor()}`, 200, 600)).ok) throw new ValidationError("Muitas entradas seguidas nesta rede. Espere alguns minutos.");
    const token = randomBytes(24).toString("base64url");
    (await cookies()).set(cookieName(exam.id), token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: COOKIE_DAYS * 86_400 });
    me = { tokenHash: hash(token), name: guestName };
  }
  const attempts = await attemptsBy(exam, me);
  const open = attempts.find((a) => !a.submittedAt);
  if (open && !isOver(attemptDeadline(exam, open.startedAt), now)) return;
  if (open) await submitAttempt(exam, open, now);
  if (attempts.length >= exam.maxAttempts) throw new ValidationError("Você já usou todas as tentativas.");
  await db
    .insert(examAttempts)
    .values({ examId: exam.id, number: attempts.length + 1, ...("userId" in me ? { userId: me.userId } : { tokenHash: me.tokenHash, guestName: me.name ?? attempts.at(-1)?.guestName ?? guestName }) })
    // Duplo clique: o índice único garante uma tentativa só, e a próxima leitura retoma a que ficou.
    .onConflictDoNothing();
}

export async function ownAttempt(exam: ExamRow, attemptId: string): Promise<ExamAttemptRow> {
  const me = await identify(exam);
  const found = (await attemptsBy(exam, me)).find((a) => a.id === attemptId);
  if (!found) throw new ValidationError("Não achamos sua tentativa neste aparelho.");
  return found;
}

/** Junta as respostas novas às salvas, numa operação só no banco (duas abas não se apagam). */
export async function mergeAnswers(attemptId: string, patch: Record<string, number | null>) {
  if (!Object.keys(patch).length) return;
  await db
    .update(examAttempts)
    .set({ answers: sql`jsonb_strip_nulls(${examAttempts.answers} || ${JSON.stringify(patch)}::jsonb)` })
    .where(and(eq(examAttempts.id, attemptId), isNull(examAttempts.submittedAt)));
}

/* --------------------------------------------------------------- minhas provas */

export type MyExam = { id: string; title: string; kind: "prova" | "simulado"; by: string; phase: "agendada" | "aberta" | "encerrada"; opensAt: string | null; closesAt: string | null; state: "nova" | "andamento" | "entregue" | "perdida"; score: number | null; submittedAt: string | null };

/** Provas das equipes da pessoa e as que ela já respondeu com login. */
export async function myExams(): Promise<MyExam[]> {
  const userId = await requireAuthenticatedUser();
  const now = new Date();
  const myTeams = (await db.select({ id: teamMembers.teamId }).from(teamMembers).where(eq(teamMembers.userId, userId))).map((t) => t.id);
  const mine = await db.select().from(examAttempts).where(eq(examAttempts.userId, userId)).orderBy(asc(examAttempts.number));
  const ids = [...new Set(mine.map((a) => a.examId))];
  if (!myTeams.length && !ids.length) return [];
  const rows = await db
    .select({ exam: exams, team: teams.name, author: users.name })
    .from(exams)
    .leftJoin(teams, eq(teams.id, exams.teamId))
    .leftJoin(users, eq(users.id, exams.userId))
    .where(and(inArray(exams.status, ["open", "closed"]), or(myTeams.length ? inArray(exams.teamId, myTeams) : undefined, ids.length ? inArray(exams.id, ids) : undefined)))
    .orderBy(desc(exams.publishedAt))
    .limit(100);
  return rows
    // Saiu da equipe: a prova da equipe some da lista.
    .filter(({ exam }) => !exam.teamId || myTeams.includes(exam.teamId))
    .map(({ exam, team, author }) => {
      const attempts = mine.filter((a) => a.examId === exam.id);
      const over = (a: ExamAttemptRow) => exam.status === "closed" || isOver(attemptDeadline(exam, a.startedAt), now);
      const sent = attempts.filter((a) => a.submittedAt);
      const running = attempts.some((a) => !a.submittedAt && !over(a));
      const phase = examPhase(exam, now) as MyExam["phase"];
      const best = sent.length && feedbackFor(exam, sent.length, now).score ? Math.max(...sent.map((a) => pct(a.correct ?? 0, a.total ?? 0))) : null;
      return {
        id: exam.id,
        title: exam.title,
        kind: exam.kind,
        by: team ?? author ?? "RoboStage",
        phase,
        opensAt: exam.opensAt?.toISOString() ?? null,
        closesAt: exam.closesAt?.toISOString() ?? null,
        state: running ? "andamento" : attempts.length ? "entregue" : phase === "encerrada" ? "perdida" : "nova",
        score: best,
        submittedAt: sent.at(-1)?.submittedAt?.toISOString() ?? null,
      };
    });
}
