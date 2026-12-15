import { beforeAll, describe, expect, it } from "vitest";
import { MISSIONS_CATALOG, FUTURE_EDITION_DATA } from "@/lib/data/static-data";
import { getProtocol } from "@/features/labtest/competitions/registry";
import { attachCatalogSnapshot } from "@/features/labtest/competitions/fll/catalog.server";
import { buildCatalogSnapshot } from "@/features/labtest/competitions/fll/catalog-snapshot";
import { rulesHash, type ChallengeMission } from "@/features/labtest/competitions/fll/catalog";
import { buildProtocolConfig, parseProtocolRecord, readStoredRecord } from "@/features/labtest/protocols/runtime";
import { analyzeProtocol, breakdown, type AnalyzedAttempt } from "@/features/labtest/analytics/summary";
import { summarizeGroup, type ExecutionFacts } from "@/features/labtest/analytics/compare";
import { normalizeObrResult } from "@/features/labtest/lib/obr";
import { createProtocolTest, createTest, createTestExecution } from "@/features/labtest/actions/create";
import { getStrategyComparison } from "@/features/labtest/actions/compare";
import { linkStudyToTest, listTestLinks, unlinkTests } from "@/features/labtest/actions/links";
import type { ProtocolRecord, ProtocolTestConfig } from "@/features/labtest/core/types";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser, joinLeagues } from "./helpers/db";

const attempt = (n: number, record: ProtocolRecord): AnalyzedAttempt => ({
  id: `e${n}`,
  executionNumber: n,
  createdAt: new Date(2026, 0, n).toISOString(),
  versionId: null,
  record,
});
const metric = (a: ReturnType<typeof analyzeProtocol>, key: string) => a.metrics.find((m) => m.metric.key === key);

const SEASON = "bioglow";
const challenge = MISSIONS_CATALOG[SEASON] as ChallengeMission[];
const M02 = challenge.find((m) => m.id === "M02")!; // range 0–3 → 0/10/20/30
const M03 = challenge.find((m) => m.id === "M03")!;

/* ================================================== catálogo FLL Challenge */

describe("FLL Challenge · missões do catálogo oficial", () => {
  const build = (protocolId: string, settings: Record<string, unknown>) =>
    buildProtocolConfig({ protocolId, settings }, attachCatalogSnapshot);

  it("copia só as missões escolhidas, com temporada e hash das regras", () => {
    const { config } = build("fll.challenge.run", { temporada: SEASON, missoes: "M03,M02" });
    expect(config.catalog).toMatchObject({ source: "fll-challenge", season: SEASON });
    expect(config.catalog!.missions.map((m) => m.id)).toEqual(["M03", "M02"]);
    expect(config.catalog!.hash).toBe(rulesHash([M03, M02]));
  });

  it("recusa missão inexistente, repetida ou que não é do robô", () => {
    expect(() => build("fll.challenge.run", { temporada: SEASON, missoes: "M02,M02" })).toThrow("duas vezes");
    expect(() => build("fll.challenge.run", { temporada: SEASON, missoes: "M99" })).toThrow("não existe");
    expect(() => build("fll.challenge.single-mission", { temporada: SEASON, missao: "GP" })).toThrow("não existe");
  });

  it("recalcula os pontos no servidor pelo snapshot, ignorando o que o cliente mandou", () => {
    const { config } = build("fll.challenge.run", { temporada: SEASON, missoes: "M02,M03" });
    const record = parseProtocolRecord(config, {
      outcome: "partial",
      missions: [
        { missionId: "M02", status: "success", answer: { value: 2, subAnswers: {} }, points: 999 },
        { missionId: "M03", status: "failure", failure: "garra" },
      ],
    });
    expect(record.missions?.find((m) => m.missionId === "M02")?.points).toBe(20);
    expect(record.missions?.find((m) => m.missionId === "M03")?.points).toBeNull();
    expect(record.rules).toEqual({ season: SEASON, hash: config.catalog!.hash });
  });

  it("rejeita duplicidade, missão de fora e critério fora do regulamento", () => {
    const { config } = build("fll.challenge.run", { temporada: SEASON, missoes: "M02" });
    const base = { outcome: "success" };
    expect(() =>
      parseProtocolRecord(config, { ...base, missions: [{ missionId: "M02", status: "success" }, { missionId: "M02", status: "failure" }] }),
    ).toThrow("duas vezes");
    expect(() => parseProtocolRecord(config, { ...base, missions: [{ missionId: "M03", status: "success" }] })).toThrow("não pertence");
    expect(() =>
      parseProtocolRecord(config, { ...base, missions: [{ missionId: "M02", status: "success", answer: { value: 7, subAnswers: {} } }] }),
    ).toThrow("Critérios inválidos");
  });

  it("missão individual: registro rápido não guarda critérios, o detalhado pontua", () => {
    const { config } = build("fll.challenge.single-mission", { temporada: SEASON, missao: "M02" });
    const quick = parseProtocolRecord(config, {
      outcome: "success",
      detail: "quick",
      missions: [{ missionId: "M02", status: "success", answer: { value: 3, subAnswers: {} } }],
    });
    expect(quick.detail).toBe("quick");
    expect(quick.missions?.[0]).toMatchObject({ status: "success", answer: null, points: null });
    const detailed = parseProtocolRecord(config, {
      outcome: "success",
      detail: "detailed",
      missions: [{ missionId: "M02", status: "success", answer: { value: 3, subAnswers: {} } }],
    });
    expect(detailed.missions?.[0].points).toBe(30);
  });

  it("uma mudança futura no catálogo não altera o histórico", () => {
    const original = JSON.parse(JSON.stringify(challenge)) as ChallengeMission[];
    const snap = buildCatalogSnapshot("fll-challenge", { temporada: SEASON, missoes: "M02" }, { challenge: { [SEASON]: original }, futureEdition: FUTURE_EDITION_DATA });
    // O teste guarda uma cópia (JSON no banco); depois o arquivo muda a pontuação.
    const stored = JSON.parse(JSON.stringify(snap)) as NonNullable<typeof snap>;
    original.find((m) => m.id === "M02")!.points = [0, 1, 2, 3];
    const config = { ...buildProtocolConfig({ protocolId: "fll.challenge.run", settings: { temporada: SEASON, missoes: "M02" } }).config, catalog: stored } as ProtocolTestConfig;
    const record = parseProtocolRecord(config, { outcome: "success", missions: [{ missionId: "M02", status: "success", answer: { value: 2, subAnswers: {} } }] });
    expect(record.missions?.[0].points).toBe(20);
    const changed = buildCatalogSnapshot("fll-challenge", { temporada: SEASON, missoes: "M02" }, { challenge: { [SEASON]: original }, futureEdition: FUTURE_EDITION_DATA });
    expect(changed!.hash).not.toBe(stored.hash);
  });

  it("análise por missão: taxa de conclusão, pontos e pontos perdidos", () => {
    const { config, protocol } = build("fll.challenge.run", { temporada: SEASON, missoes: "M02,M03" });
    const ctx = { settings: config.settings, catalog: config.catalog };
    const recs = [
      parseProtocolRecord(config, {
        outcome: "success",
        missions: [
          { missionId: "M02", status: "success", answer: { value: 3, subAnswers: {} } },
          { missionId: "M03", status: "success", answer: { value: 1, subAnswers: {} } },
        ],
      }),
      parseProtocolRecord(config, {
        outcome: "partial",
        missions: [
          { missionId: "M02", status: "partial", answer: { value: 1, subAnswers: {} } },
          { missionId: "M03", status: "skipped" },
        ],
      }),
    ].map((r, i) => attempt(i + 1, r));
    const rows = breakdown(protocol, ctx, recs);
    const m02 = rows.find((r) => r.key === "M02")!;
    expect(m02.n).toBe(2);
    expect(m02.cells.find((c) => c.label === "Pontos médios")?.value).toBe(20);
    expect(m02.cells.find((c) => c.label === "Pontos perdidos")?.value).toBe(10);
  });
});

/* ================================================== Future Edition */

describe("FLL Future Edition · catálogo próprio", () => {
  const fe = FUTURE_EDITION_DATA.missions[0];
  const counter = fe.objectives.find((o) => o.type === "counter")!;

  it("usa o future-edition.json, nunca o catálogo da Challenge", () => {
    const { config } = buildProtocolConfig({ protocolId: "fll.future-edition.single-mission", settings: { missao: fe.id } }, attachCatalogSnapshot);
    expect(config.catalog).toMatchObject({ source: "fll-future-edition", season: FUTURE_EDITION_DATA.season });
    expect(() =>
      buildProtocolConfig({ protocolId: "fll.future-edition.single-mission", settings: { missao: "M02" } }, attachCatalogSnapshot),
    ).toThrow("Future Edition");
  });

  it("pontua pelos objetivos da missão e valida limites", () => {
    const { config } = buildProtocolConfig({ protocolId: "fll.future-edition.single-mission", settings: { missao: fe.id } }, attachCatalogSnapshot);
    const rec = parseProtocolRecord(config, {
      outcome: "success",
      detail: "detailed",
      missions: [{ missionId: fe.id, status: "success", objectives: { [counter.id]: 2 } }],
    });
    expect(rec.missions?.[0].points).toBe(2 * (counter.pointsPerUnit ?? 0));
    expect(() =>
      parseProtocolRecord(config, {
        outcome: "success",
        detail: "detailed",
        missions: [{ missionId: fe.id, status: "success", objectives: { [counter.id]: 99 } }],
      }),
    ).toThrow("Objetivos inválidos");
  });

  it("cooperação: responsabilidades por participante e tempo parado (sem dado ≠ zero)", () => {
    const { config, protocol } = buildProtocolConfig({
      protocolId: "fll.future-edition.cooperation",
      settings: {
        participantes: [{ id: "r1", name: "Robô 1" }, { id: "r2", name: "Robô 2" }],
        responsabilidades: [
          { id: "f1", name: "Levar espécie", dono: "r1" },
          { id: "f2", name: "Abrir árvore", dono: "r2" },
        ],
      },
    });
    expect(() =>
      parseProtocolRecord(config, { outcome: "success", participants: [{ participantId: "r1", done: ["zz"] }] }),
    ).toThrow("Responsabilidade inválida");
    const rec = parseProtocolRecord(config, {
      outcome: "success",
      participants: [
        { participantId: "r1", done: ["f1"], waitSec: 4 },
        { participantId: "r2", done: [] },
      ],
    });
    expect(rec.participants?.find((p) => p.participantId === "r2")?.waitSec).toBeNull();
    const a = analyzeProtocol(protocol, config.settings, [], [attempt(1, rec)]);
    expect(metric(a, "duties_done")?.value).toBe(50);
  });
});

/* ================================================== OBR */

describe("OBR Resgate · elementos da pista como acontecimentos da rodada", () => {
  it("só o percurso completo fica disponível; os elementos antigos continuam legíveis", () => {
    expect(getProtocol("obr.rescue.full-course")?.status).toBe("available");
    for (const id of ["obr.rescue.obstacles", "obr.rescue.ramps", "obr.rescue.intersections", "obr.rescue.victims", "obr.rescue.rescue-area"]) {
      expect(getProtocol(id)?.status).toBe("deprecated");
    }
  });

  it("a falha guarda o elemento da pista e descarta valores desconhecidos", () => {
    const raw = (element: string) => ({
      round: { hazards: {}, victims: {}, checkpoints: [], elapsedSec: 60 },
      failures: [{ t: 10, kind: "falha", element }],
    });
    const ok = normalizeObrResult(raw("rampa"));
    const bad = normalizeObrResult(raw("teletransporte"));
    expect(ok?.failures[0].element).toBe("rampa");
    expect(bad?.failures[0].element).toBeNull();
  });
});

describe("OBR Artística · marcação rápida dos acontecimentos", () => {
  const { config, protocol } = buildProtocolConfig({
    protocolId: "obr.artistic.sync",
    settings: {
      eventos: [
        { name: "Trilha", expectedSec: 0 },
        { name: "Robô entra", expectedSec: 5 },
        { name: "Luz", expectedSec: 20 },
      ],
    },
  });
  const [a, b, c] = (config.settings.eventos as { id: string }[]).map((e) => e.id);

  it("aceita os cinco status e recusa outros", () => {
    expect(() => parseProtocolRecord(config, { events: [{ eventId: a, actualSec: null, status: "talvez" }] })).toThrow();
    const rec = parseProtocolRecord(config, {
      events: [
        { eventId: a, actualSec: null, status: "ok" },
        { eventId: b, actualSec: null, status: "late" },
      ],
    });
    expect(rec.events?.find((e) => e.eventId === c)?.status ?? null).toBeNull();
  });

  it("taxa no tempo usa só eventos marcados (o não marcado é sem dado)", () => {
    const rec = parseProtocolRecord(config, {
      events: [
        { eventId: a, actualSec: null, status: "ok" },
        { eventId: b, actualSec: null, status: "missed" },
      ],
    });
    const an = analyzeProtocol(protocol, config.settings, [], [attempt(1, rec)]);
    expect(metric(an, "events_ok")?.value).toBe(50);
    expect(metric(an, "events_missed")?.value).toBe(50);
    expect(metric(an, "events_ok")?.n).toBe(1);
  });

  it("descontinuados continuam interpretáveis depois do registro", () => {
    const old = buildProtocolConfig(
      { protocolId: "obr.artistic.choreography", settings: { movimentos: [{ name: "Giro" }] } },
      undefined,
      { allowDeprecated: true },
    );
    expect(old.protocol.status).toBe("deprecated");
    const [giro] = old.config.settings.movimentos as { id: string }[];
    const rec = parseProtocolRecord(old.config, { outcome: "success", items: [{ itemId: giro.id, done: true }] });
    const stored = readStoredRecord(JSON.parse(JSON.stringify(rec)));
    expect(stored?.protocolId).toBe("obr.artistic.choreography");
    const a = analyzeProtocol(old.protocol, old.config.settings, [], [attempt(1, stored!)]);
    expect(a.valid).toBe(1);
  });
});

/* ================================================== FTC */

describe("FTC · TeleOp e regulamento", () => {
  it("contadores por minuto e pontuação pelos pontos de cada ação", () => {
    const { config, protocol } = buildProtocolConfig({
      protocolId: "ftc.main.teleop",
      settings: {
        ruleset: "ftc.biobuzz",
        contadores: [
          { id: "pont", name: "Pontuado", kind: "acao", pontos: 3 },
          { id: "erro", name: "Erro", kind: "erro" },
        ],
      },
    });
    expect(() => parseProtocolRecord(config, { values: { tempo: 60 }, counters: { outro: 1 } })).toThrow("não pertence");
    const rec = parseProtocolRecord(config, { values: { tempo: 60 }, counters: { pont: 10, erro: 2 } });
    const a = analyzeProtocol(protocol, config.settings, [], [attempt(1, rec)]);
    expect(metric(a, "points_per_minute")?.value).toBe(30);
    expect(metric(a, "errors_per_minute")?.value).toBe(2);
    expect(metric(a, "operational_efficiency")?.value).toBeCloseTo(83.33, 1);
  });

  it("dispersão só aparece com amostra mínima", () => {
    const { config, protocol } = buildProtocolConfig({
      protocolId: "ftc.main.autonomous",
      settings: { rotina: "R", ruleset: "ftc.biobuzz", objetivos: [{ name: "LEAVE" }] },
    });
    const rec = (p: number) => parseProtocolRecord(config, { outcome: "success", values: { pontos: p } });
    const two = analyzeProtocol(protocol, config.settings, [], [attempt(1, rec(10)), attempt(2, rec(20))]);
    expect(metric(two, "pontos__cv")?.value).toBeNull();
    const three = analyzeProtocol(protocol, config.settings, [], [attempt(1, rec(10)), attempt(2, rec(20)), attempt(3, rec(30))]);
    expect(metric(three, "pontos__cv")?.value).not.toBeNull();
  });
});

/* ================================================== comparação */

describe("Comparação de estratégias · indicadores por grupo", () => {
  const fact = (testId: string, score: number | null, timeSec: number | null, day = 1): ExecutionFacts => ({
    testId,
    createdAt: new Date(2026, 0, day).toISOString(),
    valid: true,
    score,
    timeSec,
    success: null,
    failures: 0,
  });

  it("sem placar não vira zero; consistência só com 3+; planejado separado do observado", () => {
    const facts = [fact("a", 100, 150), fact("a", 120, 150), fact("a", null, 150), fact("b", 80, 100), fact("b", 90, 100), fact("b", 100, 100)];
    const a = summarizeGroup({ id: "g1", name: "A", testIds: ["a"], plannedScore: 130 }, facts);
    expect(a).toMatchObject({ n: 3, scoreN: 2, scoreMean: 110, consistency: null, plannedGap: -20 });
    const b = summarizeGroup({ id: "g2", name: "B", testIds: ["b"], plannedScore: null }, facts);
    expect(b.consistency).not.toBeNull();
    expect(b.plannedGap).toBeNull();
    expect(b.pointsPerMinute).toBe(54);
  });

  it("respeita o período configurado", () => {
    const facts = [fact("a", 100, 60, 1), fact("a", 50, 60, 20)];
    const g = summarizeGroup({ id: "g", name: "A", testIds: ["a"], plannedScore: null }, facts, { from: "2026-01-10" });
    expect(g).toMatchObject({ n: 1, scoreMean: 50 });
  });
});

/* ================================================== servidor (PGlite) */

describe("Competitivo · servidor", () => {
  beforeAll(async () => {
    await applySchema();
    await createUser("user_rita");
    await createUser("user_outro");
    await joinLeagues("user_rita", ["FLL", "FTC", "OBR"]);
    await joinLeagues("user_outro", ["FLL", "FTC", "OBR"]);
  });

  it("protege contra salvar a mesma tentativa duas vezes", async () => {
    actAs("user_rita");
    const test = await call(
      createProtocolTest({ name: "Treino", protocolId: "ftc.main.objective-drill", settings: { objetivo: "Estacionar" } }),
    );
    const payload = { protocol: { cycles: [{ durationSec: 2, success: true }], clientKey: "abcdEFGH1234" } };
    await call(createTestExecution({ testId: test.id, results: payload }));
    await expect(call(createTestExecution({ testId: test.id, results: payload }))).rejects.toThrow("já foi salva");
    await call(createTestExecution({ testId: test.id, results: { protocol: { ...payload.protocol, clientKey: "outraChave99" } } }));
  });

  it("cria missão individual com o snapshot do catálogo e guarda as fontes ligadas", async () => {
    actAs("user_rita");
    const test = await call(
      createProtocolTest({
        name: "M02",
        protocolId: "fll.challenge.single-mission",
        settings: { temporada: SEASON, missao: "M02" },
        sources: [{ tool: "arena-builder", id: "p1", name: "Mesa", updatedAt: null, summary: "" }, { tool: "x", id: "y" }],
      }),
    );
    const config = test.config as ProtocolTestConfig;
    expect(config.catalog?.missions.map((m) => m.id)).toEqual(["M02"]);
    expect(config.sources?.map((s) => s.tool)).toEqual(["arena-builder"]);
    expect(test.season).toBeNull();
  });

  it("comparação: só testes do próprio espaço e da mesma modalidade", async () => {
    actAs("user_outro");
    const foreign = await call(
      createProtocolTest({ name: "Alheio", protocolId: "ftc.main.autonomous", settings: { rotina: "R", ruleset: "ftc.biobuzz", objetivos: [{ name: "L" }] } }),
    );
    actAs("user_rita");
    const a = await call(
      createProtocolTest({ name: "Rotina A", protocolId: "ftc.main.autonomous", settings: { rotina: "A", ruleset: "ftc.biobuzz", objetivos: [{ name: "L" }] } }),
    );
    const b = await call(
      createProtocolTest({ name: "Rotina B", protocolId: "ftc.main.autonomous", settings: { rotina: "B", ruleset: "ftc.biobuzz", objetivos: [{ name: "L" }] } }),
    );
    const fll = await call(createProtocolTest({ name: "FLL", protocolId: "fll.challenge.single-mission", settings: { temporada: SEASON, missao: "M03" } }));
    for (const [testId, pts] of [[a.id, 10], [a.id, 20], [b.id, 30]] as const) {
      await call(createTestExecution({ testId, results: { protocol: { outcome: "success", values: { pontos: pts } } } }));
    }
    const groups = (x: string, y: string) => ({ groups: [{ name: "A", testIds: [x] }, { name: "B", testIds: [y], plannedScore: 25 }] });

    await expect(
      call(createProtocolTest({ name: "C", protocolId: "ftc.main.strategy", settings: {}, compare: groups(a.id, foreign.id) })),
    ).rejects.toThrow();
    await expect(
      call(createProtocolTest({ name: "C", protocolId: "ftc.main.strategy", settings: {}, compare: groups(a.id, fll.id) })),
    ).rejects.toThrow();

    const cmp = await call(createProtocolTest({ name: "A × B", protocolId: "ftc.main.strategy", settings: {}, compare: groups(a.id, b.id) }));
    const data = await call(getStrategyComparison(cmp.id));
    expect(data.groups.map((g) => [g.name, g.n, g.scoreMean, g.plannedGap])).toEqual([
      ["A", 2, 15, null],
      ["B", 1, 30, 5],
    ]);
    await expect(
      call(createTestExecution({ testId: cmp.id, results: { protocol: { outcome: "success" } } })),
    ).rejects.toThrow();

    actAs("user_outro");
    await expect(call(getStrategyComparison(cmp.id))).rejects.toThrow("sem permissão");
  });

  it("liga um estudo do CalibraBot a um teste competitivo, sem atravessar espaços", async () => {
    actAs("user_rita");
    const comp = await call(
      createProtocolTest({ name: "Percurso", protocolId: "ftc.main.autonomous", settings: { rotina: "R", ruleset: "ftc.biobuzz", objetivos: [{ name: "L" }] } }),
    );
    const study = await call(createTest({ mode: "calibrabot", calibraMode: "pid", name: "Seguidor de linha", pidDistance: 50, pidParams: ["kp"] }));
    await expect(call(linkStudyToTest({ fromTestId: study.id, toTestId: comp.id }))).rejects.toThrow("Competitivo");
    await call(linkStudyToTest({ fromTestId: comp.id, toTestId: study.id, failure: "Leitura de cor errada" }));
    const fromComp = await call(listTestLinks(comp.id));
    expect(fromComp).toMatchObject([{ direction: "investigated-by", failure: "Leitura de cor errada", other: { id: study.id } }]);
    const fromStudy = await call(listTestLinks(study.id));
    expect(fromStudy[0]).toMatchObject({ direction: "investigates", other: { id: comp.id } });

    actAs("user_outro");
    await expect(call(listTestLinks(comp.id))).rejects.toThrow("sem permissão");
    await expect(call(unlinkTests(fromComp[0].id, comp.id))).rejects.toThrow("sem permissão");

    actAs("user_rita");
    await call(unlinkTests(fromComp[0].id, comp.id));
    expect(await call(listTestLinks(comp.id))).toEqual([]);
  });
});
