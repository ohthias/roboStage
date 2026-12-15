import { describe, expect, it } from "vitest";
import {
  COMPETITIONS,
  RULESETS,
  allModalities,
  availableProtocols,
  getProtocol,
  getRuleset,
  modalitiesForLeague,
} from "@/features/labtest/competitions/registry";
import { ENGINES } from "@/features/labtest/engines";
import {
  buildProtocolConfig,
  flattenRecord,
  parseProtocolRecord,
  resolveTestProtocol,
} from "@/features/labtest/protocols/runtime";
import { median, stdDev, summarize, wilsonLowerBound } from "@/features/labtest/core/statistics";
import {
  analyzeProtocol,
  breakdown,
  compareVersions,
  goalMet,
  stageBottlenecks,
  type AnalyzedAttempt,
} from "@/features/labtest/analytics/summary";
import { modeFromParam } from "@/features/labtest/modes";
import { parseListFilters } from "@/features/labtest/lib/list-filters";
import type { ProtocolRecord, ProtocolTestConfig } from "@/features/labtest/core/types";

const attempt = (n: number, record: ProtocolRecord, versionId: string | null = null): AnalyzedAttempt => ({
  id: `e${n}`,
  executionNumber: n,
  createdAt: new Date(2026, 0, n).toISOString(),
  versionId,
  record,
});

describe("registry de competições", () => {
  it("tem ids estáveis, únicos e motores existentes", () => {
    const ids = COMPETITIONS.flatMap((c) => c.modalities.flatMap((m) => m.protocols.map((p) => p.id)));
    expect(new Set(ids).size).toBe(ids.length);
    for (const { competition, modality } of allModalities()) {
      for (const p of modality.protocols) {
        expect(p.id.startsWith(`${competition.id}.${modality.id}.`)).toBe(true);
        expect(p.competition).toBe(competition.id);
        expect(p.modality).toBe(modality.id);
        expect(ENGINES[p.engine]).toBeDefined();
        if (p.status === "available" && !p.legacy && !p.compares) {
          expect(p.metrics.length).toBeGreaterThan(0);
          expect(p.metrics.some((m) => m.key === p.view.primaryMetric)).toBe(true);
        }
      }
    }
  });

  it("representa as cinco modalidades pedidas, sem FRC/WRO", () => {
    const names = allModalities().map(({ competition, modality }) => `${competition.id}/${modality.id}`);
    expect(names).toEqual(["fll/challenge", "fll/future-edition", "obr/rescue", "obr/artistic", "ftc/main"]);
    for (const { modality } of allModalities()) expect(availableProtocols(modality).length).toBeGreaterThan(0);
  });

  it("FTC: treino de aliança disponível e ligado à Estratégia da Aliança", () => {
    const ftc = allModalities().find((m) => m.modality.id === "main")!.modality;
    const alliance = getProtocol("ftc.main.alliance")!;
    expect(alliance.status).toBe("available");
    expect(alliance.features).toContain("alliance-import");
    expect(availableProtocols(ftc).map((p) => p.id)).toContain("ftc.main.alliance");
  });

  it("reconhece a liga do usuário sem confundir FTC com FLL Challenge", () => {
    const ids = (code: string, name: string) =>
      modalitiesForLeague({ code, name }).map((m) => `${m.competition.id}/${m.modality.id}`);
    expect(ids("FTC", "FIRST Tech Challenge")).toEqual(["ftc/main"]);
    expect(ids("FLL", "FIRST LEGO League Challenge")).toEqual(["fll/challenge"]);
    expect(ids("FLL-FE", "FLL Future Edition")).toEqual(["fll/future-edition"]);
    expect(ids("OBR", "Olimpíada Brasileira de Robótica")).toEqual(["obr/rescue", "obr/artistic"]);
  });
});

describe("testes antigos (compatibilidade)", () => {
  it("ganham o protocolo equivalente pelo formato do config", () => {
    expect(resolveTestProtocol({ mode: "runs", config: { edition: "future-edition" } })?.id).toBe("fll.future-edition.match");
    expect(resolveTestProtocol({ mode: "runs", config: { edition: "obr-resgate" } })?.id).toBe("obr.rescue.full-course");
    expect(resolveTestProtocol({ mode: "runs", config: { runMode: "round", missions: ["M01"] } })?.id).toBe("fll.challenge.round-230");
    expect(resolveTestProtocol({ mode: "runs", config: { runMode: "run-completa", missions: [] } })?.id).toBe("fll.challenge.full-round");
    expect(resolveTestProtocol({ mode: "runs", config: { missions: ["M01"] } })?.id).toBe("fll.challenge.sortie");
    expect(resolveTestProtocol({ mode: "calibrabot", config: { tipo: "pid" } })).toBeNull();
  });

  it("filtro da lista aceita ?modo=competitivo e o legado ?modo=runs", () => {
    expect(modeFromParam("competitivo")).toBe("runs");
    expect(parseListFilters({ modo: "competitivo" }).mode).toBe("runs");
    expect(parseListFilters({ modo: "runs" }).mode).toBe("runs");
  });

  it("protocolos legados não são criados pelo fluxo novo", () => {
    expect(() => buildProtocolConfig({ protocolId: "fll.challenge.round-230", settings: {} })).toThrow("fluxo da competição");
  });
});

describe("estatística", () => {
  it("usa desvio amostral, mediana e ignora ausentes (sem virar zero)", () => {
    expect(median([3, 1, 2, null])).toBe(2);
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(stdDev([5])).toBeNull();
    const s = summarize([10, null, 0, 20]);
    expect(s).toMatchObject({ n: 4, withValue: 3, missing: 1, mean: 10, min: 0, max: 20 });
  });

  it("confiabilidade cresce com a amostra para a mesma taxa", () => {
    expect(wilsonLowerBound(9, 10)!).toBeLessThan(wilsonLowerBound(90, 100)!);
    expect(wilsonLowerBound(0, 0)).toBeNull();
  });

  it("metas: maximizar, minimizar e aproximar", () => {
    expect(goalMet(80, { target: 75, direction: "maximize" })).toBe(true);
    expect(goalMet(12, { target: 10, direction: "minimize" })).toBe(false);
    expect(goalMet(98, { target: 100, direction: "target" })).toBe(true);
    expect(goalMet(null, { target: 1, direction: "maximize" })).toBeNull();
  });
});

describe("OBR Artística · Sincronização", () => {
  const { config, protocol } = buildProtocolConfig({
    protocolId: "obr.artistic.sync",
    settings: {
      eventos: [
        { name: "Trilha", expectedSec: 0, kind: "audio" },
        { name: "Robô entra", expectedSec: 5, kind: "robo" },
        { name: "Luz", expectedSec: 20, kind: "luz" },
      ],
      tolerancia: 0.5,
    },
    goals: [{ metric: "sync_abs_error", target: 0.4 }],
  });
  const [trilha, robo, luz] = (config.settings.eventos as { id: string }[]).map((e) => e.id);

  it("gera ids estáveis para os eventos e aplica a direção padrão da meta", () => {
    expect([trilha, robo, luz]).toEqual(["trilha", "robo-entra", "luz"]);
    expect(config.goals).toEqual([{ metric: "sync_abs_error", target: 0.4, direction: "minimize" }]);
  });

  it("calcula atrasos, adiantamentos, erro absoluto e eventos corretos", () => {
    const record = parseProtocolRecord(config, {
      events: [
        { eventId: trilha, actualSec: 0.1 },
        { eventId: robo, actualSec: 6 },
        { eventId: luz, actualSec: 19.5 },
      ],
    });
    const a = analyzeProtocol(protocol, config.settings, config.goals, [attempt(1, record)]);
    const value = (k: string) => a.metrics.find((m) => m.metric.key === k)?.value;
    expect(value("sync_abs_error")).toBeCloseTo((0.1 + 1 + 0.5) / 3, 2);
    expect(value("sync_delay")).toBeCloseTo(0.55, 2);
    expect(value("sync_advance")).toBeCloseTo(0.5, 2);
    expect(value("sync_on_time")).toBeCloseTo(66.67, 1);
    expect(a.metrics.find((m) => m.metric.key === "sync_abs_error")?.goal?.met).toBe(false);
  });

  it("evento que não aconteceu fica sem dado, não conta como zero", () => {
    const record = parseProtocolRecord(config, { events: [{ eventId: trilha, actualSec: 0 }] });
    expect(record.events?.find((e) => e.eventId === luz)?.actualSec).toBeNull();
    const rows = breakdown(protocol, config.settings, [attempt(1, record)]);
    const row = rows.find((r) => r.key === luz)!;
    expect(row.n).toBe(0);
    expect(row.cells.find((c) => c.label === "Sem marcação")?.value).toBe(1);
  });

  it("rejeita evento que não pertence ao teste", () => {
    expect(() => parseProtocolRecord(config, { events: [{ eventId: "intruso", actualSec: 1 }] })).toThrow("não pertence");
  });
});

describe("FTC · Simulação de partida", () => {
  const { config } = buildProtocolConfig({ protocolId: "ftc.main.match", settings: { ruleset: "ftc.biobuzz" } });

  it("recalcula o placar no servidor pelo regulamento BIOBUZZ", () => {
    const record = parseProtocolRecord(config, {
      match: { elements: { auto_leave: 2, auto_tips: 1, teleop_tips: 2, garden: 4, minor_fouls: 1 }, score: { total: 9999 } },
    });
    // AUTO: 2×3 + 20 = 26; TELEOP: 2×20 + 4×1 = 44.
    expect(record.match?.score).toMatchObject({ total: 70, byPhase: { auto: 26, teleop: 44 }, penalties: 5 });
    expect(getRuleset("ftc.biobuzz")?.phases.map((p) => p.durationSec)).toEqual([30, 8, 120]);
  });

  it("valida os limites de cada elemento", () => {
    expect(() => parseProtocolRecord(config, { match: { elements: { auto_leave: 3 } } })).toThrow("entre 0 e 2");
  });

  it("exige temporada conhecida", () => {
    expect(() => buildProtocolConfig({ protocolId: "ftc.main.match", settings: { ruleset: "frc.x" } })).toThrow();
    expect(RULESETS.every((r) => r.competition && r.version >= 1)).toBe(true);
  });
});

describe("FTC · Ciclos", () => {
  const { config, protocol } = buildProtocolConfig({
    protocolId: "ftc.main.cycles",
    settings: { etapas: [{ name: "Coleta" }, { name: "Pontuação" }], meta_ciclo: 8 },
  });
  const [coleta, pontuacao] = (config.settings.etapas as { id: string }[]).map((e) => e.id);

  it("calcula média, melhor/pior ciclo, taxa, ciclos por minuto e gargalo", () => {
    const record = parseProtocolRecord(config, {
      cycles: [
        { durationSec: 10, success: true, stages: { [coleta]: 4, [pontuacao]: 6 } },
        { durationSec: 8, success: true, stages: { [coleta]: 3, [pontuacao]: 5 } },
        { durationSec: 12, success: false, failure: "intake" },
      ],
    });
    const a = analyzeProtocol(protocol, config.settings, [], [attempt(1, record)]);
    const v = (k: string) => a.metrics.find((m) => m.metric.key === k)?.value;
    expect(v("cycle_mean")).toBe(9);
    expect(v("cycle_best")).toBe(8);
    expect(v("cycle_worst")).toBe(10);
    expect(v("cycle_success")).toBeCloseTo(66.67, 1);
    expect(v("cycles_per_minute")).toBe(4); // 2 sucessos em 30 s
    expect(a.failures).toEqual([{ id: "intake", label: "Falha na coleta", count: 1 }]);
    expect(stageBottlenecks(config.settings, "etapas", [attempt(1, record)])[0]).toMatchObject({ id: pontuacao, mean: 5.5 });
  });

  it("recusa ciclo sem duração ou com falha desconhecida", () => {
    expect(() => parseProtocolRecord(config, { cycles: [] })).toThrow("ao menos um ciclo");
    expect(() => parseProtocolRecord(config, { cycles: [{ durationSec: 0, success: true }] })).toThrow();
    expect(() => parseProtocolRecord(config, { cycles: [{ durationSec: 3, success: false, failure: "x" }] })).toThrow();
  });
});

describe("Mecanismos (descontinuado: o histórico continua interpretável)", () => {
  it("não cria teste novo e aponta para o CalibraBot", () => {
    expect(() =>
      buildProtocolConfig({ protocolId: "fll.challenge.mechanism", settings: { mecanismos: [{ name: "Garra A" }] } }),
    ).toThrow("descontinuado");
    expect(getProtocol("fll.challenge.mechanism")?.deprecated?.calibrabot).toBe(true);
  });

  const { config, protocol } = buildProtocolConfig(
    { protocolId: "fll.challenge.mechanism", settings: { mecanismos: [{ name: "Garra A" }, { name: "Garra B" }] } },
    undefined,
    { allowDeprecated: true },
  );
  const [garraA, garraB] = (config.settings.mecanismos as { id: string }[]).map((m) => m.id);
  const rec = (mecanismo: string, outcome: "success" | "failure", t: number, failures: string[] = []) =>
    parseProtocolRecord(config, { outcome, failures, values: { mecanismo, tempo_acionamento: t } });

  it("exige o resultado e um mecanismo da configuração", () => {
    expect(() => parseProtocolRecord(config, { values: { mecanismo: garraA } })).toThrow("resultado");
    expect(() => parseProtocolRecord(config, { outcome: "success", values: { mecanismo: "outra" } })).toThrow("Opção inválida");
  });

  it("separa falhas mecânicas e de programação, agrupa por mecanismo e compara versões", () => {
    const attempts = [
      attempt(1, rec(garraA, "failure", 2, ["mecanica"]), null),
      attempt(2, rec(garraA, "success", 1.5), null),
      attempt(3, rec(garraB, "success", 1), "v2"),
      attempt(4, rec(garraB, "failure", 1.2, ["programacao"]), "v2"),
      attempt(5, { ...rec(garraB, "failure", 9), valid: false }, "v2"),
    ];
    const a = analyzeProtocol(protocol, config.settings, [], attempts);
    expect(a).toMatchObject({ attempts: 5, valid: 4, invalid: 1 });
    const v = (k: string) => a.metrics.find((m) => m.metric.key === k)?.value;
    expect(v("success_rate")).toBe(50);
    expect(v("falhas_mecanicas")).toBe(1);
    expect(v("falhas_programacao")).toBe(1);
    const groups = breakdown(protocol, config.settings, attempts);
    expect(groups.map((g) => [g.label, g.n])).toEqual([["Garra A", 2], ["Garra B", 2]]);
    const versions = compareVersions(protocol, config.settings, attempts, [null, "v2"]);
    expect(versions.map((r) => [r.versionId, r.attempts, r.values.success_rate])).toEqual([
      [null, 2, 50],
      ["v2", 2, 50],
    ]);
  });

  it("achata a tentativa para as telas genéricas (percentual em 0–100)", () => {
    const flat = flattenRecord(protocol, config.settings, rec(garraA, "success", 1.25));
    expect(flat.find((f) => f.fieldKey === "success_rate")?.value).toBe(100);
    expect(flat.find((f) => f.fieldKey === "tempo_acionamento")?.value).toBe(1.25);
    expect(flat.find((f) => f.fieldKey === "reliability")).toBeUndefined();
  });
});

describe("OBR Artística · Avaliação simulada e ensaio de cena", () => {
  it("nota ponderada pelos pesos configurados", () => {
    const { config, protocol } = buildProtocolConfig(
      {
        protocolId: "obr.artistic.mock-evaluation",
        settings: { criterios: [{ name: "Criatividade", weight: 2, max: 5 }, { name: "Autonomia", weight: 1, max: 10 }] },
      },
      undefined,
      { allowDeprecated: true },
    );
    const [criatividade, autonomia] = (config.settings.criterios as { id: string }[]).map((c) => c.id);
    const record = parseProtocolRecord(config, { scores: { [criatividade]: 5, [autonomia]: 5 } });
    const a = analyzeProtocol(protocol, config.settings, [], [attempt(1, record)]);
    // (1×2 + 0,5×1) / 3 = 83,33%
    expect(a.metrics[0].value).toBeCloseTo(83.33, 1);
    expect(protocol.notice).toMatch(/não são a rubrica oficial/);
    expect(() => parseProtocolRecord(config, { scores: { [criatividade]: 6 } })).toThrow("entre 0 e 5");
  });

  it("ensaio de cena avalia uma cena por tentativa", () => {
    const { config }: { config: ProtocolTestConfig } = buildProtocolConfig({
      protocolId: "obr.artistic.scene",
      settings: { cenas: [{ name: "Abertura", expectedSec: 30, plannedActions: 4 }] },
    });
    const sceneId = (config.settings.cenas as { id: string }[])[0].id;
    const record = parseProtocolRecord(config, {
      scenes: [{ sceneId, actualSec: 33, actionsDone: 3, completed: true, failures: 0, interventions: 0 }],
    });
    expect(record.scenes?.[0]).toMatchObject({ actualSec: 33, actionsDone: 3 });
    expect(() => parseProtocolRecord(config, { scenes: [] })).toThrow("ao menos uma cena");
  });
});

describe("lista do LabTest", () => {
  it("filtro CalibraBot cobre também CalibraBot · Motores (individual)", async () => {
    const { applyListFilters, modeMatches } = await import("@/features/labtest/lib/list-filters");
    expect(modeMatches("individual", "calibrabot")).toBe(true);
    expect(modeMatches("individual", "runs")).toBe(false);
    const base = { description: null, status: "planejamento", season: null, createdAt: new Date(), completedAt: null, executionCount: 0 };
    const tests = [
      { ...base, name: "A", mode: "calibrabot" },
      { ...base, name: "B", mode: "individual" },
      { ...base, name: "C", mode: "custom" },
    ];
    expect(applyListFilters(tests, parseListFilters({ modo: "calibrabot" })).map((t) => t.name)).toEqual(["A", "B"]);
  });
});
