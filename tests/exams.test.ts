import { and, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { boardCards, documents, engrenaAssets, examAttempts, examQuestions, exams, notifications, quickscoutRateLimits, teachingDocs, teamActivity, userPreferences, users } from "@/db/schema";
import { exportUserData } from "@/features/account/lib/export.server";
import { applyRetention } from "@/features/account/lib/retention.server";
import { myExams } from "@/features/ensino/lib/answer.server";
import { beginExam, finishExam, openExam, saveAnswers } from "@/features/ensino/actions/answer";
import { closeExam, createExam, createReviewTask, deleteAttempt, drawQuestions, duplicateExam, exportResults, importQuestions, publishExam, rotateCode, saveExam, saveQuestion, scheduleExam, searchQuestions, unpublishExam, type ExamSettings } from "@/features/ensino/actions/exams";
import { markTeachingDoc, publishLesson, unpublishLesson } from "@/features/ensino/actions/lessons";
import { CODE_ALPHABET, attemptDeadline, cleanQuestion, examPhase, feedbackFor, grade, makeCode, orderFor, parseCode, publishProblems, toCsv, toSeen, toStored, toStudentItems, weakThemes } from "@/features/ensino/lib/exam-core";
import { EXAM_MODELS } from "@/features/ensino/lib/exam-models";
import { examResults, findManagedExam, listExams, teachingOverview } from "@/features/ensino/lib/exams.server";
import { getPublicLesson, lessonImage } from "@/features/ensino/lib/lessons.server";
import { getCollaboration, postComment, askReview } from "@/features/engrena/collaboration/actions";
import { connectResources, getConnections, getTramaGraph, searchLinkable } from "@/features/engrena/connections/actions";
import { getBlock } from "@/features/engrena/integrations/blocks.server";
import { loadRastro } from "@/features/engrena/timeline/lib/rastro.server";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { SIMULATOR_CHALLENGES } from "@/features/leagues/obr/simulador/lib/challenges";
import { deadlinesInRange } from "@/features/stagebook/calendar/lib/planning.server";
import { createEvent } from "@/features/stagebook/calendar/actions";
import { createBoard } from "@/features/stagebook/kanban/actions/boards";
import { getPinsForScope, searchPinCandidates } from "@/features/stagebook/lib/pins-core";
import { toggleResourceTag, createTag } from "@/features/stagebook/actions/tags";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { templateToEditorState } from "@/features/stagebook/editor/template-state";
import { LESSON, LESSON_PLAN } from "@/features/stagebook/editor/teaching-templates";
import { activityToEditorState } from "@/features/ensino/import/lesson";
import { ACTIVITIES_MD } from "@/features/ensino/import/models";
import { activitiesFromText, resolveActivities } from "@/features/ensino/import/parse-activities";
import { call } from "./helpers/actions";
import { actAs, requestContext } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

beforeAll(applySchema);
beforeEach(() => db.delete(quickscoutRateLimits));

async function persona(id: string, p: PersonaType | null, examsEnabled = false) {
  await createUser(id);
  await db.update(users).set({ personaType: p }).where(eq(users.id, id));
  await db.insert(userPreferences).values({ userId: id, examsEnabled }).onConflictDoUpdate({ target: userPreferences.userId, set: { examsEnabled } });
}
const SECRET = "SEGREDO-DA-EXPLICACAO";
const Q = (n: number, theme = "Robótica") => ({ theme, difficulty: "facil" as const, statement: `Pergunta ${n}?`, options: [`certa ${n}`, `errada ${n}a`, `errada ${n}b`], correct: 0, explanation: `${SECRET} ${n}` });
const SETTINGS: ExamSettings = { title: "Prova 1", description: "", durationMinutes: null, maxAttempts: 1, shuffleQuestions: true, shuffleOptions: true, reveal: "encerramento", requireLogin: false, opensAt: null, closesAt: null, folderId: null };

async function makeExam(settings: Partial<ExamSettings> = {}, items = [Q(1), Q(2), Q(3, "Matemática")]) {
  const { id } = await call(createExam({ kind: "prova" }));
  await call(saveExam(id, { settings: { ...SETTINGS, ...settings }, items }));
  const { code } = await call(publishExam(id));
  return { id, code: code! };
}
/** Marca `right` certas e o resto errado, do jeito que a tela marca: pela posição do texto. */
const fill = (items: { id: string; options: string[] }[], right: number) => Object.fromEntries(items.map((q, i) => [q.id, q.options.findIndex((o) => o.startsWith(i < right ? "certa" : "errada"))]));
/** Um aluno sem conta, num aparelho novo. */
const device = () => actAs(null);
async function guest(code: string, name: string, right: number) {
  device();
  const s = await call(beginExam({ code }, name));
  return call(finishExam({ id: s.exam.id }, s.running!.id, fill(s.running!.items, right)));
}

/* ------------------------------------------------------------------ regras */

describe("regras da prova", () => {
  const items = [1, 2, 3, 4].map((n) => ({ id: `q${n}`, ...Q(n, n === 4 ? "Matemática" : "Robótica") }));
  const mix = { shuffleQuestions: true, shuffleOptions: true };
  it("código sem caractere ambíguo, e aceita o jeito que a pessoa digita", () => {
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/);
    let i = 0;
    const code = makeCode((max) => i++ % max);
    expect(parseCode(` ${code.toLowerCase().slice(0, 3)}-${code.slice(3)} `)).toBe(code);
    for (const bad of ["", "ABC", "ABC-23O", "ABCDEFG", null, 5]) expect(parseCode(bad)).toBeNull();
  });
  it("a ordem muda por tentativa, repete ao retomar e ida e volta não perde resposta", () => {
    const seen = toStudentItems(items, mix, "a1");
    expect(toStudentItems(items, mix, "a1")).toEqual(seen);
    expect(new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(toStudentItems(items, mix, `t${i}`)))).size).toBeGreaterThan(6);
    const picks = Object.fromEntries(seen.map((q, i) => [q.id, i % 3]));
    const stored = toStored(items, mix, "a1", picks) as Record<string, number>;
    expect(toSeen(items, mix, "a1", stored)).toEqual(picks);
    for (const q of seen) expect(items.find((x) => x.id === q.id)!.options[stored[q.id]]).toBe(q.options[picks[q.id]]);
    expect(orderFor(items, { shuffleQuestions: false, shuffleOptions: false }, "x").map((o) => o.item.id)).toEqual(["q1", "q2", "q3", "q4"]);
  });
  it("o que vai ao aluno não tem gabarito, explicação, tema nem origem", () => {
    const [q] = toStudentItems([{ ...items[0], bank: "n3-01" }], mix, "a");
    expect(Object.keys(q).sort()).toEqual(["id", "options", "statement"]);
  });
  it("ignora resposta inventada", () => {
    expect(toStored(items, mix, "a", { q1: 9, q2: -1, q3: "0", nada: 0, q4: null, __proto__: 1 })).toEqual({ q4: null });
    expect(toStored(items, mix, "a", "oi")).toEqual({});
  });
  it("corrige por tema e aponta o que revisar", () => {
    const g = grade(items, { q1: 0, q2: 0, q3: 1 });
    expect(g).toMatchObject({ correct: 2, total: 4 });
    expect(weakThemes(g.byTheme).map((t) => t.theme)).toEqual(["Matemática"]);
  });
  it("prazo é o que vier primeiro, e a situação segue as datas", () => {
    const t = new Date("2026-03-01T12:00:00Z");
    const later = (min: number) => new Date(t.getTime() + min * 60_000);
    expect(attemptDeadline({ durationMinutes: 30, closesAt: later(10) }, t)).toEqual(later(10));
    expect(attemptDeadline({ durationMinutes: 5, closesAt: later(10) }, t)).toEqual(later(5));
    expect(attemptDeadline({ durationMinutes: null, closesAt: null }, t)).toBeNull();
    expect(examPhase({ status: "open", opensAt: later(1), closesAt: null }, t)).toBe("agendada");
    expect(examPhase({ status: "open", opensAt: null, closesAt: t }, t)).toBe("encerrada");
  });
  it("nota e gabarito aparecem só quando o autor escolheu", () => {
    const now = new Date();
    const e = (reveal: string, status = "open") => ({ reveal, status, maxAttempts: 2, opensAt: null, closesAt: null }) as never;
    expect(feedbackFor(e("encerramento"), 2, now)).toEqual({ score: false, key: false });
    expect(feedbackFor(e("encerramento", "closed"), 1, now)).toEqual({ score: true, key: true });
    expect(feedbackFor(e("envio"), 1, now)).toEqual({ score: true, key: false });
    expect(feedbackFor(e("envio"), 2, now)).toEqual({ score: true, key: true });
    expect(feedbackFor(e("nota", "closed"), 2, now)).toEqual({ score: true, key: false });
    expect(feedbackFor(e("nunca", "closed"), 2, now)).toEqual({ score: false, key: false });
  });
  it("questão incompleta não abre; CSV não vira fórmula", () => {
    expect(publishProblems({ title: "x", items: [{ id: "a", ...cleanQuestion({ statement: "?", options: ["a", ""] }) }], opensAt: null, closesAt: null }, new Date())).toEqual(["Questão 1: há alternativa em branco."]);
    expect(toCsv([["=HYPERLINK(1)", 'a;"b"', 3, null]])).toBe("\uFEFF'=HYPERLINK(1);\"a;\"\"b\"\"\";3;\r\n");
  });
  it("modelos: segurança pronta, regras à espera do manual, uma certa em cada", () => {
    for (const m of EXAM_MODELS) for (const q of m.own) if (q.options[0]) expect(new Set(q.options).size).toBe(q.options.length);
    expect(EXAM_MODELS.map((m) => m.id)).toEqual(["regras", "seguranca", "programacao", "revisao"]);
  });
  it("lista de desafios do simulador acompanha as arenas", () => {
    expect(SIMULATOR_CHALLENGES.map((c) => ({ ...c }))).toEqual(EXAMPLES.map(({ id, label, level, goal }) => ({ id, label, level, goal })));
  });
});

/* ----------------------------------------------------- professor, aluno, código */

describe("prova por código", () => {
  beforeAll(async () => {
    await persona("prof", "professor");
    await persona("prof2", "professor");
    await persona("ana", "competidor");
  });

  it("professor cria, aluno responde pelo código, professor vê; outro professor não", async () => {
    actAs("prof");
    const { id, code } = await makeExam();
    const done = await guest(code, "Bia", 2);
    expect(done.done).toMatchObject([{ score: null, review: null }]);
    actAs("prof");
    const exam = (await findManagedExam(await resolveStagebookScope(), id))!;
    const r = await examResults(exam);
    expect(r.people).toMatchObject([{ name: "Bia", guest: true, correct: 2, total: 3 }]);
    expect(JSON.stringify(r)).not.toMatch(/tokenHash|token_hash/);
    expect((await call(exportResults(id))).csv).toContain("Bia;2;3;67");
    expect((await teachingOverview(await resolveStagebookScope())).recent[0]).toMatchObject({ name: "Bia", pct: 67 });

    actAs("prof2");
    expect(await findManagedExam(await resolveStagebookScope(), id)).toBeNull();
    for (const p of [exportResults(id), closeExam(id), rotateCode(id), duplicateExam(id), deleteAttempt(id, r.people[0].attemptId)]) await expect(call(p as Promise<unknown>)).rejects.toThrow(/não encontrada/);
    expect(await listExams(await resolveStagebookScope())).toEqual([]);
    await expect(call(openExam({ id }))).rejects.toThrow();
  });

  it("nada do que o aluno recebe entrega a resposta antes da hora; depois de encerrar, sim", async () => {
    actAs("prof");
    const { id, code } = await makeExam();
    device();
    const open = await call(openExam({ code }));
    expect(open.running).toBeNull();
    expect(JSON.stringify(open)).not.toContain("Pergunta");
    const s = await call(beginExam({ code }, "Caio"));
    expect(JSON.stringify(s)).not.toMatch(new RegExp(`${SECRET}|correct|bank|Matemática`));
    const sent = await call(finishExam({ id }, s.running!.id, fill(s.running!.items, 3)));
    expect(JSON.stringify(sent)).not.toContain(SECRET);
    const cookies = new Map(requestContext.cookies);
    actAs("prof");
    await call(closeExam(id));
    actAs(null);
    cookies.forEach((v, k) => requestContext.cookies.set(k, v));
    const after = await call(openExam({ id }));
    expect(after.done[0].score).toMatchObject({ correct: 3, pct: 100 });
    expect(after.done[0].review).toHaveLength(3);
    expect(after.done[0].review!.every((q) => q.picked === q.correct && q.options[q.correct].startsWith("certa"))).toBe(true);
    await expect(call(openExam({ code }))).rejects.toThrow(/não encontrado/);
  });

  it("retoma de onde parou, com o código trocado, e só no aparelho certo", async () => {
    actAs("prof");
    const { id, code } = await makeExam();
    device();
    const s = await call(beginExam({ code }, "Davi"));
    const first = s.running!.items[0];
    await call(saveAnswers({ id }, s.running!.id, { [first.id]: 1 }));
    const cookies = new Map(requestContext.cookies);
    actAs("prof");
    const { code: next } = await call(rotateCode(id));
    expect(next).not.toBe(code);
    actAs(null);
    cookies.forEach((v, k) => requestContext.cookies.set(k, v));
    const again = await call(openExam({ id }));
    expect(again.running).toMatchObject({ id: s.running!.id, items: s.running!.items, answers: { [first.id]: 1 } });
    await call(saveAnswers({ id }, s.running!.id, { [first.id]: null }));
    expect((await call(openExam({ id }))).running!.answers).toEqual({});
    device();
    await expect(call(openExam({ id }))).rejects.toThrow();
    await expect(call(saveAnswers({ code: next }, s.running!.id, { [first.id]: 0 }))).rejects.toThrow(/tentativa/);
  });

  it("tempo e tentativas são do servidor", async () => {
    actAs("prof");
    const { id, code } = await makeExam({ durationMinutes: 10 });
    device();
    const s = await call(beginExam({ code }, "Eva"));
    const answers = fill(s.running!.items, 3);
    const [a, b, c] = s.running!.items.map((q) => q.id);
    await call(saveAnswers({ id }, s.running!.id, { [a]: answers[a] }));
    await db.update(examAttempts).set({ startedAt: new Date(Date.now() - 11 * 60_000) }).where(eq(examAttempts.id, s.running!.id));
    expect(await call(saveAnswers({ id }, s.running!.id, { [b]: answers[b], [c]: answers[c] }))).toEqual({ over: true });
    const [row] = await db.select().from(examAttempts).where(eq(examAttempts.id, s.running!.id));
    expect(row).toMatchObject({ correct: 1, total: 3 });
    expect(row.submittedAt!.getTime()).toBe(row.startedAt.getTime() + 10 * 60_000);
    // já entregue: mandar de novo não muda nada
    await call(finishExam({ id }, s.running!.id, answers));
    expect((await db.select().from(examAttempts).where(eq(examAttempts.id, row.id)))[0]).toEqual(row);
    await expect(call(beginExam({ code }, null))).rejects.toThrow(/tentativas/);
    // outra pessoa no mesmo aparelho
    const other = await call(beginExam({ code }, "Fábio", true));
    expect(other.running!.number).toBe(1);
    expect(other.me).toEqual({ name: "Fábio", account: false });
  });

  it("dois cliques em começar criam uma tentativa só", async () => {
    actAs("prof");
    const { id, code } = await makeExam({ requireLogin: true });
    device();
    expect((await call(openExam({ code }))).needsLogin).toBe(true);
    await expect(call(beginExam({ code }, "Sem conta"))).rejects.toThrow(/login/);
    actAs("ana");
    await Promise.all([beginExam({ code }, null), beginExam({ code }, null), beginExam({ code }, null)]);
    expect(await db.select().from(examAttempts).where(eq(examAttempts.examId, id))).toHaveLength(1);
    expect((await myExams()).find((e) => e.id === id)).toMatchObject({ state: "andamento", by: "prof" });
  });

  it("encerrar no meio corrige o que já foi marcado", async () => {
    actAs("prof");
    const { id, code } = await makeExam();
    device();
    const s = await call(beginExam({ code }, "Gil"));
    const f = fill(s.running!.items, 3);
    await call(saveAnswers({ id }, s.running!.id, { [s.running!.items[0].id]: f[s.running!.items[0].id] }));
    actAs("prof");
    await call(closeExam(id));
    expect((await db.select().from(examAttempts).where(eq(examAttempts.examId, id)))[0]).toMatchObject({ correct: 1, total: 3 });
  });

  it("chutar código trava; a turma na mesma rede entra", async () => {
    actAs("prof");
    const { code } = await makeExam();
    device();
    for (let i = 0; i < 25; i++) await call(openExam({ code }));
    for (let i = 0; i < 20; i++) await expect(call(openExam({ code: "ZZZZZZ" }))).rejects.toThrow(/não encontrado/);
    await expect(call(openExam({ code: "ZZZZZZ" }))).rejects.toThrow(/10 minutos/);
    await expect(call(openExam({ code }))).rejects.toThrow(/10 minutos/);
  });

  it("questões não mudam depois que alguém começou, e o banco é relido no servidor", async () => {
    actAs("prof");
    const [bank] = await call(drawQuestions({ level: 3, count: 1 }));
    const { id } = await call(createExam({}));
    await call(saveExam(id, { settings: SETTINGS, items: [{ ...bank, correct: (bank.correct + 1) % 5, statement: "trocado" }] }));
    const row = async () => (await db.select().from(exams).where(eq(exams.id, id)))[0];
    expect((await row()).items[0]).toMatchObject({ statement: bank.statement, correct: bank.correct, bank: bank.bank });
    const { code } = await call(publishExam(id));
    await call(saveExam(id, { settings: { ...SETTINGS, title: "Novo nome" }, items: [] }));
    expect(await row()).toMatchObject({ title: "Novo nome", items: [{ bank: bank.bank }] });
    await guest(code!, "Hugo", 0);
    actAs("prof");
    await expect(call(unpublishExam(id))).rejects.toThrow(/já começou/);
    await call(saveExam(id, { settings: { ...SETTINGS, shuffleOptions: false, requireLogin: true }, items: [] }));
    expect(await row()).toMatchObject({ shuffleOptions: true, requireLogin: false });
    await expect(call(saveExam(id, { settings: { ...SETTINGS, durationMinutes: 0 } }))).rejects.toThrow(/Duração/);
  });

  it("resposta sem login some em um ano; nota escondida não sai na cópia dos dados", async () => {
    actAs("prof");
    const { id, code } = await makeExam();
    await guest(code, "Iva", 1);
    actAs("ana");
    const s = await call(beginExam({ code }, null));
    await call(finishExam({ id }, s.running!.id, fill(s.running!.items, 2)));
    const mine = () => exportUserData("ana").then((d) => d!.espacoPessoal.exam_attempts.find((a) => a.examId === id)!);
    expect(await mine()).not.toHaveProperty("correct");
    actAs("prof");
    await call(closeExam(id));
    actAs("ana");
    expect(await mine()).toMatchObject({ correct: 2, exam: "Prova 1" });
    await db.update(examAttempts).set({ startedAt: new Date(Date.now() - 400 * 86_400_000) }).where(eq(examAttempts.examId, id));
    expect(await applyRetention()).toMatchObject({ provasSemLogin: 1 });
    expect((await db.select().from(examAttempts).where(eq(examAttempts.examId, id))).map((a) => a.userId)).toEqual(["ana"]);
  });
});

/* ------------------------------------------------------------ quem pode criar */

describe("matriz por tipo de conta", () => {
  const MATRIX: [PersonaType | null, boolean, boolean][] = [
    ["professor", false, true],
    ["mentor_tecnico", false, false],
    ["mentor_tecnico", true, true],
    ["competidor", false, false],
    ["competidor", true, false],
    ["entusiasta", false, true],
    ["organizador", false, false],
    ["organizador", true, false],
    [null, true, false],
  ];
  it.each(MATRIX)("%s, opção ligada=%s: cria=%s", async (p, on, can) => {
    const id = `m_${p}_${on}`;
    await persona(id, p, on);
    actAs(id);
    const tries = () => [createExam({}), saveQuestion(null, Q(1)), searchQuestions({ source: "bank" }), drawQuestions({ count: 1 })];
    for (const t of tries()) expect((await t).ok, String(can)).toBe(can);
    // responder todo mundo pode
    expect(await myExams()).toEqual([]);
  });

  it("trocar de tipo com prova aberta: segue até o fim, dá para encerrar e exportar, não para criar", async () => {
    await persona("troca", "professor");
    actAs("troca");
    const { id, code } = await makeExam();
    device();
    const s = await call(beginExam({ code }, "Juca"));
    const cookies = new Map(requestContext.cookies);
    await persona("troca", "competidor");
    actAs(null);
    cookies.forEach((v, k) => requestContext.cookies.set(k, v));
    await call(finishExam({ id }, s.running!.id, fill(s.running!.items, 3)));
    actAs("troca");
    for (const p of [createExam({}), duplicateExam(id), saveExam(id, { settings: SETTINGS })]) await expect(call(p as Promise<unknown>)).rejects.toThrow(/não faz parte da conta/);
    expect((await call(exportResults(id))).csv).toContain("Juca;3;3;100");
    await call(rotateCode(id));
    await call(closeExam(id));
    expect(await listExams(await resolveStagebookScope())).toMatchObject([{ id, answered: 1, phase: "encerrada" }]);
    await persona("troca", "professor");
    expect((await createExam({})).ok).toBe(true);
  });
  it("quem responde e troca de tipo no meio não perde nada", async () => {
    await persona("aluno", "competidor");
    actAs("prof");
    const { id, code } = await makeExam();
    actAs("aluno");
    const s = await call(beginExam({ code }, null));
    const q = s.running!.items[0].id;
    await call(saveAnswers({ id }, s.running!.id, { [q]: 2 }));
    await persona("aluno", "organizador");
    actAs("aluno");
    expect((await call(openExam({ id }))).running!.answers).toEqual({ [q]: 2 });
  });
});

/* ------------------------------------------------------------------- equipe */

describe("prova da equipe", () => {
  let teamId: string;
  let id: string;
  beforeAll(async () => {
    for (const [u, p, on] of [["tec", "mentor_tecnico", true], ["men", "mentor_tecnico", false], ["c1", "competidor", false], ["c2", "competidor", false], ["fora", "mentor_tecnico", true]] as const) await persona(u, p, on);
    // entusiasta cria no espaço dele, mas o cargo de competidor não deixa criar na equipe
    await persona("ent", "entusiasta");
    teamId = await createTeam("Time", [
      { userId: "tec", role: "owner" },
      { userId: "men", role: "mentor" },
      { userId: "c1", role: "competidor" },
      { userId: "c2", role: "competidor" },
      { userId: "ent", role: "competidor" },
    ]);
  });
  const as = (u: string) => actAs(u, teamId);
  const scopeOf = async (u: string) => {
    as(u);
    return resolveStagebookScope();
  };

  it("técnico aplica sem código; a equipe é avisada; cargo e opção contam separados", async () => {
    as("tec");
    const { code, id: made } = await makeExam({ requireLogin: false });
    id = made;
    expect(code).toBeNull();
    expect((await db.select().from(exams).where(eq(exams.id, id)))[0]).toMatchObject({ requireLogin: true, teamId });
    expect((await db.select().from(notifications).where(and(eq(notifications.userId, "c1"), eq(notifications.type, "exam")))).map((n) => n.title)).toEqual(["Prova da equipe: Prova 1"]);
    as("men");
    await expect(call(createExam({}))).rejects.toThrow(/desligado na sua conta/);
    expect(await findManagedExam(await resolveStagebookScope(), id)).not.toBeNull();
    as("ent");
    await expect(call(createExam({}))).rejects.toThrow(/Só técnicos e mentores/);
  });

  it("cada competidor vê só o próprio; técnico e mentor veem todos; quem é de fora, nada", async () => {
    for (const [u, right] of [["c1", 3], ["c2", 0]] as const) {
      as(u);
      expect((await myExams())[0]).toMatchObject({ id, state: "nova", by: "Time" });
      const s = await call(beginExam({ id }, null));
      const end = await call(finishExam({ id }, s.running!.id, fill(s.running!.items, right)));
      expect(JSON.stringify(end)).not.toMatch(u === "c1" ? /"c2"/ : /"c1"/);
      await expect(call(exportResults(id))).rejects.toThrow(/Só técnicos/);
      expect(await findManagedExam(await resolveStagebookScope(), id)).toBeNull();
    }
    for (const u of ["tec", "men"]) expect((await examResults((await findManagedExam(await scopeOf(u), id))!)).people.map((p) => [p.name, p.pct])).toEqual([["c1", 100], ["c2", 0]]);
    actAs("fora");
    await expect(call(openExam({ id }))).rejects.toThrow(/não encontrada/);
    device();
    await expect(call(openExam({ id }))).rejects.toThrow();
  });

  it("busca, bloco, Trama, Rastro, fixados e avisos não mostram gabarito, nota nem rascunho", async () => {
    as("tec");
    const { id: draft } = await call(createExam({}));
    await call(saveExam(draft, { settings: { ...SETTINGS, title: "Rascunho secreto" }, items: [Q(9)] }));
    const { id: question } = await call(saveQuestion(null, { ...Q(8), statement: "Enunciado secreto?" }));
    await call(connectResources({ sourceKind: "exam", sourceId: draft, targetKind: "exam", targetId: id }));
    await call(connectResources({ sourceKind: "question", sourceId: question, targetKind: "exam", targetId: id }));
    const collect = async (u: string) => {
      const scope = await scopeOf(u);
      const range = [new Date(Date.now() - 86_400_000), new Date(Date.now() + 86_400_000)] as const;
      return JSON.stringify([
        await call(searchLinkable("", ["exam", "mock", "question"])),
        await call(searchLinkable("secreto")),
        await getBlock(scope, "exam", id),
        await getBlock(scope, "exam", draft),
        await getBlock(scope, "question", question),
        await call(getConnections("exam", id)),
        await call(getTramaGraph()),
        await loadRastro(scope, { days: 30 }),
        await searchPinCandidates(scope, { kinds: ["exam", "question"] }),
        await getPinsForScope(scope),
        await deadlinesInRange(scope, ...range),
        await db.select().from(teamActivity).where(eq(teamActivity.teamId, teamId)),
        await db.select().from(notifications).where(eq(notifications.userId, u)),
      ]);
    };
    const member = await collect("c1");
    expect(member).toContain("Prova 1");
    expect(member).not.toMatch(/secreto|certa \d|SEGREDO|"correct"|byTheme/);
    const staff = await collect("tec");
    expect(staff).toContain("Rascunho secreto");
    // nem para quem pode ver a questão o bloco diz qual é a certa
    expect(staff).not.toMatch(/SEGREDO|"correct"/);
  });

  it("comentário de revisão da prova é só de técnico e mentor", async () => {
    as("tec");
    await call(postComment("exam", id, "A resposta da 1 é a A", ["c1", "men"]));
    expect(await db.select().from(notifications).where(and(eq(notifications.userId, "c1"), eq(notifications.type, "mention")))).toEqual([]);
    await expect(call(askReview("exam", id, "c1", ""))).rejects.toThrow(/Só técnicos e mentores revisam/);
    await call(askReview("exam", id, "men", "confere?"));
    expect((await call(getCollaboration("exam", id))).people.map((p) => p.id).sort()).toEqual(["men", "tec"]);
    as("c1");
    await expect(call(getCollaboration("exam", id))).rejects.toThrow(/Só técnicos/);
    await expect(call(postComment("exam", id, "oi", []))).rejects.toThrow();
  });

  it("tema fraco vira tarefa sem nome de aluno; evento, prazo e tag", async () => {
    as("tec");
    const board = await call(createBoard("Treino"));
    await call(createReviewTask(id, "Matemática", board.id));
    const [card] = await db.select().from(boardCards).where(eq(boardCards.boardId, board.id));
    expect(card).toMatchObject({ title: "Revisar Matemática", description: "A turma acertou 50% de Matemática em “Prova 1”." });
    const event = await call(createEvent({ title: "Aulão", startAt: new Date().toISOString() }));
    await call(scheduleExam(id, { eventId: event.id }));
    expect((await call(getConnections("event", event.id))).map((c) => c.resource.title)).toEqual(["Prova 1"]);
    const closesAt = new Date(Date.now() + 3_600_000);
    await call(saveExam(id, { settings: { ...SETTINGS, closesAt: closesAt.toISOString() } }));
    as("c1");
    expect(await deadlinesInRange(await resolveStagebookScope(), new Date(), new Date(Date.now() + 86_400_000))).toMatchObject([{ kind: "exam", title: "Prova 1", href: `/dashboard/minhas-provas/${id}` }]);
    const tag = await call(createTag("Regional"));
    await expect(call(toggleResourceTag("exam", id, tag.id) as Promise<unknown>)).rejects.toThrow();
    as("tec");
    await call(toggleResourceTag("exam", id, tag.id) as Promise<unknown>);
  });

  it("quem sai da equipe perde a prova da equipe", async () => {
    const { teamMembers } = await import("@/db/schema");
    await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, "c2")));
    actAs("c2");
    expect(await myExams()).toEqual([]);
    await expect(call(openExam({ id }))).rejects.toThrow();
  });
});

/* --------------------------------------------------------------------- aulas */

describe("aulas e planos", () => {
  it("publica uma foto da aula, sem blocos vivos, e tirar do ar é na hora", async () => {
    await persona("prof_aula", "professor");
    actAs("prof_aula");
    const plan = JSON.stringify(templateToEditorState(LESSON_PLAN));
    for (const part of ["Objetivo", "Duração", "Materiais", "Etapas", "Avaliação"]) expect(plan).toContain(part);
    const content = templateToEditorState(LESSON) as { root: { children: unknown[] } };
    const [asset] = await db.insert(engrenaAssets).values({ userId: "prof_aula", objectKey: "k1", fileName: "a.png", contentType: "image/png", size: 1, category: "imagem", createdBy: "prof_aula" } as never).returning();
    content.root.children.push(
      { type: "stagebook-embed", embedKind: "kanban-card", label: "Tarefa interna", refId: "x" },
      { type: "synced-block", syncId: "x" },
      { type: "stagebook-image", assetId: asset.id, alt: "robô" },
      { type: "paragraph", children: [{ type: "text", text: "<script>alert(1)</script>", format: 0 }, { type: "page-mention", docId: "11111111-1111-4111-8111-111111111111", title: "Outra" }] },
    );
    const [doc] = await db.insert(documents).values({ userId: "prof_aula", title: "Sensores", content, createdBy: "prof_aula" } as never).returning();
    await call(markTeachingDoc(doc.id, "aula"));
    const { slug } = await call(publishLesson(doc.id));
    device();
    const lesson = (await getPublicLesson(slug))!;
    expect(lesson).toMatchObject({ title: "Sensores", by: "prof_aula" });
    expect(lesson.html).toContain("/obr/simulador?arena=ex:iniciante");
    expect(lesson.html).toContain(`/api/aula/${slug}/${asset.id}`);
    expect(lesson.html).not.toMatch(/Tarefa interna|<script>|\/dashboard\//);
    expect(await lessonImage(slug, asset.id)).toMatchObject({ key: "k1" });
    expect(await lessonImage(slug, "22222222-2222-4222-8222-222222222222")).toBeNull();
    // mudança no rascunho não vaza para a versão publicada
    await db.update(documents).set({ title: "Rascunho novo" }).where(eq(documents.id, doc.id));
    expect((await getPublicLesson(slug))!.title).toBe("Sensores");
    actAs("prof2");
    await expect(call(unpublishLesson(doc.id))).rejects.toThrow(/não encontrada/);
    actAs("prof_aula");
    await call(unpublishLesson(doc.id));
    expect(await getPublicLesson(slug)).toBeNull();
    expect((await db.select().from(teachingDocs))[0]).toMatchObject({ publishedContent: null });
  });
  it("aula na lixeira sai do ar; plano não publica", async () => {
    actAs("prof_aula");
    const [doc] = await db.insert(documents).values({ userId: "prof_aula", title: "P", content: { root: { children: [] } }, createdBy: "prof_aula" } as never).returning();
    await call(markTeachingDoc(doc.id, "plano"));
    await expect(call(publishLesson(doc.id))).rejects.toThrow(/Só aulas/);
    const [aula] = await db.insert(documents).values({ userId: "prof_aula", title: "A", content: { root: { children: [] } }, createdBy: "prof_aula" } as never).returning();
    await call(markTeachingDoc(aula.id, "aula"));
    const { slug } = await call(publishLesson(aula.id));
    expect(await getPublicLesson(slug)).not.toBeNull();
    await db.update(documents).set({ deletedAt: new Date() }).where(eq(documents.id, aula.id));
    expect(await getPublicLesson(slug)).toBeNull();
  });
});

describe("importação de arquivo", () => {
  const good = Array.from({ length: 3 }, (_, i) => ({ ...Q(100 + i), theme: "Importadas" }));
  it("vai para o banco ou direto para uma prova, passando pela limpeza do servidor", async () => {
    actAs("prof");
    expect(await call(importQuestions(good))).toEqual({ added: 3 });
    expect((await call(searchQuestions({ source: "own", theme: "Importadas" }))).total).toBe(3);
    const { id } = await call(createExam({ kind: "simulado", title: "Prova do PDF", questions: [{ ...good[0], bank: "n3-01", id: "x", extra: "<script>" }] }));
    const [row] = await db.select().from(exams).where(eq(exams.id, id));
    expect(row).toMatchObject({ title: "Prova do PDF", kind: "simulado", status: "draft", items: [{ statement: "Pergunta 100?", correct: 0 }] });
    expect(row.items[0]).not.toHaveProperty("bank");
    expect(row.items[0]).not.toHaveProperty("extra");
  });
  it("sem gabarito válido, em branco ou acima do teto: nada entra", async () => {
    actAs("prof");
    const before = (await db.select().from(examQuestions)).length;
    for (const [bad, why] of [
      [[good[0], { ...good[1], correct: null }], /Questão 2: falta marcar/],
      [[{ ...good[0], correct: 7 }], /falta marcar/],
      [[{ ...good[0], options: ["a", ""] }], /em branco/],
      [Array(201).fill(good[0]), /até 200/],
      [[], /Nenhuma/],
      ["x", /Nenhuma/],
    ] as const) await expect(call(importQuestions(bad))).rejects.toThrow(why);
    await expect(call(createExam({ questions: Array(61).fill(good[0]) }))).rejects.toThrow(/até 60/);
    expect((await db.select().from(examQuestions)).length).toBe(before);
  });
  it("quem não cria provas não importa; na equipe, só técnico e mentor", async () => {
    actAs("ana");
    expect((await importQuestions(good)).ok).toBe(false);
    await persona("tec_imp", "mentor_tecnico", true);
    const team = await createTeam("Imp", [{ userId: "tec_imp", role: "owner" }, { userId: "ent", role: "competidor" }]);
    actAs("ent", team);
    await expect(call(importQuestions(good))).rejects.toThrow(/Só técnicos/);
    actAs("tec_imp", team);
    await call(importQuestions(good));
    actAs("ent", team);
    expect(await call(searchLinkable("Pergunta 100"))).toEqual([]);
  });
  it("atividade vira aula com o desafio e publica como as outras", async () => {
    actAs("prof_aula");
    const [a] = resolveActivities(activitiesFromText(`${ACTIVITIES_MD}\n[clique](javascript:alert(1)) <img src=x onerror=alert(1)>`, "x.md"));
    const content = activityToEditorState(a);
    const [doc] = await db.insert(documents).values({ userId: "prof_aula", title: a.title, content, createdBy: "prof_aula" } as never).returning();
    await call(markTeachingDoc(doc.id, "aula"));
    const { slug } = await call(publishLesson(doc.id));
    const { html } = (await getPublicLesson(slug))!;
    expect(html).toContain('href="/obr/simulador?arena=ex:iniciante"');
    expect(html).toMatch(/<h2[^>]*>Objetivo/);
    expect(html).toContain("<ol");
    expect(html).not.toMatch(/javascript:|<img/);
  });
});

it("questão excluída não mexe em prova já montada", async () => {
  actAs("prof");
  await call(saveQuestion(null, Q(5)));
  const own = await call(searchQuestions({ source: "own", q: "Pergunta 5" }));
  expect(own.total).toBe(1);
  const { id } = await call(createExam({}));
  await call(saveExam(id, { settings: SETTINGS, items: own.items }));
  await db.delete(examQuestions);
  expect((await db.select().from(exams).where(eq(exams.id, id)))[0].items).toMatchObject([{ statement: "Pergunta 5?" }]);
});
