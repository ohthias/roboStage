import { describe, expect, it } from "vitest";
import { buildLabTestViewData } from "@/features/labtest/lib/view-data";
import { buildViewMetrics } from "@/features/labtest/lib/view-dashboard";
import { buildInsightProfile } from "@/features/labtest/analytics/insight-profiles";

type Mode = "runs" | "calibrabot" | "individual" | "custom";

function profileFor(mode: Mode, config: Record<string, unknown>, results: Record<string, unknown>[], competitionLabel: string | null = null) {
  const now = new Date();
  const test = {
    id: "t", userId: "u", teamId: null, folderId: null, milestoneId: null, name: "T", description: null,
    mode, season: null, status: "em_andamento", completedAt: null, reopenedAt: null, config,
    createdAt: now, updatedAt: now, lastAccessAt: null,
  };
  const rows = results.map((r, i) => ({
    id: `e${i}`, testId: "t", executionNumber: i + 1, notes: null, results: r, trainingSessionId: null,
    createdBy: null, versionId: null, createdAt: new Date(now.getTime() + i * 1000),
  }));
  const view = buildLabTestViewData(test as never, rows as never);
  const derived = buildViewMetrics(mode, view.fields, view.entries, null);
  return buildInsightProfile({ mode, config, metrics: derived.metrics, rows: derived.rows, competitionLabel });
}

const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe("leitura por tipo de teste", () => {
  it("CalibraBot · Motores: desbalanceio e sem 'maior é melhor'", () => {
    const p = profileFor("individual", { tipo: "motores", modo: "individual", motores: ["A", "B"] }, [
      { A__rotacao: 160, B__rotacao: 148, A__tempo: 2, B__tempo: 2 },
      { A__rotacao: 161, B__rotacao: 147, A__tempo: 2, B__tempo: 2 },
      { A__rotacao: 159, B__rotacao: 149, A__tempo: 2, B__tempo: 2 },
    ]);
    expect(p.kind).toBe("calibration");
    expect(p.title).toBe("CalibraBot · Motores");
    expect(p.primary).toBeNull();
    expect(p.attention.find((a) => a.id === "motor-balance")?.title).toMatch(/B gira 8% menos que A/);
    expect(ids(p.highlights)).toContain("repeat-ok");
  });

  it("CalibraBot · Giroscópio: erro e deriva perto de zero", () => {
    const bad = profileFor("calibrabot", { tipo: "giroscopio", anguloAlvo: 90, indicadores: ["erro", "guinada"] }, [
      { erro: 4, guinada: 3 }, { erro: -5, guinada: 4 }, { erro: 3, guinada: 2.5 },
    ]);
    expect(ids(bad.attention)).toEqual(expect.arrayContaining(["gyro-error", "gyro-drift"]));
    expect(bad.focus).toContain("90°");
    const good = profileFor("calibrabot", { tipo: "giroscopio", anguloAlvo: 90, indicadores: ["erro"] }, [
      { erro: 0.5 }, { erro: -0.4 }, { erro: 0.6 },
    ]);
    expect(ids(good.highlights)).toContain("gyro-error");
  });

  it("CalibraBot · PID: melhor ajuste e um ganho por vez", () => {
    const p = profileFor("calibrabot", { tipo: "pid", distanciaAlvo: 50, parametros: ["k_p", "k_d", "tempo"] }, [
      { k_p: 1, k_d: 0.1, tempo: 3.2 },
      { k_p: 1.2, k_d: 0.2, tempo: 2.8 },
      { k_p: 1.4, k_d: 0.3, tempo: 2.5 },
      { k_p: 1.5, k_d: 0.1, tempo: 2.9 },
    ]);
    expect(p.highlights.find((h) => h.id === "pid-best")?.detail).toMatch(/2,5 s com Kp=1,4, Kd=0,3/);
    expect(ids(p.attention)).toContain("pid-one-at-a-time");
  });

  it("CalibraBot · preset com meta", () => {
    const p = profileFor("calibrabot", { tipo: "obr", presetNome: "Sensor de cor", parametros: [{ nome: "leitura", tipo: "number", meta: 50 }] }, [
      { leitura: 70 }, { leitura: 72 }, { leitura: 68 },
    ]);
    expect(p.title).toBe("CalibraBot · OBR Resgate · Sensor de cor");
    expect(p.attention.find((a) => a.id === "target-f:leitura")?.title).toMatch(/40% acima da meta/);
  });

  it("Competição: título com a competição e o protocolo", () => {
    const p = profileFor("runs", { edition: "obr-resgate" }, [], "OBR Resgate · Percurso completo");
    expect(p.kind).toBe("competition");
    expect(p.title).toBe("Competição · OBR Resgate · Percurso completo");
  });

  it("Competição genérica: média longe do recorde", () => {
    const p = profileFor("runs", { missions: ["a", "b"] }, [
      { a: 100, b: 100 }, { a: 40, b: 50 }, { a: 50, b: 40 }, { a: 45, b: 45 },
    ]);
    expect(p.primary?.key).toBe("__total");
    expect(p.attention.find((a) => a.id === "ceiling")?.title).toMatch(/abaixo do recorde/);
  });

  it("Personalizado: metas e repetibilidade", () => {
    const p = profileFor("custom", { parametros: [{ nome: "distancia", tipo: "number", meta: 100 }, { nome: "leitura", tipo: "number" }] }, [
      { distancia: 99, leitura: 10 }, { distancia: 101, leitura: 30 }, { distancia: 100, leitura: 12 },
    ]);
    expect(ids(p.highlights)).toContain("target-near");
    expect(ids(p.attention)).toContain("repeat-f:leitura");
  });
});
