// Integridade do LabTest: o que o navegador manda nunca vira dado gravado sem
// conferência, e na equipe cada membro só apaga o que é seu.
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { anatixFrames, anatixSessions, testExecutions, tests } from "@/db/schema";
import { MISSIONS_CATALOG } from "@/lib/data/static-data";
import { createTest, createTestExecution, deleteTest, updateLabTestStatus, updateTestStatus, type CreateTestInput } from "@/features/labtest/actions/create";
import { getLabTestViewData, getTestEditData, updateTestCompletion, updateTestDetails, updateTestPlan } from "@/features/labtest/actions/labtest";
import { createTestConclusion, createTestVersion, deleteTestConclusion, getTestJournal } from "@/features/labtest/actions/versions";
import { getStrategyComparison } from "@/features/labtest/actions/compare";
import { linkStudyToTest, listTestLinks, unlinkTests } from "@/features/labtest/actions/links";
import {
  appendAnatixFrames,
  createAnatixLab,
  deleteAnatixLab,
  deleteAnatixSession,
  endAnatixSession,
  getAnatixLab,
  getAnatixSessionFrames,
  startAnatixSession,
} from "@/features/labtest/anatix/actions";
import { buildReport, csvCell, fileSlug, pageBreaks, reportCsv, safeCuts } from "@/features/labtest/lib/report";
import { missionMaxPoints } from "@/features/labtest/lib/fll-analysis";
import type { FllMissionDefinition } from "@/features/labtest/lib/fll";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser, joinLeagues } from "./helpers/db";

const SEASON = "unearthed" in MISSIONS_CATALOG ? "unearthed" : Object.keys(MISSIONS_CATALOG)[0];
const catalog = MISSIONS_CATALOG[SEASON] as unknown as FllMissionDefinition[];
const robotMissions = catalog.filter((m) => /^M\d+$/.test(m.id)).slice(0, 3);

const custom = (name = "Sensor de cor"): CreateTestInput => ({
  mode: "custom",
  name,
  params: [{ id: "p1", name: "leitura", type: "number" }],
});
const fllRound = (runMode = "round"): CreateTestInput => ({
  mode: "runs",
  name: "Round",
  competitionId: "fll",
  season: SEASON,
  runMode,
  missionOrder: robotMissions.map((m) => m.id),
  answers: {},
});

let teamId: string;
beforeAll(async () => {
  await applySchema();
  await createUser("ana");
  await joinLeagues("ana", ["FLL"]);
  teamId = await createTeam("Alfa", [
    { userId: "tecnica", role: "owner" },
    { userId: "bia", role: "competidor" },
    { userId: "caio", role: "competidor" },
  ]);
});
beforeEach(() => actAs("ana"));

const stored = async (id: string) => (await db.select().from(testExecutions).where(eq(testExecutions.id, id)))[0].results as Record<string, any>;

describe("id inválido", () => {
  // Sem a conferência, o Postgres recusa o id e a pessoa lê só "Não foi possível concluir a ação".
  const cases: [string, () => Promise<unknown>][] = [
    ["ver", () => getLabTestViewData("xyz")],
    ["mudar o estado", () => updateTestStatus("xyz", "concluido")],
    ["começar", () => updateLabTestStatus({ testId: "xyz", status: "em_andamento" })],
    ["excluir", () => deleteTest("xyz")],
    ["lançar", () => createTestExecution({ testId: "xyz", results: {} })],
    ["editar", () => updateTestDetails("xyz", { name: "a" })],
    ["mudar metas", () => updateTestPlan("xyz", {} as never)],
    ["concluir", () => updateTestCompletion("xyz", "complete")],
    ["abrir o diário", () => getTestJournal("xyz")],
    ["comparar", () => getStrategyComparison("xyz")],
    ["ver vínculos", () => listTestLinks("xyz")],
    ["desligar", () => unlinkTests("xyz", "xyz")],
    ["ligar", () => linkStudyToTest({ fromTestId: "xyz", toTestId: "abc" })],
  ];
  it.each(cases)("%s: responde que o teste não existe", async (_name, run) => {
    await expect(call(run() as Promise<never>)).rejects.toThrow(/Teste não encontrado/);
  });

  it("a edição devolve null e o Anatix diz o que não achou", async () => {
    expect(await getTestEditData("xyz")).toBeNull();
    await expect(call(deleteAnatixLab("xyz"))).rejects.toThrow("Laboratório Anatix não encontrado");
    await expect(call(getAnatixSessionFrames("xyz"))).rejects.toThrow("Sessão Anatix não encontrada");
  });

  it("versão, conclusão e pasta", async () => {
    const t = await call(createTest(custom()));
    await expect(call(createTestConclusion(t.id, { kind: "descoberta", body: "a", versionId: "xyz" }))).rejects.toThrow("Versão inválida");
    await expect(call(deleteTestConclusion(t.id, "xyz"))).rejects.toThrow("Id da conclusão inválido");
    await expect(call(updateTestDetails(t.id, { name: "a", folderId: "xyz" }))).rejects.toThrow("Pasta inválida");
    await expect(call(createTest({ ...custom(), folderId: "xyz" }))).rejects.toThrow("Pasta inválida");
  });
});

describe("criação", () => {
  it("nome e descrição têm o mesmo limite da edição", async () => {
    await expect(call(createTest(custom("x".repeat(101))))).rejects.toThrow("no máximo 100");
    await expect(call(createTest({ ...custom(), description: "x".repeat(201) }))).rejects.toThrow("no máximo 200");
  });

  it("motores: teto, sem repetição, e dupla precisa de dois", async () => {
    const motors = (motores: string[], motorTestType: "individual" | "duplas" = "duplas") =>
      call(createTest({ mode: "calibrabot", calibraMode: "motores", name: "M", motores, motorTestType }));
    await expect(motors(Array.from({ length: 500 }, (_, i) => `m${i}`))).rejects.toThrow("de 1 a 12");
    await expect(motors(["A", "A"])).rejects.toThrow("de 1 a 12");
    await expect(motors(["A"])).rejects.toThrow("pelo menos 2");
    const ok = await motors(["A", "B", "C"]);
    expect((ok.config as { pares: unknown[] }).pares).toHaveLength(3);
  });

  it("ângulo e distância precisam ser números", async () => {
    await expect(
      call(createTest({ mode: "calibrabot", calibraMode: "giroscópio", name: "G", giroAngle: Number.NaN, giroAnalysis: ["erro"] })),
    ).rejects.toThrow("ângulo");
    await expect(
      call(createTest({ mode: "calibrabot", calibraMode: "pid", name: "P", pidDistance: "30" as never, pidParams: ["k_p"] })),
    ).rejects.toThrow("distância");
  });
});

describe("estado", () => {
  it("não grava um estado que não existe", async () => {
    const t = await call(createTest(custom()));
    await expect(call(updateLabTestStatus({ testId: t.id, status: "<b>oi</b>" }))).rejects.toThrow("Estado do teste inválido");
    // Rótulo antigo ("Em andamento") é gravado pelo código, não como veio.
    const up = await call(updateLabTestStatus({ testId: t.id, status: "Em andamento" }));
    expect(up.status).toBe("em_andamento");
  });
});

describe("round da FLL", () => {
  const best = robotMissions.map((m) => missionMaxPoints(m));
  const zero = Object.fromEntries(robotMissions.map((m, order) => [m.id, { missionId: m.id, order, value: 0, subAnswers: {}, objectiveAnswers: {} }]));

  it("o placar gravado é o do servidor, não o que o navegador mandou", async () => {
    const t = await call(createTest(fllRound()));
    const run = await call(
      createTestExecution({
        testId: t.id,
        results: {
          answers: zero,
          missions: Object.keys(zero),
          precisionDiscs: { total: 6, remaining: 0, used: 6 },
          round: { total: 9999, missionsTotal: 9999, inspectionPoints: 500, precisionPoints: 9, seconds: 99999 },
        },
      }),
    );
    const { round } = await stored(run.id);
    expect(round).toMatchObject({ total: 0, missionsTotal: 0, inspectionPoints: 0, precisionPoints: 0, seconds: 150 });
    const view = await call(getLabTestViewData(t.id));
    expect(view.entries[0].roundTotal).toBe(0);
  });

  it("uma resposta fora da faixa não passa do máximo da missão", async () => {
    const t = await call(createTest(fllRound()));
    const answers = Object.fromEntries(
      robotMissions.map((m, order) => [m.id, { missionId: m.id, order, value: 9999, subAnswers: { lixo: 9 }, extra: "x".repeat(50) }]),
    );
    const run = await call(createTestExecution({ testId: t.id, results: { answers, lixo: 1, round: { total: 1, seconds: 90 } } }));
    const saved = await stored(run.id);
    expect(saved.round.total).toBeLessThanOrEqual(best.reduce((a, b) => a + b, 0));
    expect(saved).not.toHaveProperty("lixo");
    expect(JSON.stringify(saved)).not.toContain("xxxxx");
  });

  it("mantém respostas, tempo das marcações e discos", async () => {
    const t = await call(createTest(fllRound()));
    const id = robotMissions[0].id;
    const run = await call(
      createTestExecution({
        testId: t.id,
        results: {
          answers: { ...zero, [id]: { ...zero[id], value: 1, firstMarkSeconds: 42, markedAfterTime: false } },
          precisionDiscs: { remaining: 4 },
          round: { total: 0, seconds: 120 },
        },
      }),
    );
    const saved = await stored(run.id);
    expect(saved.answers[id]).toMatchObject({ value: 1, firstMarkSeconds: 42 });
    expect(saved.precisionDiscs).toEqual({ total: 6, remaining: 4, used: 2 });
    expect(saved.round.firstMarks[id]).toEqual({ seconds: 42, afterTime: false });
    expect(saved.round.precisionPoints).toBeGreaterThan(0);
  });
});

describe("medições", () => {
  it("motores, giroscópio e PID só aceitam número", async () => {
    const t = await call(
      createTest({ mode: "calibrabot", calibraMode: "motores", name: "M", motores: ["A"], motorTestType: "individual" }),
    );
    await expect(call(createTestExecution({ testId: t.id, results: { A__rotacao: "alta" } }))).rejects.toThrow("precisam ser números");
    await expect(call(createTestExecution({ testId: t.id, results: { A__rotacao: 210 } }))).resolves.toBeTruthy();
  });
  it("a observação tem teto", async () => {
    const t = await call(createTest(custom()));
    const run = await call(createTestExecution({ testId: t.id, results: { leitura: 1 }, notes: "a".repeat(50_000) }));
    expect(run.notes).toHaveLength(2000);
  });
});

describe("equipe: membro só apaga o que é seu", () => {
  it("conclusões", async () => {
    actAs("bia", teamId);
    const t = await call(createTest(custom()));
    const c = await call(createTestConclusion(t.id, { kind: "descoberta", body: "Garra solta" }));
    actAs("caio", teamId);
    await expect(call(deleteTestConclusion(t.id, c.id))).rejects.toThrow("Só técnicos e mentores");
    expect((await call(getTestJournal(t.id))).conclusions).toHaveLength(1);
    actAs("tecnica", teamId);
    await call(deleteTestConclusion(t.id, c.id));
    expect((await call(getTestJournal(t.id))).conclusions).toHaveLength(0);
  });

  it("laboratórios e sessões do Anatix", async () => {
    actAs("bia", teamId);
    const lab = await call(createAnatixLab({ name: "Bancada" }));
    const { sessionId } = await call(startAnatixSession({ labId: lab.id }));
    actAs("caio", teamId);
    await expect(call(deleteAnatixSession(sessionId))).rejects.toThrow("Só técnicos e mentores");
    await expect(call(deleteAnatixLab(lab.id))).rejects.toThrow("Só técnicos e mentores");
    actAs("bia", teamId);
    await call(deleteAnatixSession(sessionId));
    await call(deleteAnatixLab(lab.id));
  });

  it("outra pessoa, fora da equipe, não alcança nada", async () => {
    actAs("bia", teamId);
    const t = await call(createTest(custom()));
    const lab = await call(createAnatixLab({ name: "Reservado" }));
    actAs("ana");
    await expect(call(createTestVersion(t.id, { name: "v2" } as never))).rejects.toThrow("Teste não encontrado");
    await expect(call(startAnatixSession({ labId: lab.id }))).rejects.toThrow("não encontrado");
  });
});

describe("Anatix", () => {
  const frames = [{ k: "V", t: 1, name: "dist", value: 3 }];

  it("reenviar o mesmo lote não duplica os dados", async () => {
    const lab = await call(createAnatixLab({ name: "L1" }));
    const { sessionId } = await call(startAnatixSession({ labId: lab.id }));
    await call(appendAnatixFrames({ sessionId, batch: 0, frames }));
    await call(appendAnatixFrames({ sessionId, batch: 0, frames }));
    await call(appendAnatixFrames({ sessionId, batch: 1, frames }));
    expect(await db.select().from(anatixFrames).where(eq(anatixFrames.sessionId, sessionId))).toHaveLength(2);
    expect((await call(getAnatixSessionFrames(sessionId))).frames).toHaveLength(2);
  });

  it("número fora do inteiro do banco não derruba a gravação, e encerrar duas vezes não reescreve", async () => {
    const lab = await call(createAnatixLab({ name: "L2" }));
    const { sessionId } = await call(startAnatixSession({ labId: lab.id, protocolVersion: 1.5, baudRate: 1e12 }));
    const end = (frameCount: number) =>
      call(endAnatixSession({ sessionId, frameCount, invalidFrames: Number.NaN, droppedFrames: 9e15, summary: {} as never }));
    await end(10);
    await end(99);
    const [row] = await db.select().from(anatixSessions).where(eq(anatixSessions.id, sessionId));
    expect(row).toMatchObject({ protocolVersion: 1, baudRate: null, frameCount: 10, invalidFrames: 0, droppedFrames: 0 });
  });

  it("conta todas as sessões, não só as 20 da tela", async () => {
    const lab = await call(createAnatixLab({ name: "L3" }));
    await db.insert(anatixSessions).values(Array.from({ length: 23 }, () => ({ labId: lab.id, userId: "ana" })));
    const data = await getAnatixLab(lab.id);
    expect(data.lab.sessionCount).toBe(23);
    expect(data.sessions).toHaveLength(20);
  });
});

describe("relatório", () => {
  it("run da FLL sai com os pontos de cada missão e o total", async () => {
    const t = await call(createTest(fllRound("run-completa")));
    const m = robotMissions.find((x) => missionMaxPoints(x) > 0)!;
    const answers = { [m.id]: { missionId: m.id, order: 0, value: 1, subAnswers: {} } };
    await call(createTestExecution({ testId: t.id, results: { answers, precisionDiscs: { remaining: 6 } } }));
    const view = await call(getLabTestViewData(t.id));
    const report = buildReport(view, catalog);
    expect(report.hasTotal).toBe(true);
    expect(report.rows[0].total).toBe(view.entries[0].roundTotal);
    expect(report.rows[0].total).toBeGreaterThan(0);
    const col = report.columns.findIndex((c) => c.fieldKey === m.id);
    expect(typeof report.rows[0].cells[col]).toBe("number");
    expect(reportCsv(report)).not.toContain("[object Object]");
  });

  it("calibração não ganha um total inventado", async () => {
    const t = await call(createTest(custom()));
    await call(createTestExecution({ testId: t.id, results: { leitura: 1.5 }, notes: '=HYPERLINK("http://x";"a")' }));
    const report = buildReport(await call(getLabTestViewData(t.id)), null);
    expect(report.hasTotal).toBe(false);
    const [head, line] = reportCsv(report).slice(1).split("\r\n");
    expect(head).toBe("#;Data;leitura;Comentários");
    expect(line).toMatch(/^1;\d\d\/\d\d\/\d{4} \d\d:\d\d;1,5;"'=HYPERLINK/);
  });

  it("células, nome do arquivo e quebra de página", () => {
    expect([null, true, -2.5, "+55", 'a;"b"', Number.NaN].map(csvCell)).toEqual(["", "Sim", "-2,5", "'+55", '"a;""b"""', ""]);
    expect(fileSlug("Precisão do PID #2")).toBe("precisao-do-pid-2");
    expect(fileSlug("日本")).toBe("teste");
    // Linhas encostadas podem ser separadas; bloco dentro de bloco, ou lado a lado, não.
    expect(safeCuts([{ top: 0, bottom: 40 }, { top: 40, bottom: 80 }])).toEqual([40, 80]);
    expect(safeCuts([{ top: 0, bottom: 100 }, { top: 20, bottom: 40 }, { top: 50, bottom: 130 }, { top: 150, bottom: 160 }])).toEqual([130, 160]);
    // Corta no fim da linha mais próxima do limite; sem linha por perto, no limite.
    expect(pageBreaks(250, 100, [40, 90, 95, 180])).toEqual([95, 180, 250]);
    expect(pageBreaks(250, 100, [10])).toEqual([100, 200, 250]);
    expect(pageBreaks(80, 100, [])).toEqual([80]);
  });
});
