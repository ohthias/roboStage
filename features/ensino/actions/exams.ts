"use server";

import { limitAction } from "@/lib/security/limits";
import { revalidatePath } from "next/cache";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { boardCards, boardColumns, boards, calendarEvents, examAttempts, examQuestions, exams, folders, teamMembers, trainingSessions, type ExamItem, type ExamKind, type ExamReveal, type ExamRow } from "@/db/schema";
import { requireAccountCapability } from "@/features/account/lib/capabilities.server";
import { createLink } from "@/features/engrena/connections/lib/links.server";
import { notifyUsers } from "@/features/stagebook/lib/notify-internal";
import { requireCapability, scopeWhere } from "@/features/stagebook/lib/permissions";
import { nextPosition } from "@/features/stagebook/lib/position";
import { scopeOwnership, type StagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, cleanText, optionalDate, optionalText, requireOneOf, requireText, requireUuid } from "@/features/stagebook/lib/validation";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { runAction } from "@/lib/action-result";
import { randomInt } from "node:crypto";
import { bankById, drawBank, filterBank, fromBank, fromMock, fromQuestion } from "../lib/bank";
import { MAX_IMPORT, MAX_ITEMS, REVEALS, cleanQuestion, examPhase, pct, publishProblems, questionProblem, toCsv, weakThemes, type QuestionInput } from "../lib/exam-core";
import { modelById } from "../lib/exam-models";
import { closeOverdue, examResults, findQuestion, freshCode, listQuestions, managerScope, requireManagedExam } from "../lib/exams.server";

const PATH = "/dashboard/ensino";
const refresh = () => {
  revalidatePath(PATH, "layout");
  revalidatePath("/dashboard/minhas-provas", "layout");
};

/** Criar e editar: cargo na equipe E recurso ligado no tipo de conta. As duas precisam permitir. */
async function creatorScope(): Promise<StagebookScope> {
  const scope = await managerScope();
  await requireAccountCapability(scope.userId, "exams.create");
  return scope;
}

/* --------------------------------------------------------------------- criar */

export async function createExam(input: { kind?: ExamKind; model?: string; mock?: string; title?: string; questions?: unknown } = {}) {
  return runAction(async () => {
    const scope = await creatorScope();
    await limitAction("createExam", scope.userId);
    const model = modelById(input.model);
    if (input.model && !model) throw new ValidationError("Modelo não encontrado.");
    const kind = model?.kind ?? (input.kind === "simulado" ? "simulado" : "prova");
    const seed = randomInt(2 ** 31);
    const items: ExamItem[] = model
      ? [
          ...model.own.map((q) => fromQuestion(q)),
          ...(model.draw ? model.draw.levels.flatMap((level, i, all) => drawBank({ level, theme: model.draw!.theme }, Math.floor(model.draw!.count / all.length) + (i < model.draw!.count % all.length ? 1 : 0), new Set(), seed + i)) : []),
        ]
      : input.mock
        ? fromMock(input.mock)
        : input.questions === undefined
          ? []
          : importable(input.questions, MAX_ITEMS).map((q) => fromQuestion(q));
    const [row] = await db
      .insert(exams)
      .values({
        ...scopeOwnership(scope),
        createdBy: scope.userId,
        kind,
        title: (model?.title ?? cleanText(input.title, { maxLength: 160 })) || (kind === "simulado" ? "Novo simulado" : "Nova prova"),
        items,
        durationMinutes: model ? model.durationMinutes : null,
        maxAttempts: kind === "simulado" ? 3 : 1,
        requireLogin: scope.type === "team",
      })
      .returning({ id: exams.id });
    refresh();
    return row;
  });
}

export async function duplicateExam(id: string) {
  return runAction(async () => {
    const scope = await creatorScope();
    await limitAction("createExam", scope.userId);
    const e = await requireManagedExam(scope, id);
    const [row] = await db
      .insert(exams)
      .values({
        ...scopeOwnership(scope),
        createdBy: scope.userId,
        kind: e.kind,
        title: `${e.title} (cópia)`.slice(0, 160),
        description: e.description,
        items: e.items,
        requireLogin: e.requireLogin,
        durationMinutes: e.durationMinutes,
        maxAttempts: e.maxAttempts,
        shuffleQuestions: e.shuffleQuestions,
        shuffleOptions: e.shuffleOptions,
        reveal: e.reveal,
        folderId: e.folderId,
        milestoneId: e.milestoneId,
      })
      .returning({ id: exams.id });
    refresh();
    return row;
  });
}

/* -------------------------------------------------------------------- editar */

export type ExamSettings = {
  title: string;
  description: string;
  durationMinutes: number | null;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  reveal: ExamReveal;
  requireLogin: boolean;
  opensAt: string | null;
  closesAt: string | null;
  folderId: string | null;
};

const whole = (v: unknown, min: number, max: number, label: string) => {
  if (!Number.isInteger(v) || (v as number) < min || (v as number) > max) throw new ValidationError(`${label}: use um número de ${min} a ${max}.`);
  return v as number;
};

async function folderIn(scope: StagebookScope, id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const [f] = await db.select({ id: folders.id }).from(folders).where(and(eq(folders.id, requireUuid(id, "pasta")), scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId }))).limit(1);
  if (!f) throw new ValidationError("Pasta inválida.");
  return f.id;
}

async function cleanSettings(scope: StagebookScope, raw: ExamSettings) {
  const opensAt = optionalDate(raw.opensAt);
  const closesAt = optionalDate(raw.closesAt);
  if (opensAt && closesAt && closesAt <= opensAt) throw new ValidationError("O encerramento precisa ser depois da abertura.");
  const folderId = await folderIn(scope, raw.folderId);
  return {
    title: requireText(raw.title, "o título", { maxLength: 160 }),
    description: optionalText(raw.description, 2000),
    durationMinutes: raw.durationMinutes === null ? null : whole(raw.durationMinutes, 1, 480, "Duração em minutos"),
    maxAttempts: whole(raw.maxAttempts, 1, 20, "Tentativas"),
    shuffleQuestions: raw.shuffleQuestions === true,
    shuffleOptions: raw.shuffleOptions === true,
    reveal: requireOneOf(raw.reveal, REVEALS.map((r) => r.id), "Momento do gabarito"),
    // Equipe é sempre com login, não importa o que vier do navegador.
    requireLogin: scope.type === "team" || raw.requireLogin === true,
    opensAt,
    closesAt,
    folderId,
  };
}

const attemptsOf = async (examId: string) => (await db.select({ n: count() }).from(examAttempts).where(eq(examAttempts.examId, examId)))[0].n;

/** Salva configurações e, em rascunho, as questões. */
export async function saveExam(id: string, input: { settings: ExamSettings; items?: unknown }) {
  return runAction(async () => {
    const scope = await creatorScope();
    const exam = await requireManagedExam(scope, id);
    if (exam.status === "closed") throw new ValidationError("Esta prova já foi encerrada. Duplique para usar de novo.");
    const settings = await cleanSettings(scope, input.settings);
    let items: ExamItem[] | undefined;
    if (exam.status === "draft") {
      items = await cleanItems(scope, exam, input.items);
    } else {
      // Já aberta: a ordem das questões, das alternativas e o login valem para quem começou.
      if ((await attemptsOf(exam.id)) > 0) {
        settings.shuffleQuestions = exam.shuffleQuestions;
        settings.shuffleOptions = exam.shuffleOptions;
        settings.requireLogin = exam.requireLogin;
      }
      const problems = publishProblems({ ...exam, ...settings }, new Date());
      if (problems.length) throw new ValidationError(problems.join(" "));
    await limitAction("publish", scope.userId);
    }
    await db.update(exams).set({ ...settings, ...(items ? { items } : {}), updatedAt: new Date() }).where(eq(exams.id, exam.id));
    refresh();
  });
}

/** Questões do banco são relidas do servidor; as escritas à mão passam pela limpeza. */
async function cleanItems(scope: StagebookScope, exam: ExamRow, raw: unknown): Promise<ExamItem[]> {
  if (!Array.isArray(raw)) return exam.items;
  if (raw.length > MAX_ITEMS) throw new ValidationError(`Use até ${MAX_ITEMS} questões.`);
  const seen = new Set<string>();
  return raw.map((r) => {
    const o = (r && typeof r === "object" ? r : {}) as Partial<ExamItem>;
    const bank = typeof o.bank === "string" ? bankById(o.bank) : null;
    const id = typeof o.id === "string" && /^[a-z0-9]{6,16}$/.test(o.id) && !seen.has(o.id) ? o.id : fromQuestion(cleanQuestion(o)).id;
    seen.add(id);
    if (bank) return { ...fromBank(bank), id };
    const question = typeof o.question === "string" && /^[0-9a-f-]{36}$/i.test(o.question) ? { question: o.question } : {};
    return { ...cleanQuestion(o), id, ...question };
  });
}

/* ------------------------------------------------------------ abrir e encerrar */

export async function publishExam(id: string) {
  return runAction(async () => {
    const scope = await creatorScope();
    const exam = await requireManagedExam(scope, id);
    if (exam.status !== "draft") throw new ValidationError("Esta prova já foi aberta.");
    const now = new Date();
    const problems = publishProblems(exam, now);
    if (problems.length) throw new ValidationError(problems.join(" "));
    const code = exam.teamId ? null : await freshCode();
    const [opened] = await db
      .update(exams)
      .set({ status: "open", code, publishedAt: now, updatedAt: now })
      .where(and(eq(exams.id, exam.id), eq(exams.status, "draft")))
      .returning({ id: exams.id });
    if (opened && exam.teamId) {
      const members = await db.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, exam.teamId));
      await notifyUsers(
        members.map((m) => m.id).filter((m) => m !== scope.userId),
        { type: "exam", title: `${exam.kind === "simulado" ? "Simulado" : "Prova"} da equipe: ${exam.title}`, message: exam.opensAt && exam.opensAt > now ? "Está agendada. Veja quando abre." : "Já dá para responder.", data: { href: `/dashboard/minhas-provas/${exam.id}` } },
      );
    }
    if (opened) await recordAccountEvent(scope.userId, "published", { what: "a prova", name: exam.title });
    refresh();
    return { code };
  });
}

/** Volta para rascunho só enquanto ninguém começou. */
export async function unpublishExam(id: string) {
  return runAction(async () => {
    const exam = await requireManagedExam(await creatorScope(), id);
    if (exam.status !== "open") return;
    if (await attemptsOf(exam.id)) throw new ValidationError("Alguém já começou. Encerre a prova ou duplique para mudar as questões.");
    await db.update(exams).set({ status: "draft", code: null, updatedAt: new Date() }).where(eq(exams.id, exam.id));
    refresh();
  });
}

/**
 * Encerra agora: o código para de valer e quem estava respondendo é corrigido
 * com o que já marcou. Continua disponível para o autor que perdeu a criação.
 */
export async function closeExam(id: string) {
  return runAction(async () => {
    const exam = await requireManagedExam(await managerScope(), id);
    if (exam.status !== "open") throw new ValidationError("Só dá para encerrar uma prova aberta.");
    const now = new Date();
    const closesAt = exam.closesAt && exam.closesAt < now ? exam.closesAt : now;
    const [closed] = await db.update(exams).set({ status: "closed", code: null, closesAt, closedAt: now, updatedAt: now }).where(eq(exams.id, exam.id)).returning();
    await closeOverdue(closed, now);
    refresh();
  });
}

/** Troca o código (vazou, turma nova). Quem já entrou continua. Também vale para quem perdeu a criação. */
export async function rotateCode(id: string) {
  return runAction(async () => {
    const exam = await requireManagedExam(await managerScope(), id);
    if (exam.status !== "open" || exam.teamId) throw new ValidationError("Esta prova não usa código.");
    const code = await freshCode();
    await db.update(exams).set({ code, updatedAt: new Date() }).where(eq(exams.id, exam.id));
    refresh();
    return { code };
  });
}

export async function deleteExam(id: string) {
  return runAction(async () => {
    const exam = await requireManagedExam(await managerScope(), id);
    await db.delete(exams).where(eq(exams.id, exam.id));
    refresh();
  });
}

/* ----------------------------------------------------------------- resultados */

/** Apaga a tentativa de um aluno (entrou com o nome errado, pediu exclusão). */
export async function deleteAttempt(examId: string, attemptId: string) {
  return runAction(async () => {
    const exam = await requireManagedExam(await managerScope(), examId);
    await db.delete(examAttempts).where(and(eq(examAttempts.id, requireUuid(attemptId, "tentativa")), eq(examAttempts.examId, exam.id)));
    refresh();
  });
}

const LETTERS = "ABCDE";
export async function exportResults(id: string) {
  return runAction(async () => {
    const scope = await managerScope();
    const exam = await requireManagedExam(scope, id);
    const r = await examResults(exam);
    const themes = r.themes.map((t) => t.theme);
    const header = ["Nome", "Acertos", "Questões", "Nota (%)", "Tentativas", "Minutos", "Entregue em", ...themes.map((t) => `${t} (%)`), ...exam.items.map((_, i) => `Q${i + 1}`)];
    const rows = r.people.map((p) => [
      p.name,
      p.correct,
      p.total,
      p.pct,
      p.attempts,
      p.minutes,
      new Date(p.submittedAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      ...themes.map((t) => {
        const x = p.byTheme.find((b) => b.theme === t);
        return x ? pct(x.correct, x.total) : null;
      }),
      ...exam.items.map((it) => (p.answers[it.id] === undefined ? "" : `${LETTERS[p.answers[it.id]]}${p.answers[it.id] === it.correct ? "" : " (errou)"}`)),
    ]);
    const key = ["Gabarito", ...Array(6 + themes.length).fill(null), ...exam.items.map((it) => LETTERS[it.correct])];
    await recordAccountEvent(scope.userId, "exported", { what: `os resultados de “${exam.title}”` });
    return { csv: toCsv([header, key, ...rows]) };
  });
}

/** Ponto fraco → tarefa num quadro do mesmo espaço. Vai o tema e a média da turma, sem nome de aluno. */
export async function createReviewTask(id: string, theme: string, boardId: string) {
  return runAction(async () => {
    const scope = await managerScope();
    requireCapability(scope, "tool.create");
    const exam = await requireManagedExam(scope, id);
    const t = weakThemes((await examResults(exam)).themes).find((x) => x.theme === theme);
    if (!t) throw new ValidationError("Este tema não está entre os que precisam de revisão.");
    const [board] = await db.select({ id: boards.id }).from(boards).where(and(eq(boards.id, requireUuid(boardId, "quadro")), scopeWhere(scope, { userId: boards.userId, teamId: boards.teamId }))).limit(1);
    if (!board) throw new ValidationError("Quadro não encontrado neste espaço.");
    const [column] = await db.select({ id: boardColumns.id }).from(boardColumns).where(eq(boardColumns.boardId, board.id)).orderBy(boardColumns.position).limit(1);
    if (!column) throw new ValidationError("Este quadro ainda não tem colunas.");
    const cards = await db.select({ position: boardCards.position }).from(boardCards).where(eq(boardCards.columnId, column.id));
    const [card] = await db
      .insert(boardCards)
      .values({ boardId: board.id, columnId: column.id, title: `Revisar ${t.theme}`, description: `A turma acertou ${pct(t.correct, t.total)}% de ${t.theme} em “${exam.title}”.`, createdBy: scope.userId, position: nextPosition(cards.map((c) => c.position)) })
      .returning({ id: boardCards.id });
    await createLink(scope, { sourceKind: "card", sourceId: card.id, targetKind: exam.kind === "simulado" ? "mock" : "exam", targetId: exam.id });
    revalidatePath("/dashboard/kanban", "layout");
    return { href: `/dashboard/kanban/${board.id}` };
  });
}

/* ----------------------------------------------------------- treino ou evento */

/** Marca a prova para um treino (coluna própria) ou evento (vínculo da Trama, que aparece no evento). */
export async function scheduleExam(id: string, target: { sessionId?: string | null; eventId?: string }) {
  return runAction(async () => {
    const scope = await creatorScope();
    const exam = await requireManagedExam(scope, id);
    if (target.eventId) {
      const [event] = await db.select({ id: calendarEvents.id }).from(calendarEvents).where(and(eq(calendarEvents.id, requireUuid(target.eventId, "evento")), scopeWhere(scope, { userId: calendarEvents.userId, teamId: calendarEvents.teamId }))).limit(1);
      if (!event) throw new ValidationError("Evento não encontrado neste espaço.");
      await createLink(scope, { sourceKind: "event", sourceId: event.id, targetKind: exam.kind === "simulado" ? "mock" : "exam", targetId: exam.id });
      return;
    }
    let sessionId: string | null = null;
    if (target.sessionId) {
      if (scope.type !== "team") throw new ValidationError("Treinos existem no espaço de uma equipe.");
      const [s] = await db.select({ id: trainingSessions.id }).from(trainingSessions).where(and(eq(trainingSessions.id, requireUuid(target.sessionId, "treino")), eq(trainingSessions.teamId, scope.teamId))).limit(1);
      if (!s) throw new ValidationError("Treino não encontrado.");
      sessionId = s.id;
    }
    await db.update(exams).set({ sessionId, updatedAt: new Date() }).where(eq(exams.id, exam.id));
    refresh();
  });
}

/* ------------------------------------------------------------------- questões */

export type BankQuery = { source: "bank" | "own"; level?: number | null; theme?: string; difficulty?: string; q?: string; page?: number };
const PAGE = 12;

/** Questões para escolher, com gabarito: só para quem monta provas. */
export async function searchQuestions(query: BankQuery) {
  return runAction(async () => {
    const scope = await creatorScope();
    const page = Math.max(0, Math.floor(Number(query.page) || 0));
    const all: ExamItem[] =
      query.source === "own"
        ? (await listQuestions(scope, { q: query.q ?? "", theme: query.theme ?? "" }))
            .filter((r) => !query.difficulty || r.difficulty === query.difficulty)
            .map((r) => fromQuestion({ theme: r.theme, difficulty: r.difficulty, statement: r.statement, ...(r.code ? { code: r.code } : {}), options: r.options, correct: r.correct, explanation: r.explanation }, r.id))
        : filterBank(query).map(fromBank);
    return { total: all.length, items: all.slice(page * PAGE, (page + 1) * PAGE), pageSize: PAGE };
  });
}

export async function drawQuestions(input: { level?: number | null; theme?: string; difficulty?: string; count: number; skip?: string[] }) {
  return runAction(async () => {
    await creatorScope();
    const skip = new Set((Array.isArray(input.skip) ? input.skip : []).filter((s): s is string => typeof s === "string").slice(0, 200));
    return drawBank(input, whole(input.count, 1, MAX_ITEMS, "Quantidade"), skip, randomInt(2 ** 31));
  });
}

export async function saveQuestion(id: string | null, raw: QuestionInput, folder?: string | null) {
  return runAction(async () => {
    const scope = await creatorScope();
    const q = cleanQuestion(raw);
    const problem = questionProblem(q);
    if (problem) throw new ValidationError(`Não dá para salvar: ${problem}.`);
    const values = { ...q, code: q.code ?? null, ...(folder === undefined ? {} : { folderId: await folderIn(scope, folder) }) };
    if (id) {
      const row = await findQuestion(scope, id);
      if (!row) throw new ValidationError("Questão não encontrada neste espaço.");
      await db.update(examQuestions).set({ ...values, updatedAt: new Date() }).where(eq(examQuestions.id, row.id));
      refresh();
      return { id: row.id };
    }
    await limitAction("createQuestion", scope.userId);
    const [row] = await db.insert(examQuestions).values({ ...scopeOwnership(scope), createdBy: scope.userId, ...values }).returning({ id: examQuestions.id });
    refresh();
    return row;
  });
}

/**
 * Questões lidas de um arquivo no navegador. Aqui não se confia em nada do que
 * veio: cada uma passa pela mesma limpeza das escritas à mão, e sem gabarito
 * válido a importação inteira para, em vez de marcar uma qualquer.
 */
function importable(raw: unknown, max: number): QuestionInput[] {
  if (!Array.isArray(raw) || !raw.length) throw new ValidationError("Nenhuma questão para importar.");
  if (raw.length > max) throw new ValidationError(`Importe até ${max} questões por vez.`);
  return raw.map((r, i) => {
    const q = cleanQuestion(r);
    const given = (r as { correct?: unknown } | null)?.correct;
    const problem = Number.isInteger(given) && given === q.correct ? questionProblem(q) : "falta marcar a alternativa certa";
    if (problem) throw new ValidationError(`Questão ${i + 1}: ${problem}.`);
    return q;
  });
}

export async function importQuestions(raw: unknown, folder?: string | null) {
  return runAction(async () => {
    const scope = await creatorScope();
    await limitAction("importFile", scope.userId);
    const list = importable(raw, MAX_IMPORT);
    const folderId = await folderIn(scope, folder);
    await db.insert(examQuestions).values(list.map((q) => ({ ...scopeOwnership(scope), createdBy: scope.userId, folderId, ...q, code: q.code ?? null })));
    refresh();
    return { added: list.length };
  });
}

/** Provas já montadas guardam a própria cópia da questão e não mudam. */
export async function deleteQuestion(id: string) {
  return runAction(async () => {
    const row = await findQuestion(await managerScope(), id);
    if (row) await db.delete(examQuestions).where(eq(examQuestions.id, row.id));
    refresh();
  });
}

/** Quantas pessoas estão respondendo agora (atualiza a tela do autor). */
export async function examPulse(id: string) {
  return runAction(async () => {
    const exam = await requireManagedExam(await managerScope(), id);
    const [open] = await db.select({ n: count() }).from(examAttempts).where(and(eq(examAttempts.examId, exam.id), isNull(examAttempts.submittedAt)));
    return { running: open.n, phase: examPhase(exam, new Date()) };
  });
}
