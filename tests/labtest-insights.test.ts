import { describe, expect, it } from "vitest";
import { buildInsights, trend, type InsightInput, type InsightSeries } from "@/features/labtest/analytics/insights";

const series = (values: (number | null)[], extra: Partial<InsightSeries> = {}): InsightSeries => ({
  key: "score",
  label: "Pontuação",
  unit: "pts",
  direction: "maximize",
  points: values.map((value, i) => ({ n: i + 1, value })),
  ...extra,
});

const base = (patch: Partial<InsightInput> = {}): InsightInput => ({
  primary: null,
  others: [],
  attempts: 0,
  invalid: 0,
  lastExecutedAt: null,
  now: Date.UTC(2026, 11, 13),
  open: true,
  goals: [],
  failures: [],
  failureBase: 0,
  versions: 0,
  conclusions: 0,
  ...patch,
});

const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe("leitura do teste", () => {
  it("sem execuções: só o aviso e o passo de registrar", () => {
    const r = buildInsights(base());
    expect(ids(r.attention)).toEqual(["empty"]);
    expect(r.highlights).toEqual([]);
    expect(r.nextSteps.map((s) => s.kind)).toEqual(["execute"]);
    expect(r.nextSteps[0].label).toMatch(/primeira/);
  });

  it("amostra pequena não gera tendência nem variação", () => {
    const r = buildInsights(base({ primary: series([10, 50, 12]), attempts: 3 }));
    expect(ids(r.attention)).toContain("sample");
    expect(ids([...r.highlights, ...r.attention])).not.toContain("trend");
    expect(ids([...r.highlights, ...r.attention])).not.toContain("spread");
  });

  it("recorde, tendência de melhora e consistência", () => {
    const r = buildInsights(base({ primary: series([100, 101, 100, 108, 109, 112]), attempts: 6 }));
    expect(ids(r.highlights)).toEqual(expect.arrayContaining(["record", "trend", "spread"]));
    expect(ids(r.attention)).not.toContain("sample");
  });

  it("menor é melhor: tempo subindo é piora", () => {
    const t = trend(series([10, 10, 10, 13, 13, 13], { direction: "minimize", unit: "s", label: "Tempo" }))!;
    expect(t.change).toBeLessThan(0);
    const r = buildInsights(base({ primary: series([10, 10, 10, 13, 13, 14], { direction: "minimize", unit: "s", label: "Tempo" }), attempts: 6 }));
    expect(ids(r.attention)).toEqual(expect.arrayContaining(["trend", "worst"]));
  });

  it("sem dado não vira zero na tendência", () => {
    // Se null virasse 0, a média anterior cairia e pareceria melhora.
    expect(trend(series([100, null, 100, null, 100, 100]))?.change).toBe(0);
  });

  it("instabilidade, falha dominante, missão fraca e metas", () => {
    const r = buildInsights(
      base({
        primary: series([20, 90, 15, 80, 30, 95]),
        others: [series([10, 0, 5, 10], { key: "m:M04", label: "M04", target: 30 })],
        attempts: 6,
        goals: [{ label: "Taxa de sucesso", met: false, text: "Meta ≥ 80%" }],
        failures: [{ label: "Falha na coleta", count: 3 }],
        failureBase: 6,
      }),
    );
    expect(ids(r.attention)).toEqual(expect.arrayContaining(["spread", "failure", "weak-m:M04", "goal-Taxa de sucesso"]));
  });

  it("taxa em % usa o nível, não a variação", () => {
    const r = buildInsights(base({ primary: series([0, 100, 0, 0, 100, 0], { percent: true, unit: null, label: "Taxa de sucesso" }), attempts: 6 }));
    expect(ids(r.attention)).toContain("rate");
    expect(ids(r.attention)).not.toContain("spread");
  });

  it("compara a versão vigente com a anterior e sugere versão/conclusão", () => {
    const r = buildInsights(
      base({
        primary: series([10, 10, 10, 10, 10]),
        attempts: 5,
        versionComparison: { from: "antes das versões", to: "v1 (Garra nova)", before: 10, after: 14, nBefore: 3, nAfter: 2 },
      }),
    );
    expect(r.highlights.find((h) => h.id === "version")?.title).toMatch(/melhorou/);
    expect(r.nextSteps.map((s) => s.kind)).toEqual(["execute", "version", "conclusion", "dashboard"]);
  });

  it("teste parado e concluível", () => {
    const r = buildInsights(
      base({
        primary: series(Array.from({ length: 10 }, () => 50)),
        attempts: 10,
        conclusions: 1,
        versions: 1,
        lastExecutedAt: new Date(Date.UTC(2026, 10, 1)).toISOString(),
        goals: [{ label: "Pontuação", met: true, text: "" }],
      }),
    );
    expect(ids(r.attention)).toContain("idle");
    expect(r.nextSteps[0].kind).toBe("complete");
  });

  it("teste encerrado não sugere executar", () => {
    const r = buildInsights(base({ primary: series([1, 2, 3]), attempts: 3, open: false }));
    expect(r.nextSteps.map((s) => s.kind)).not.toContain("execute");
  });
});
