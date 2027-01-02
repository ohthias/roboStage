import { beforeAll, describe, expect, it } from "vitest";
import { emptyRound } from "@/features/leagues/obr/score/lib/scoring";
import { buildObrResult, emptyAttempts, OBR_EDITION } from "@/features/labtest/lib/obr";
import { sampleProject } from "@/features/quickbrick/arena-builder/lib/project";
import { classifyTest, extractSync, type ExecutionRow, type TestRow } from "@/features/quickbrick/obr-resgate/lib/labtest-extract";
import {
  dropFailuresOf,
  mergeFailures,
  sanitizeContributions,
  sanitizeLinks,
  totalContributions,
  withSynced,
} from "@/features/quickbrick/obr-resgate/lib/labtest-sync";
import { estimate, sanitizeRows } from "@/features/quickbrick/obr-resgate/lib/challenges";
import { summarizeDiagram } from "@/features/quickbrick/notebook/lib/notebook";
import { listObrLabTests, syncObrLabTests } from "@/features/quickbrick/obr-resgate/actions";
import { db } from "@/db/client";
import { testExecutions, tests } from "@/db/schema/labtest";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const exec = (n: number, results: unknown): ExecutionRow => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  executionNumber: n,
  results,
  createdAt: new Date(`2026-12-1${n}T12:00:00Z`),
});

function roundResult(vivas: number, chegada: boolean) {
  const round = emptyRound();
  round.hazards.gaps = 1;
  round.hazards.gangorras = 1;
  round.chegada = chegada;
  return buildObrResult({
    round,
    attempts: { ...emptyAttempts(), gaps: 2, gangorras: 1 },
    failures: [
      { t: 30, kind: "falha", tile: { board: 1, cell: 7 }, checkpoint: 1, element: "gap" },
      { t: 60, kind: "falha", tile: null, checkpoint: 2 },
    ],
    rescue: {
      entrySec: 100,
      captureAttempts: 3,
      deposits: Array.from({ length: vivas }, (_, i) => ({ t: 120 + i, kind: "viva" as const, area: "correta" as const })),
    },
    elapsedSec: 200,
  });
}

const ROUND_TEST: TestRow = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Rodadas regional",
  mode: "runs",
  config: { edition: OBR_EDITION, arena: sampleProject() },
};

describe("classificação dos testes do LabTest", () => {
  it("reconhece Competitivo, CalibraBot da OBR e Personalizado; ignora o resto", () => {
    expect(classifyTest(ROUND_TEST)?.kind).toBe("rodada");
    expect(classifyTest({ mode: "runs", config: { protocol: { id: "obr.rescue.ramps", version: 1 }, competition: { id: "obr", modality: "rescue" } } })).toMatchObject({ kind: "protocolo", detail: "Rampas" });
    expect(classifyTest({ mode: "calibrabot", config: { tipo: "biblioteca", biblioteca: "obr-resgate", preset: "obr-gap", presetNome: "Gap e perda de linha" } })).toMatchObject({ kind: "calibrabot", preset: "obr-gap" });
    expect(classifyTest({ mode: "calibrabot", config: { tipo: "obr", preset: "obr-verde" } })?.kind).toBe("calibrabot");
    expect(classifyTest({ mode: "calibrabot", config: { tipo: "biblioteca", biblioteca: "ftc", preset: "x" } })).toBeNull();
    expect(classifyTest({ mode: "runs", config: { missions: ["M01"] } })).toBeNull();
    expect(classifyTest({ mode: "custom", config: { parametros: [{ nome: "passou", tipo: "boolean" }] } })).toMatchObject({ kind: "personalizado", detail: "1 parâmetro" });
  });
});

describe("extração das execuções", () => {
  it("Percurso completo: perigos, chegada, vítimas, falhas no ladrilho e a arena do teste", () => {
    const p = extractSync(ROUND_TEST, [exec(1, { obrRound: roundResult(2, true) }), exec(2, { obrRound: roundResult(1, false) })])!;
    expect(p.challenges.gap).toEqual({ attempts: 4, successes: 2 });
    expect(p.challenges.gangorra).toEqual({ attempts: 2, successes: 2 });
    expect(p.challenges.chegada).toEqual({ attempts: 2, successes: 1 });
    expect(p.challenges["vitima-viva"]).toEqual({ attempts: 4, successes: 3 });
    expect(p.failures).toHaveLength(4);
    expect(p.failures[0]).toMatchObject({ tile: { board: 1, cell: 7 }, element: "gap", session: "LabTest · Rodadas regional #1" });
    expect(p.failures[1]).toMatchObject({ tile: null, unplaced: true, element: "outro", note: "checkpoint 2" });
    expect(p.failures.every((f) => f.source?.testId === ROUND_TEST.id)).toBe(true);
    expect(p.arena?.boards).toHaveLength(3);
  });

  it("CalibraBot: gap, verde, rampa/gangorra e falhas sem local", () => {
    const gap = extractSync(
      { id: "g", name: "Gap", mode: "calibrabot", config: { tipo: "biblioteca", biblioteca: "obr-resgate", preset: "obr-gap" } },
      [exec(1, { tentativas: 8, reencontrou: 6 }), exec(2, [{ fieldKey: "tentativas", value: 4 }, { fieldKey: "reencontrou", value: 4 }])],
    )!;
    expect(gap.challenges.gap).toEqual({ attempts: 12, successes: 10 });
    expect(gap.failures.map((f) => f.element)).toEqual(["gap", "gap"]);
    expect(gap.failures.every((f) => f.unplaced)).toBe(true);

    const verde = extractSync(
      { id: "v", name: "Verde", mode: "calibrabot", config: { tipo: "obr", preset: "obr-verde" } },
      [exec(1, { tent_t: 5, acerto_t: 5, tent_beco: 4, acerto_beco: 2 })],
    )!;
    expect(verde.challenges.intersecao).toEqual({ attempts: 9, successes: 7 });

    const rampa = extractSync(
      { id: "r", name: "Rampa", mode: "calibrabot", config: { tipo: "biblioteca", biblioteca: "obr-resgate", preset: "obr-rampa" } },
      [exec(1, { obstaculo: "Gangorra", passou: false }), exec(2, { obstaculo: "Rampa (subida)", passou: true })],
    )!;
    expect(rampa.challenges).toEqual({ gangorra: { attempts: 1, successes: 0 }, rampa: { attempts: 1, successes: 1 } });

    const seguidor = extractSync(
      { id: "s", name: "PID", mode: "calibrabot", config: { tipo: "biblioteca", biblioteca: "obr-resgate", preset: "obr-seguidor" } },
      [exec(1, { saidas_linha: 3 })],
    )!;
    expect(seguidor.challenges).toEqual({});
    expect(seguidor.failures.map((f) => f.element)).toEqual(["perda-linha", "perda-linha", "perda-linha"]);
    expect(seguidor.notes[0]).toMatch(/não tem desafio equivalente/);
  });

  it("Protocolo do Competitivo: razão do elemento e tipos de falha", () => {
    const p = extractSync(
      {
        id: "o",
        name: "Obstáculos",
        mode: "runs",
        config: { protocol: { id: "obr.rescue.obstacles", version: 1 }, competition: { id: "obr", modality: "rescue" }, settings: { obstaculos: 3 }, goals: [] },
      },
      [
        exec(1, { protocol: { protocolId: "obr.rescue.obstacles", values: { superados: 2 }, failures: ["colisao"], outcome: "failure" } }),
        exec(2, { protocol: { protocolId: "obr.rescue.obstacles", values: { superados: 3 }, failures: [], valid: false } }),
      ],
    )!;
    expect(p.challenges.obstaculo).toEqual({ attempts: 3, successes: 2 });
    expect(p.failures.map((f) => f.element)).toEqual(["obstaculo"]);
  });

  it("Personalizado: precisa de mapeamento; lê sim/não ou tentativas + acertos", () => {
    const test: TestRow = { id: "c", name: "Garra nova", mode: "custom", config: { parametros: [{ nome: "pegou", tipo: "boolean" }, { nome: "tent", tipo: "number" }, { nome: "ok", tipo: "number" }] } };
    const runs = [exec(1, { pegou: true, tent: 5, ok: 4 }), exec(2, { pegou: "false", tent: 3, ok: 3 }), exec(3, { tent: 2 })];
    expect(extractSync(test, runs)!.notes[0]).toMatch(/Escolha o desafio/);
    const b = extractSync(test, runs, { challenge: "vitima-viva", read: "boolean", field: "pegou" })!;
    expect(b.challenges["vitima-viva"]).toEqual({ attempts: 2, successes: 1 });
    expect(b.failures).toHaveLength(1);
    const c = extractSync(test, runs, { challenge: "obstaculo", read: "counts", attemptsField: "tent", successesField: "ok" })!;
    expect(c.challenges.obstaculo).toEqual({ attempts: 10, successes: 7 });
  });
});

describe("mescla nos diagramas", () => {
  it("sincronizar de novo troca só o que veio do mesmo teste; desvincular apaga", () => {
    const first = extractSync(ROUND_TEST, [exec(1, { obrRound: roundResult(2, true) })])!;
    const manual = { id: "m1", tile: { board: 2, cell: 1 }, element: "obstaculo" as const, session: null, note: null, at: new Date().toISOString() };
    let failures = mergeFailures([manual], [first]);
    expect(failures).toHaveLength(3);
    const again = extractSync(ROUND_TEST, [exec(1, { obrRound: roundResult(2, true) }), exec(2, { obrRound: roundResult(0, false) })])!;
    failures = mergeFailures(failures, [again]);
    expect(failures).toHaveLength(5);
    expect(failures[0]).toBe(manual);
    expect(dropFailuresOf(failures, ROUND_TEST.id)).toEqual([manual]);
  });

  it("tabela soma o manual e o LabTest sem misturar", () => {
    const links = sanitizeLinks([
      { testId: "a", name: "A", kind: "calibrabot", detail: "Gap", syncedAt: null, executions: 2 },
      { testId: "x", name: "lixo", kind: "inventado" },
    ]);
    expect(links.map((l) => l.testId)).toEqual(["a"]);
    const contributions = sanitizeContributions({ a: { gap: { attempts: 10, successes: 12 } }, b: { gap: { attempts: 1, successes: 1 } } }, links);
    expect(contributions).toEqual({ a: { gap: { attempts: 10, successes: 10 } } });
    const rows = sanitizeRows([{ id: "gap", count: 2, attempts: 5, successes: 0 }]);
    const combined = withSynced(rows, totalContributions(contributions));
    expect(combined.find((r) => r.id === "gap")).toMatchObject({ attempts: 15, successes: 10 });
    expect(rows.find((r) => r.id === "gap")).toMatchObject({ attempts: 5, successes: 0 });
    expect(estimate(combined).pathExpected).toBeGreaterThan(estimate(rows).pathExpected);
    expect(summarizeDiagram("desafios-resgate", { rows, labtest: links, contributions })).toMatch(/1 do LabTest$/);
  });
});

describe("Server Actions de sincronização", () => {
  const OWNER = "sync-owner";
  const OTHER = "sync-other";
  let teamId = "";
  let roundId = "";
  let calibraId = "";
  let otherId = "";

  beforeAll(async () => {
    await applySchema();
    await createUser(OTHER);
    teamId = await createTeam("Equipe Resgate", [{ userId: OWNER, role: "owner" }]);
    const [round] = await db
      .insert(tests)
      .values({ userId: OWNER, teamId, name: "Rodadas", mode: "runs", config: ROUND_TEST.config })
      .returning({ id: tests.id });
    const [calibra] = await db
      .insert(tests)
      .values({ userId: OWNER, teamId, name: "Gap", mode: "calibrabot", config: { tipo: "biblioteca", biblioteca: "obr-resgate", preset: "obr-gap" } })
      .returning({ id: tests.id });
    await db.insert(tests).values({ userId: OWNER, teamId, name: "FLL", mode: "runs", config: { missions: ["M01"] } });
    const [other] = await db
      .insert(tests)
      .values({ userId: OTHER, name: "Do outro", mode: "calibrabot", config: { tipo: "obr", preset: "obr-gap" } })
      .returning({ id: tests.id });
    roundId = round.id;
    calibraId = calibra.id;
    otherId = other.id;
    await db.insert(testExecutions).values([
      { testId: roundId, executionNumber: 1, results: { obrRound: roundResult(2, true) } },
      { testId: calibraId, executionNumber: 1, results: { tentativas: 6, reencontrou: 5 } },
    ]);
  });

  it("lista só os testes da OBR Resgate do espaço atual, com contagem e arena", async () => {
    actAs(OWNER, teamId);
    const list = await call(listObrLabTests());
    expect(list.map((t) => t.name).sort()).toEqual(["Gap", "Rodadas"]);
    expect(list.find((t) => t.id === roundId)).toMatchObject({ kind: "rodada", executions: 1 });
    expect(list.find((t) => t.id === roundId)?.arena?.boards).toHaveLength(3);
  });

  it("sincroniza os testes do espaço e marca os de fora como não encontrados", async () => {
    actAs(OWNER, teamId);
    const { payloads, missing } = await call(
      syncObrLabTests([{ testId: roundId }, { testId: calibraId }, { testId: otherId }]),
    );
    expect(missing).toEqual([otherId]);
    expect(payloads.find((p) => p.testId === calibraId)?.challenges.gap).toEqual({ attempts: 6, successes: 5 });
    expect(payloads.find((p) => p.testId === roundId)?.failures).toHaveLength(2);
    await expect(call(syncObrLabTests([{ testId: "nao-e-uuid" }]))).rejects.toThrow();
  });
});
