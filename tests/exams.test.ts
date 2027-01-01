// Provas: o que o aluno recebe, quem pode ver o quê e o que o servidor decide.
// Cada bloco cria as próprias contas e provas; nenhum teste depende do anterior.
import { and, eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import {
  boardCards,
  documents,
  engrenaAssets,
  examAttempts,
  examQuestions,
  exams,
  notifications,
  quickscoutRateLimits,
  teachingDocs,
  teamActivity,
  teamMembers,
} from "@/db/schema";
import { exportUserData } from "@/features/account/lib/export.server";
import { applyRetention } from "@/features/account/lib/retention.server";
import { askReview, getCollaboration, postComment } from "@/features/engrena/collaboration/actions";
import { connectResources, getConnections, getTramaGraph, searchLinkable } from "@/features/engrena/connections/actions";
import { getBlock } from "@/features/engrena/integrations/blocks.server";
import { loadRastro } from "@/features/engrena/timeline/lib/rastro.server";
import { beginExam, finishExam, openExam, saveAnswers } from "@/features/ensino/actions/answer";
import {
  closeExam,
  createExam,
  createReviewTask,
  deleteAttempt,
  deleteExam,
  deleteQuestion,
  drawQuestions,
  duplicateExam,
  examPulse,
  exportResults,
  importQuestions,
  publishExam,
  rotateCode,
  saveExam,
  saveQuestion,
  scheduleExam,
  searchQuestions,
  unpublishExam,
} from "@/features/ensino/actions/exams";
import { markTeachingDoc, publishLesson, unpublishLesson } from "@/features/ensino/actions/lessons";
import { activityToEditorState } from "@/features/ensino/import/lesson";
import { ACTIVITIES_MD } from "@/features/ensino/import/models";
import { activitiesFromText, resolveActivities } from "@/features/ensino/import/parse-activities";
import { myExams } from "@/features/ensino/lib/answer.server";
import {
  CODE_ALPHABET,
  GRACE_MS,
  attemptDeadline,
  cleanQuestion,
  examPhase,
  feedbackFor,
  grade,
  isOver,
  makeCode,
  orderFor,
  parseCode,
  publishProblems,
  toCsv,
  toSeen,
  toStored,
  toStudentItems,
  weakThemes,
} from "@/features/ensino/lib/exam-core";
import { EXAM_MODELS } from "@/features/ensino/lib/exam-models";
import { examResults, findManagedExam, listExams, teachingOverview } from "@/features/ensino/lib/exams.server";
import { getPublicLesson, lessonImage } from "@/features/ensino/lib/lessons.server";
import { SIMULATOR_CHALLENGES } from "@/features/leagues/obr/simulador/lib/challenges";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { createTag, toggleResourceTag } from "@/features/stagebook/actions/tags";
import { createEvent } from "@/features/stagebook/calendar/actions";
import { deadlinesInRange } from "@/features/stagebook/calendar/lib/planning.server";
import { LESSON, LESSON_PLAN } from "@/features/stagebook/editor/teaching-templates";
import { templateToEditorState } from "@/features/stagebook/editor/template-state";
import { createBoard } from "@/features/stagebook/kanban/actions/boards";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { getPinsForScope, searchPinCandidates } from "@/features/stagebook/lib/pins-core";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam } from "./helpers/db";
import { Device, Q, SECRET, SETTINGS, attemptsOf, examRow, fill, guest, openedExam, persona } from "./helpers/exams";

const MIN = 60_000;
const DAY = 86_400_000;
const NOBODY = "11111111-1111-4111-8111-111111111111";

beforeAll(async () => {
  await applySchema();
  await persona("prof", "professor");
  await persona("prof2", "professor");
  await persona("ana", "competidor");
});
// Os limites de uso ficam no banco: sem zerar, um teste gastaria o do outro.
beforeEach(async () => {
  await db.delete(quickscoutRateLimits);
  actAs("prof");
});

/** Recua o início da tentativa, em vez de mexer no relógio do banco. */
const startedAgo = (attemptId: string, ms: number) =>
  db.update(examAttempts).set({ startedAt: new Date(Date.now() - ms) }).where(eq(examAttempts.id, attemptId));

/* ------------------------------------------------------------------ regras */

describe("regras puras", () => {
  const items = [1, 2, 3, 4].map((n) => ({ id: `q${n}`, ...Q(n, n === 4 ? "Matemática" : "Robótica") }));
  const mix = { shuffleQuestions: true, shuffleOptions: true };
  const t0 = new Date("2026-03-01T12:00:00Z");
  const later = (min: number) => new Date(t0.getTime() + min * MIN);

  it("o código não tem caractere ambíguo e aceita o jeito que a pessoa digita", () => {
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/);
    let i = 0;
    const code = makeCode((max) => i++ % max);
    expect(parseCode(` ${code.toLowerCase().slice(0, 3)}-${code.slice(3)} `)).toBe(code);
    for (const bad of ["", "ABC", "ABC-23O", "ABCDEFG", null, 5, {}, ["A"]]) expect(parseCode(bad)).toBeNull();
  });

  it("a ordem muda entre tentativas e se repete ao retomar", () => {
    expect(toStudentItems(items, mix, "a1")).toEqual(toStudentItems(items, mix, "a1"));
    const orders = Array.from({ length: 12 }, (_, i) => JSON.stringify(toStudentItems(items, mix, `t${i}`)));
    expect(new Set(orders).size).toBeGreaterThan(6);
    expect(orderFor(items, { shuffleQuestions: false, shuffleOptions: false }, "x").map((o) => o.item.id)).toEqual(["q1", "q2", "q3", "q4"]);
  });

  it("embaralhar não troca a resposta: o que foi marcado é o que fica guardado", () => {
    for (const attempt of ["a1", "a2", "a3", "a4", "a5"]) {
      const seen = toStudentItems(items, mix, attempt);
      const picks = Object.fromEntries(seen.map((q, i) => [q.id, i % 3]));
      const stored = toStored(items, mix, attempt, picks) as Record<string, number>;
      expect(toSeen(items, mix, attempt, stored)).toEqual(picks);
      for (const q of seen) expect(items.find((x) => x.id === q.id)!.options[stored[q.id]]).toBe(q.options[picks[q.id]]);
    }
  });

  it("a questão do aluno só tem id, enunciado e alternativas", () => {
    const [q] = toStudentItems([{ ...items[0], bank: "n3-01" }], mix, "a");
    expect(Object.keys(q).sort()).toEqual(["id", "options", "statement"]);
  });

  it("resposta inventada é ignorada", () => {
    expect(toStored(items, mix, "a", { q1: 9, q2: -1, q3: "0", nada: 0, q4: null, __proto__: 1 })).toEqual({ q4: null });
    expect(toStored(items, mix, "a", { q1: 0.5, q2: Number.NaN, constructor: 0 })).toEqual({});
    for (const bad of ["oi", null, undefined, 3, []]) expect(toStored(items, mix, "a", bad)).toEqual({});
  });

  it("corrige por tema e aponta o que revisar", () => {
    const g = grade(items, { q1: 0, q2: 0, q3: 1 });
    expect(g).toMatchObject({ correct: 2, total: 4 });
    expect(weakThemes(g.byTheme).map((t) => t.theme)).toEqual(["Matemática"]);
    expect(grade(items, {})).toMatchObject({ correct: 0, total: 4 });
  });

  it("vale o prazo que vier primeiro, com uma folga curta para a rede", () => {
    expect(attemptDeadline({ durationMinutes: 30, closesAt: later(10) }, t0)).toEqual(later(10));
    expect(attemptDeadline({ durationMinutes: 5, closesAt: later(10) }, t0)).toEqual(later(5));
    expect(attemptDeadline({ durationMinutes: null, closesAt: null }, t0)).toBeNull();
    expect(isOver(t0, new Date(t0.getTime() + GRACE_MS))).toBe(false);
    expect(isOver(t0, new Date(t0.getTime() + GRACE_MS + 1))).toBe(true);
    expect(isOver(null, t0)).toBe(false);
  });

  it.each([
    ["agendada", { status: "open", opensAt: later(1), closesAt: null }],
    ["aberta", { status: "open", opensAt: t0, closesAt: later(1) }],
    ["encerrada", { status: "open", opensAt: null, closesAt: t0 }],
    ["encerrada", { status: "closed", opensAt: null, closesAt: null }],
    ["rascunho", { status: "draft", opensAt: null, closesAt: null }],
  ] as const)("situação: %s", (phase, exam) => {
    expect(examPhase(exam as never, t0)).toBe(phase);
  });

  // [quando revelar, situação, tentativas entregues de 2] → [nota, gabarito]
  it.each([
    ["encerramento", "open", 2, false, false],
    ["encerramento", "closed", 1, true, true],
    ["envio", "open", 1, true, false],
    ["envio", "open", 2, true, true],
    ["nota", "closed", 2, true, false],
    ["nunca", "closed", 2, false, false],
  ] as const)("revelar em “%s”, prova %s, %i entregues: nota=%s gabarito=%s", (reveal, status, sent, score, key) => {
    expect(feedbackFor({ reveal, status, maxAttempts: 2, opensAt: null, closesAt: null } as never, sent, t0)).toEqual({ score, key });
  });

  it("questão incompleta não abre, e o CSV não vira fórmula", () => {
    const blank = { id: "a", ...cleanQuestion({ statement: "?", options: ["a", ""] }) };
    expect(publishProblems({ title: "x", items: [blank], opensAt: null, closesAt: null }, t0)).toEqual(["Questão 1: há alternativa em branco."]);
    expect(publishProblems({ title: "x", items: [], opensAt: null, closesAt: null }, t0)).not.toEqual([]);
    expect(toCsv([["=HYPERLINK(1)", 'a;"b"', 3, null]])).toBe('\uFEFF\'=HYPERLINK(1);"a;""b""";3;\r\n');
  });

  it("modelos e lista de desafios acompanham o conteúdo do site", () => {
    expect(EXAM_MODELS.map((m) => m.id)).toEqual(["regras", "seguranca", "programacao", "revisao"]);
    for (const m of EXAM_MODELS) for (const q of m.own) if (q.options[0]) expect(new Set(q.options).size).toBe(q.options.length);
    expect(SIMULATOR_CHALLENGES.map((c) => ({ ...c }))).toEqual(EXAMPLES.map(({ id, label, level, goal }) => ({ id, label, level, goal })));
  });
});

/* ------------------------------------------------------- o caminho do aluno */

describe("responder sem conta", () => {
  it("entra pelo código, entrega, e o professor vê o resultado", async () => {
    const { id, code } = await openedExam();
    const { state } = await guest(code, "Bia", 2);
    expect(state.done).toMatchObject([{ score: null, review: null }]);
    expect(state.canStart).toBe(false);

    actAs("prof");
    const scope = await resolveStagebookScope();
    const results = await examResults((await findManagedExam(scope, id))!);
    expect(results.people).toMatchObject([{ name: "Bia", guest: true, correct: 2, total: 3 }]);
    expect(JSON.stringify(results)).not.toMatch(/tokenHash|token_hash/);
    expect((await call(exportResults(id))).csv).toContain("Bia;2;3;67");
    expect((await teachingOverview(scope)).recent[0]).toMatchObject({ name: "Bia", pct: 67 });
  });

  it("retoma no mesmo aparelho, mesmo com o código trocado; em outro, não", async () => {
    const { id, code } = await openedExam();
    const davi = new Device();
    const s = await davi.run(() => call(beginExam({ code }, "Davi")));
    const [first] = s.running!.items;
    await davi.run(() => call(saveAnswers({ id }, s.running!.id, { [first.id]: 1 })));

    actAs("prof");
    const { code: next } = await call(rotateCode(id));
    expect(next).not.toBe(code);
    await expect(new Device().run(() => call(openExam({ code })))).rejects.toThrow(/não encontrado/);

    const again = await davi.run(() => call(openExam({ id })));
    expect(again.running).toMatchObject({ id: s.running!.id, items: s.running!.items, answers: { [first.id]: 1 } });
    // Desmarcar também fica salvo.
    await davi.run(() => call(saveAnswers({ id }, s.running!.id, { [first.id]: null })));
    expect((await davi.run(() => call(openExam({ id })))).running!.answers).toEqual({});

    const stranger = new Device();
    await expect(stranger.run(() => call(openExam({ id })))).rejects.toThrow(/neste aparelho/);
    // Saber o id da tentativa de outra pessoa não basta para mexer nela.
    await expect(stranger.run(() => call(saveAnswers({ code: next }, s.running!.id, { [first.id]: 0 })))).rejects.toThrow(/tentativa/);
    await expect(stranger.run(() => call(finishExam({ code: next }, s.running!.id, {})))).rejects.toThrow(/tentativa/);
    expect((await attemptsOf(id))[0].submittedAt).toBeNull();
  });

  it("a tentativa de uma prova não serve em outra", async () => {
    const a = await openedExam();
    const b = await openedExam();
    const device = new Device();
    const inA = await device.run(() => call(beginExam({ code: a.code }, "Lia")));
    await device.run(() => call(beginExam({ code: b.code }, "Lia")));
    await expect(device.run(() => call(finishExam({ id: b.id }, inA.running!.id, {})))).rejects.toThrow(/tentativa/);
  });

  it("dois alunos no mesmo aparelho não se misturam", async () => {
    const { id, code } = await openedExam();
    const { device } = await guest(code, "Eva", 3);
    const other = await device.run(() => call(beginExam({ code }, "Fábio", true)));
    expect(other).toMatchObject({ me: { name: "Fábio", account: false }, running: { number: 1, answers: {} }, done: [] });
    expect((await attemptsOf(id)).map((a) => a.guestName).sort()).toEqual(["Eva", "Fábio"]);
  });

  it.each([
    ["vazio", null, /Escreva seu nome/],
    ["uma letra", "a", /ao menos 2/],
    ["enorme", "a".repeat(61), /no máximo 60/],
  ])("nome %s é recusado", async (_n, name, why) => {
    const { id, code } = await openedExam();
    await expect(new Device().run(() => call(beginExam({ code }, name)))).rejects.toThrow(why);
    expect(await attemptsOf(id)).toEqual([]);
  });

  it("chutar código trava quem chuta, não a turma na mesma rede", async () => {
    const { code } = await openedExam();
    const device = new Device();
    await device.run(async () => {
      for (let i = 0; i < 25; i++) await call(openExam({ code }));
      for (let i = 0; i < 20; i++) await expect(call(openExam({ code: "ZZZZZZ" }))).rejects.toThrow(/não encontrado/);
      await expect(call(openExam({ code }))).rejects.toThrow(/10 minutos/);
    });
  });
});

describe("sigilo do gabarito", () => {
  it("nada do que chega antes da hora entrega a resposta", async () => {
    const { id, code } = await openedExam({ maxAttempts: 2 });
    const caio = new Device();
    const open = await caio.run(() => call(openExam({ code })));
    expect(open.running).toBeNull();
    expect(JSON.stringify(open)).not.toContain("Pergunta");

    const started = await caio.run(() => call(beginExam({ code }, "Caio")));
    expect(JSON.stringify(started)).not.toMatch(new RegExp(`${SECRET}|correct|bank|Matemática`));
    const sent = await caio.run(() => call(finishExam({ id }, started.running!.id, fill(started.running!.items, 3))));
    expect(JSON.stringify(sent)).not.toContain(SECRET);
    expect(sent.done[0]).toMatchObject({ score: null, review: null });
  });

  it("depois de encerrar, quem respondeu vê a correção; o código para de valer", async () => {
    const { id, code } = await openedExam();
    const { device } = await guest(code, "Caio", 2);
    actAs("prof");
    await call(closeExam(id));
    const after = await device.run(() => call(openExam({ id })));
    expect(after.done[0].score).toMatchObject({ correct: 2, pct: 67 });
    const review = after.done[0].review!;
    expect(review).toHaveLength(3);
    expect(review.every((q) => q.options[q.correct].startsWith("certa"))).toBe(true);
    expect(review.filter((q) => q.picked === q.correct)).toHaveLength(2);
    await expect(device.run(() => call(openExam({ code })))).rejects.toThrow(/não encontrado/);
  });

  it("revelar no envio: a nota sai logo, o gabarito só na última tentativa", async () => {
    const { id, code } = await openedExam({ reveal: "envio", maxAttempts: 2 });
    const { device, state } = await guest(code, "Nina", 1);
    expect(state.done[0].score).toMatchObject({ correct: 1 });
    expect(state.done[0].review).toBeNull();
    const second = await device.run(() => call(beginExam({ id }, null)));
    expect(JSON.stringify(second)).not.toContain(SECRET);
    const end = await device.run(() => call(finishExam({ id }, second.running!.id, fill(second.running!.items, 3))));
    expect(end.done.map((d) => d.score?.correct)).toEqual([1, 3]);
    expect(end.done.every((d) => d.review?.length === 3)).toBe(true);
  });

  it("a cópia dos dados da conta respeita a nota escondida", async () => {
    const { id, code } = await openedExam();
    const ana = new Device("ana");
    await ana.run(async () => {
      const s = await call(beginExam({ code }, null));
      await call(finishExam({ id }, s.running!.id, fill(s.running!.items, 2)));
    });
    const mine = async () => (await exportUserData("ana"))!.espacoPessoal.exam_attempts.find((a) => a.examId === id)!;
    expect(await mine()).not.toHaveProperty("correct");
    actAs("prof");
    await call(closeExam(id));
    expect(await mine()).toMatchObject({ correct: 2, exam: "Prova 1" });
  });
});

describe("tempo, tentativas e repetição são do servidor", () => {
  it("depois do prazo, o que chega não entra; vale o que já estava salvo", async () => {
    const { id, code } = await openedExam({ durationMinutes: 10 });
    const eva = new Device();
    const s = await eva.run(() => call(beginExam({ code }, "Eva")));
    const answers = fill(s.running!.items, 3);
    const [a, b, c] = s.running!.items.map((q) => q.id);
    await eva.run(() => call(saveAnswers({ id }, s.running!.id, { [a]: answers[a] })));
    await startedAgo(s.running!.id, 11 * MIN);
    expect(await eva.run(() => call(saveAnswers({ id }, s.running!.id, { [b]: answers[b], [c]: answers[c] })))).toEqual({ over: true });

    const [row] = await attemptsOf(id);
    expect(row).toMatchObject({ correct: 1, total: 3 });
    // A entrega é registrada no fim do prazo, não na hora em que alguém abriu a tela.
    expect(row.submittedAt!.getTime()).toBe(row.startedAt.getTime() + 10 * MIN);
    // Já entregue: mandar de novo não muda nada.
    await eva.run(() => call(finishExam({ id }, s.running!.id, answers)));
    expect((await attemptsOf(id))[0]).toEqual(row);
    await expect(eva.run(() => call(beginExam({ code }, null)))).rejects.toThrow(/todas as tentativas/);
  });

  it("entregar atrasado também não aceita respostas novas", async () => {
    const { id, code } = await openedExam({ durationMinutes: 10 });
    const device = new Device();
    const s = await device.run(() => call(beginExam({ code }, "Rui")));
    await startedAgo(s.running!.id, 11 * MIN);
    await device.run(() => call(finishExam({ id }, s.running!.id, fill(s.running!.items, 3))));
    expect((await attemptsOf(id))[0]).toMatchObject({ correct: 0, total: 3 });
  });

  it("prova agendada não abre antes, e a que passou da hora não começa", async () => {
    const early = await openedExam({ opensAt: new Date(Date.now() + 60 * MIN).toISOString() });
    const student = new Device();
    const s = await student.run(() => call(openExam({ code: early.code })));
    expect(s).toMatchObject({ canStart: false, exam: { phase: "agendada" } });
    await expect(student.run(() => call(beginExam({ code: early.code }, "Teo")))).rejects.toThrow(/ainda não abriu/);

    actAs("prof");
    const late = await openedExam({ closesAt: new Date(Date.now() + 60 * MIN).toISOString() });
    await db.update(exams).set({ closesAt: new Date(Date.now() - MIN) }).where(eq(exams.id, late.id));
    await expect(student.run(() => call(beginExam({ code: late.code }, "Teo")))).rejects.toThrow(/encerrada/);
  });

  it("três cliques em começar criam uma tentativa só", async () => {
    const { id, code } = await openedExam({ requireLogin: true });
    expect((await new Device().run(() => call(openExam({ code })))).needsLogin).toBe(true);
    await expect(new Device().run(() => call(beginExam({ code }, "Sem conta")))).rejects.toThrow(/login/);
    actAs("ana");
    await Promise.all([beginExam({ code }, null), beginExam({ code }, null), beginExam({ code }, null)]);
    expect(await attemptsOf(id)).toHaveLength(1);
    expect((await myExams()).find((e) => e.id === id)).toMatchObject({ state: "andamento", by: "prof" });
  });

  it("duas abas salvando ao mesmo tempo não se apagam, e entregar duas vezes conta uma", async () => {
    const { id, code } = await openedExam();
    actAs("ana");
    const s = await call(beginExam({ code }, null));
    const answers = fill(s.running!.items, 3);
    await Promise.all(Object.entries(answers).map(([q, v]) => saveAnswers({ id }, s.running!.id, { [q]: v })));
    expect((await call(openExam({ id }))).running!.answers).toEqual(answers);
    await Promise.all([finishExam({ id }, s.running!.id, answers), finishExam({ id }, s.running!.id, {})]);
    expect(await attemptsOf(id)).toMatchObject([{ correct: 3, total: 3 }]);
  });

  it("encerrar no meio corrige o que já foi marcado", async () => {
    const { id, code } = await openedExam();
    const gil = new Device();
    const s = await gil.run(() => call(beginExam({ code }, "Gil")));
    const [first] = s.running!.items;
    await gil.run(() => call(saveAnswers({ id }, s.running!.id, { [first.id]: fill(s.running!.items, 3)[first.id] })));
    actAs("prof");
    expect(await call(examPulse(id))).toEqual({ running: 1, phase: "aberta" });
    await call(closeExam(id));
    expect(await attemptsOf(id)).toMatchObject([{ correct: 1, total: 3 }]);
    expect(await call(examPulse(id))).toEqual({ running: 0, phase: "encerrada" });
  });

  it("resposta sem login some em um ano; a da conta fica", async () => {
    const { id, code } = await openedExam();
    await guest(code, "Iva", 1);
    await new Device("ana").run(() => call(beginExam({ code }, null)));
    await db.update(examAttempts).set({ startedAt: new Date(Date.now() - 400 * DAY) }).where(eq(examAttempts.examId, id));
    expect((await applyRetention()).provasSemLogin).toBeGreaterThanOrEqual(1);
    expect((await attemptsOf(id)).map((a) => a.userId)).toEqual(["ana"]);
  });
});

/* ------------------------------------------------------------- quem administra */

describe("montar e administrar", () => {
  it("outro professor não alcança a prova por nenhuma ação", async () => {
    const { id, code } = await openedExam();
    await guest(code, "Bia", 2);
    const [attempt] = await attemptsOf(id);
    const before = await examRow(id);

    actAs("prof2");
    expect(await findManagedExam(await resolveStagebookScope(), id)).toBeNull();
    const tries: [string, () => Promise<unknown>][] = [
      ["salvar", () => saveExam(id, { settings: SETTINGS, items: [] })],
      ["abrir", () => publishExam(id)],
      ["voltar a rascunho", () => unpublishExam(id)],
      ["encerrar", () => closeExam(id)],
      ["trocar código", () => rotateCode(id)],
      ["duplicar", () => duplicateExam(id)],
      ["excluir", () => deleteExam(id)],
      ["exportar", () => exportResults(id)],
      ["acompanhar", () => examPulse(id)],
      ["apagar tentativa", () => deleteAttempt(id, attempt.id)],
      ["marcar", () => scheduleExam(id, {})],
      ["criar tarefa", () => createReviewTask(id, "Matemática", NOBODY)],
    ];
    for (const [name, run] of tries) await expect(call(run() as Promise<unknown>), name).rejects.toThrow(/não encontrada/);
    expect(await listExams(await resolveStagebookScope())).toEqual([]);
    await expect(call(openExam({ id }))).rejects.toThrow();
    expect(await examRow(id)).toEqual(before);
    expect(await attemptsOf(id)).toHaveLength(1);
  });

  it("id que não é id não chega ao banco", async () => {
    for (const bad of ["xyz", "' OR 1=1 --", ""]) {
      for (const run of [() => exportResults(bad), () => closeExam(bad), () => openExam({ id: bad })]) {
        const r = await run();
        expect(r.ok).toBe(false);
        // Mensagem escrita por nós, e não a genérica de falha do banco.
        expect((r as { error: string }).error).not.toMatch(/Não foi possível concluir/);
      }
    }
  });

  it("a questão do banco é relida no servidor, não aceita como veio", async () => {
    const [bank] = await call(drawQuestions({ level: 3, count: 1 }));
    const { id } = await call(createExam({}));
    await call(saveExam(id, { settings: SETTINGS, items: [{ ...bank, correct: (bank.correct + 1) % 5, statement: "trocado" }] }));
    expect((await examRow(id)).items[0]).toMatchObject({ statement: bank.statement, correct: bank.correct, bank: bank.bank });
  });

  it("depois que alguém começou, questões, ordem e login não mudam", async () => {
    const { id, code } = await openedExam();
    const { items } = await examRow(id);
    await call(saveExam(id, { settings: { ...SETTINGS, title: "Novo nome" }, items: [] }));
    expect(await examRow(id)).toMatchObject({ title: "Novo nome", items });
    await guest(code, "Hugo", 0);
    actAs("prof");
    await expect(call(unpublishExam(id))).rejects.toThrow(/já começou/);
    await call(saveExam(id, { settings: { ...SETTINGS, shuffleOptions: false, shuffleQuestions: false, requireLogin: true } }));
    expect(await examRow(id)).toMatchObject({ shuffleOptions: true, shuffleQuestions: true, requireLogin: false });
  });

  it.each([
    ["duração zero", { durationMinutes: 0 }, /Duração/],
    ["duração quebrada", { durationMinutes: 1.5 }, /Duração/],
    ["tentativas demais", { maxAttempts: 21 }, /Tentativas/],
    ["título vazio", { title: "  " }, /título/],
    ["revelação inventada", { reveal: "agora" as never }, /gabarito/],
    ["fim antes do começo", { opensAt: "2030-01-02T00:00:00Z", closesAt: "2030-01-01T00:00:00Z" }, /depois da abertura/],
    ["pasta de outra pessoa", { folderId: NOBODY }, /Pasta/],
  ])("configuração recusada: %s", async (_name, patch, why) => {
    const { id } = await call(createExam({}));
    await expect(call(saveExam(id, { settings: { ...SETTINGS, ...patch } }))).rejects.toThrow(why);
  });

  it("excluir a questão do banco próprio não mexe em prova já montada", async () => {
    await call(saveQuestion(null, { ...Q(5), statement: "Só minha?" }));
    const own = await call(searchQuestions({ source: "own", q: "Só minha" }));
    expect(own.total).toBe(1);
    const { id } = await call(createExam({}));
    await call(saveExam(id, { settings: SETTINGS, items: own.items }));
    const questionId = own.items[0].question!;
    actAs("prof2");
    await call(deleteQuestion(questionId));
    expect(await db.select().from(examQuestions).where(eq(examQuestions.id, questionId))).toHaveLength(1);
    actAs("prof");
    await call(deleteQuestion(questionId));
    expect(await db.select().from(examQuestions).where(eq(examQuestions.id, questionId))).toHaveLength(0);
    expect((await examRow(id)).items).toMatchObject([{ statement: "Só minha?" }]);
  });
});

describe("tipo de conta", () => {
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
  it.each(MATRIX)("%s, opção ligada=%s: cria=%s", async (type, on, can) => {
    const id = `m_${type}_${on}`;
    await persona(id, type, on);
    actAs(id);
    const tries = { criar: createExam({}), questão: saveQuestion(null, Q(1)), buscar: searchQuestions({ source: "bank" }), sortear: drawQuestions({ count: 1 }), importar: importQuestions([Q(1)]) };
    for (const [name, r] of Object.entries(tries)) expect((await r).ok, name).toBe(can);
    // Responder, todo mundo pode.
    expect(await myExams()).toEqual([]);
  });

  it("quem perde a criação com prova aberta ainda encerra e exporta, mas não cria", async () => {
    await persona("troca", "professor");
    actAs("troca");
    const { id, code } = await openedExam();
    const juca = new Device();
    const s = await juca.run(() => call(beginExam({ code }, "Juca")));
    await persona("troca", "competidor");
    await juca.run(() => call(finishExam({ id }, s.running!.id, fill(s.running!.items, 3))));

    actAs("troca");
    for (const run of [() => createExam({}), () => duplicateExam(id), () => saveExam(id, { settings: SETTINGS })]) {
      await expect(call(run() as Promise<unknown>)).rejects.toThrow(/não faz parte da conta/);
    }
    expect((await call(exportResults(id))).csv).toContain("Juca;3;3;100");
    await call(rotateCode(id));
    await call(closeExam(id));
    expect(await listExams(await resolveStagebookScope())).toMatchObject([{ id, answered: 1, phase: "encerrada" }]);
    await persona("troca", "professor");
    expect((await createExam({})).ok).toBe(true);
  });

  it("quem responde e troca de tipo no meio não perde nada", async () => {
    await persona("aluno", "competidor");
    const { id, code } = await openedExam();
    actAs("aluno");
    const s = await call(beginExam({ code }, null));
    const q = s.running!.items[0].id;
    await call(saveAnswers({ id }, s.running!.id, { [q]: 2 }));
    await persona("aluno", "organizador");
    expect((await call(openExam({ id }))).running!.answers).toEqual({ [q]: 2 });
  });
});

/* ------------------------------------------------------------------- equipe */

describe("prova da equipe", () => {
  let teamId: string;
  let id: string;
  const as = (u: string) => actAs(u, teamId);
  const scopeOf = async (u: string) => {
    as(u);
    return resolveStagebookScope();
  };
  const answer = async (u: string, right: number) => {
    as(u);
    const s = await call(beginExam({ id }, null));
    return call(finishExam({ id }, s.running!.id, fill(s.running!.items, right)));
  };

  beforeAll(async () => {
    await persona("tec", "mentor_tecnico", true);
    await persona("men", "mentor_tecnico");
    await persona("fora", "mentor_tecnico", true);
    // Cria no espaço dela, mas o cargo de competidor não deixa criar na equipe.
    await persona("ent", "entusiasta");
    for (const u of ["c1", "c2"]) await persona(u, "competidor");
  });
  // Equipe e prova novas por teste: antes, a prova vinha do primeiro `it`.
  beforeEach(async () => {
    teamId = await createTeam("Time", [
      { userId: "tec", role: "owner" },
      { userId: "men", role: "mentor" },
      { userId: "c1", role: "competidor" },
      { userId: "c2", role: "competidor" },
      { userId: "ent", role: "competidor" },
    ]);
    await db.delete(notifications);
    as("tec");
    ({ id } = await openedExam({ requireLogin: false }));
  });

  it("abre sem código, sempre com login, e avisa a equipe", async () => {
    expect(await examRow(id)).toMatchObject({ code: null, requireLogin: true, teamId });
    const sent = await db.select().from(notifications).where(eq(notifications.type, "exam"));
    expect(sent.map((n) => n.userId).sort()).toEqual(["c1", "c2", "ent", "men"]);
    expect(sent[0].title).toBe("Prova da equipe: Prova 1");
    await expect(call(rotateCode(id))).rejects.toThrow(/não usa código/);
  });

  it("para criar, contam o cargo e a opção da conta", async () => {
    as("men");
    await expect(call(createExam({}))).rejects.toThrow(/desligado na sua conta/);
    expect(await findManagedExam(await resolveStagebookScope(), id)).not.toBeNull();
    as("ent");
    await expect(call(createExam({}))).rejects.toThrow(/Só técnicos e mentores/);
  });

  it("competidor vê só o próprio; técnico e mentor veem todos; de fora, nada", async () => {
    const c1 = await answer("c1", 3);
    const c2 = await answer("c2", 0);
    expect(JSON.stringify(c1)).not.toContain('"c2"');
    expect(JSON.stringify(c2)).not.toContain('"c1"');
    expect((await myExams())[0]).toMatchObject({ id, state: "entregue", by: "Time", score: null });
    await expect(call(exportResults(id))).rejects.toThrow(/Só técnicos/);
    await expect(call(closeExam(id))).rejects.toThrow(/Só técnicos/);
    expect(await findManagedExam(await resolveStagebookScope(), id)).toBeNull();

    for (const u of ["tec", "men"]) {
      const { people } = await examResults((await findManagedExam(await scopeOf(u), id))!);
      expect(people.map((p) => [p.name, p.pct])).toEqual([["c1", 100], ["c2", 0]]);
    }
    actAs("fora");
    await expect(call(openExam({ id }))).rejects.toThrow(/não encontrada/);
    // Cookie da equipe sem ser membro não abre a porta.
    actAs("fora", teamId);
    await expect(call(exportResults(id))).rejects.toThrow();
    await expect(new Device().run(() => call(openExam({ id })))).rejects.toThrow();
  });

  it("busca, blocos, Trama, Rastro, fixados e avisos não mostram gabarito, nota nem rascunho", async () => {
    const { id: draft } = await call(createExam({}));
    await call(saveExam(draft, { settings: { ...SETTINGS, title: "Rascunho secreto" }, items: [Q(9)] }));
    const { id: question } = await call(saveQuestion(null, { ...Q(8), statement: "Enunciado secreto?" }));
    await call(connectResources({ sourceKind: "exam", sourceId: draft, targetKind: "exam", targetId: id }));
    await call(connectResources({ sourceKind: "question", sourceId: question, targetKind: "exam", targetId: id }));
    await answer("c2", 1);

    const everything = async (u: string) => {
      const scope = await scopeOf(u);
      const range = [new Date(Date.now() - DAY), new Date(Date.now() + DAY)] as const;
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
    const member = await everything("c1");
    expect(member).toContain("Prova 1");
    expect(member).not.toMatch(/secreto|certa \d|SEGREDO|"correct"|byTheme/);
    const staff = await everything("tec");
    expect(staff).toContain("Rascunho secreto");
    // Nem para quem pode ver a questão o bloco diz qual é a certa.
    expect(staff).not.toMatch(/SEGREDO|"correct"/);
  });

  it("a revisão da prova é conversa de técnico e mentor", async () => {
    await call(postComment("exam", id, "A resposta da 1 é a A", ["c1", "men"]));
    const mentions = await db.select().from(notifications).where(eq(notifications.type, "mention"));
    expect(mentions.map((n) => n.userId)).toEqual(["men"]);
    await expect(call(askReview("exam", id, "c1", ""))).rejects.toThrow(/Só técnicos e mentores revisam/);
    await call(askReview("exam", id, "men", "confere?"));
    expect((await call(getCollaboration("exam", id))).people.map((p) => p.id).sort()).toEqual(["men", "tec"]);
    as("c1");
    await expect(call(getCollaboration("exam", id))).rejects.toThrow(/Só técnicos/);
    await expect(call(postComment("exam", id, "oi", []))).rejects.toThrow();
  });

  it("tema fraco vira tarefa com a média da turma, sem nome de aluno", async () => {
    await answer("c1", 3);
    await answer("c2", 0);
    as("tec");
    const board = await call(createBoard("Treino"));
    await call(createReviewTask(id, "Matemática", board.id));
    const [card] = await db.select().from(boardCards).where(eq(boardCards.boardId, board.id));
    expect(card).toMatchObject({ title: "Revisar Matemática", description: "A turma acertou 50% de Matemática em “Prova 1”." });
    await expect(call(createReviewTask(id, "Tema inventado", board.id))).rejects.toThrow(/não está entre/);
    await expect(call(createReviewTask(id, "Matemática", NOBODY))).rejects.toThrow(/Quadro não encontrado/);
  });

  it("aparece no evento, no prazo e na etiqueta de quem pode", async () => {
    const event = await call(createEvent({ title: "Aulão", startAt: new Date().toISOString() }));
    await call(scheduleExam(id, { eventId: event.id }));
    expect((await call(getConnections("event", event.id))).map((c) => c.resource.title)).toEqual(["Prova 1"]);
    await call(saveExam(id, { settings: { ...SETTINGS, closesAt: new Date(Date.now() + 60 * MIN).toISOString() } }));
    const tag = await call(createTag("Regional"));
    await call(toggleResourceTag("exam", id, tag.id) as Promise<unknown>);
    const scope = await scopeOf("c1");
    expect(await deadlinesInRange(scope, new Date(), new Date(Date.now() + DAY))).toMatchObject([
      { kind: "exam", title: "Prova 1", href: `/dashboard/minhas-provas/${id}` },
    ]);
    await expect(call(toggleResourceTag("exam", id, tag.id) as Promise<unknown>)).rejects.toThrow();
  });

  it("quem sai da equipe perde a prova dela, até a que já respondeu", async () => {
    await answer("c2", 3);
    await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, "c2")));
    actAs("c2");
    expect((await myExams()).map((e) => e.id)).not.toContain(id);
    await expect(call(openExam({ id }))).rejects.toThrow(/não encontrada/);
  });
});

/* --------------------------------------------------------------------- aulas */

describe("aulas e planos", () => {
  const doc = async (title: string, content: unknown = { root: { children: [] } }) =>
    (await db.insert(documents).values({ userId: "prof", title, content, createdBy: "prof" } as never).returning())[0];
  const lesson = async (title: string, content?: unknown) => {
    const d = await doc(title, content);
    await call(markTeachingDoc(d.id, "aula"));
    return { id: d.id, slug: (await call(publishLesson(d.id))).slug };
  };

  it("a página publicada não leva bloco vivo, script nem link interno", async () => {
    const content = templateToEditorState(LESSON) as { root: { children: unknown[] } };
    const [asset] = await db
      .insert(engrenaAssets)
      .values({ userId: "prof", objectKey: "k1", fileName: "a.png", contentType: "image/png", size: 1, category: "imagem", createdBy: "prof" } as never)
      .returning();
    content.root.children.push(
      { type: "stagebook-embed", embedKind: "kanban-card", label: "Tarefa interna", refId: "x" },
      { type: "synced-block", syncId: "x" },
      { type: "stagebook-image", assetId: asset.id, alt: "robô" },
      {
        type: "paragraph",
        children: [
          { type: "text", text: "<script>alert(1)</script>", format: 0 },
          { type: "page-mention", docId: NOBODY, title: "Outra" },
        ],
      },
    );
    const { slug } = await lesson("Sensores", content);
    actAs(null);
    const page = (await getPublicLesson(slug))!;
    expect(page).toMatchObject({ title: "Sensores", by: "prof" });
    expect(page.html).toContain("/obr/simulador?arena=ex:iniciante");
    expect(page.html).toContain(`/api/aula/${slug}/${asset.id}`);
    expect(page.html).not.toMatch(/Tarefa interna|<script>|\/dashboard\//);
    // Só a imagem que está na versão no ar é pública.
    expect(await lessonImage(slug, asset.id)).toMatchObject({ key: "k1" });
    expect(await lessonImage(slug, NOBODY)).toBeNull();
  });

  it("publicar tira uma foto: o rascunho não vaza, e tirar do ar é na hora", async () => {
    const { id, slug } = await lesson("Versão no ar");
    await db.update(documents).set({ title: "Rascunho novo" }).where(eq(documents.id, id));
    expect((await getPublicLesson(slug))!.title).toBe("Versão no ar");
    actAs("prof2");
    await expect(call(unpublishLesson(id))).rejects.toThrow(/não encontrada/);
    expect(await getPublicLesson(slug)).not.toBeNull();
    actAs("prof");
    await call(unpublishLesson(id));
    expect(await getPublicLesson(slug)).toBeNull();
    const [saved] = await db.select().from(teachingDocs).where(eq(teachingDocs.documentId, id));
    expect(saved.publishedContent).toBeNull();
  });

  it("aula na lixeira sai do ar; plano não publica", async () => {
    const { id, slug } = await lesson("A");
    await db.update(documents).set({ deletedAt: new Date() }).where(eq(documents.id, id));
    expect(await getPublicLesson(slug)).toBeNull();
    const plan = await doc("P");
    await call(markTeachingDoc(plan.id, "plano"));
    await expect(call(publishLesson(plan.id))).rejects.toThrow(/Só aulas/);
    const template = JSON.stringify(templateToEditorState(LESSON_PLAN));
    for (const part of ["Objetivo", "Duração", "Materiais", "Etapas", "Avaliação"]) expect(template).toContain(part);
  });

  it("atividade importada vira aula com o desafio, sem HTML nem javascript:", async () => {
    const [a] = resolveActivities(activitiesFromText(`${ACTIVITIES_MD}\n[clique](javascript:alert(1)) <img src=x onerror=alert(1)>`, "x.md"));
    const { slug } = await lesson(a.title, activityToEditorState(a));
    const { html } = (await getPublicLesson(slug))!;
    expect(html).toContain('href="/obr/simulador?arena=ex:iniciante"');
    expect(html).toMatch(/<h2[^>]*>Objetivo/);
    expect(html).toContain("<ol");
    expect(html).not.toMatch(/javascript:|<img/);
  });
});

/* --------------------------------------------------------------- importação */

describe("importar questões", () => {
  const good = Array.from({ length: 3 }, (_, i) => Q(100 + i, "Importadas"));
  const total = async () => (await db.select().from(examQuestions)).length;

  it("vai para o banco ou direto para uma prova, só com os campos conhecidos", async () => {
    expect(await call(importQuestions(good))).toEqual({ added: 3 });
    expect((await call(searchQuestions({ source: "own", theme: "Importadas" }))).total).toBe(3);
    const { id } = await call(createExam({ kind: "simulado", title: "Prova do PDF", questions: [{ ...good[0], bank: "n3-01", id: "x", extra: "<script>" }] }));
    const row = await examRow(id);
    expect(row).toMatchObject({ title: "Prova do PDF", kind: "simulado", status: "draft", items: [{ statement: "Pergunta 100?", correct: 0 }] });
    expect(row.items[0]).not.toHaveProperty("bank");
    expect(row.items[0]).not.toHaveProperty("extra");
  });

  it.each([
    ["sem gabarito", [good[0], { ...good[1], correct: null }], /Questão 2: falta marcar/],
    ["gabarito fora da lista", [{ ...good[0], correct: 7 }], /falta marcar/],
    ["alternativa vazia", [{ ...good[0], options: ["a", ""] }], /em branco/],
    ["acima do teto", Array(201).fill(good[0]), /até 200/],
    ["lista vazia", [], /Nenhuma/],
    ["não é lista", "x", /Nenhuma/],
  ])("%s: nada entra", async (_name, bad, why) => {
    const before = await total();
    await expect(call(importQuestions(bad))).rejects.toThrow(why);
    expect(await total()).toBe(before);
  });

  it("prova criada de um arquivo tem o teto de questões da prova", async () => {
    await expect(call(createExam({ questions: Array(61).fill(good[0]) }))).rejects.toThrow(/até 60/);
  });

  it("na equipe, só técnico e mentor importam, e a questão não aparece para o competidor", async () => {
    await persona("tec_imp", "mentor_tecnico", true);
    await persona("ent_imp", "entusiasta");
    const team = await createTeam("Imp", [
      { userId: "tec_imp", role: "owner" },
      { userId: "ent_imp", role: "competidor" },
    ]);
    actAs("ent_imp", team);
    await expect(call(importQuestions(good))).rejects.toThrow(/Só técnicos/);
    actAs("tec_imp", team);
    await call(importQuestions(good));
    actAs("ent_imp", team);
    expect(await call(searchLinkable("Pergunta 100"))).toEqual([]);
  });
});
