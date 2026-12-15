import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getProtocol } from "@/features/labtest/competitions/registry";
import { buildProtocolConfig, protocolFieldDefinitions } from "@/features/labtest/protocols/runtime";
import {
  focusPresets,
  focusWidgets,
  mainMetric,
  resolveFocus,
  resolveFocusKey,
  summarizeFocus,
} from "@/features/labtest/lib/test-focus";
import { bestExecution, moments, records } from "@/features/labtest/lib/highlights";
import { DEFAULT_VIEW_STATE, normalizeViewState, type ViewMetric, type ViewRow } from "@/features/labtest/lib/view-dashboard";
import { FocusPanel } from "@/features/labtest/components/view/FocusPanel";
import { HighlightsPanel } from "@/features/labtest/components/view/HighlightsPanel";
import { PanelLibrary } from "@/features/labtest/components/view/PanelLibrary";
import type { TestEntry } from "@/features/labtest/types";
import { SERIES_LIGHT } from "@/features/labtest/components/charts/chart-theme";

const entry = (n: number, notes: string | null = null): TestEntry => ({
  id: `e${n}`,
  executionNumber: n,
  notes,
  createdAt: new Date(2026, 11, n).toISOString(),
  values: [],
});
const rowsOf = (series: Record<string, (number | null)[]>) => {
  const len = Math.max(...Object.values(series).map((s) => s.length));
  return Array.from({ length: len }, (_, i): ViewRow => ({
    entry: entry(i + 1, i === 2 ? "round bom" : null),
    values: Object.fromEntries(Object.entries(series).map(([k, s]) => [k, s[i] ?? null])),
  }));
};

const total: ViewMetric = { key: "__total", label: "Pontuação total", unit: "pts", kind: "number", group: "resultado" };
const time: ViewMetric = { key: "__time", label: "Tempo da rodada", unit: "s", kind: "number", group: "resultado", lowerIsBetter: true };
const m01: ViewMetric = { key: "m:M01", label: "M01 · Drone", unit: "pts", kind: "number", target: 30, group: "missao" };
const m02: ViewMetric = { key: "m:M02", label: "M02 · Sementes", unit: "pts", kind: "number", target: 30, group: "missao" };

describe("foco por competição e modo", () => {
  it("cada modo e competição tem sua aba", () => {
    const k = (mode: string, protocolId: string | null, config: Record<string, unknown> = {}, isFllRuns = false) =>
      resolveFocusKey({ mode, config, protocol: protocolId ? getProtocol(protocolId)! : null, isFllRuns });
    expect(k("runs", "fll.challenge.run")).toBe("fll-challenge");
    expect(k("runs", "fll.future-edition.match")).toBe("fll-future-edition");
    expect(k("runs", "obr.rescue.full-course")).toBe("obr-rescue");
    expect(k("runs", "obr.artistic.full-rehearsal")).toBe("obr-artistic");
    expect(k("runs", "ftc.main.teleop")).toBe("ftc");
    expect(k("runs", null, {}, true)).toBe("fll-challenge");
    expect(k("calibrabot", null)).toBe("calibrabot");
    expect(k("individual", null)).toBe("calibrabot");
    expect(k("custom", null)).toBe("custom");

    const labels = ["fll.challenge.run", "obr.rescue.full-course", "obr.artistic.scene", "ftc.main.match"].map(
      (id) => resolveFocus({ mode: "runs", config: {}, protocol: getProtocol(id)!, isFllRuns: false }).tabLabel,
    );
    expect(labels).toEqual(["Missões", "Pista", "Apresentação", "Partida"]);
    const cal = resolveFocus({ mode: "calibrabot", config: { biblioteca: "ftc", bomSinal: "Erro < 1 cm." }, protocol: null, isFllRuns: false });
    expect(cal).toMatchObject({ tabLabel: "Calibração", competition: "CalibraBot · FTC" });
    expect(cal.headline).toContain("Erro < 1 cm.");
  });

  it("FLL: placar como indicador principal e pontos deixados na mesa por missão", () => {
    const focus = resolveFocus({ mode: "runs", config: {}, protocol: null, isFllRuns: true });
    const metrics = [total, time, m01, m02];
    const rows = rowsOf({ __total: [100, 120, 140], __time: [150, 148, 140], "m:M01": [30, 30, 30], "m:M02": [0, 10, 20] });
    const s = summarizeFocus(focus, metrics, rows, null, {});
    expect(s.main).toMatchObject({ title: "Placar médio", value: 120, tone: "good" });
    expect(s.pointsLeft.map((p) => [p.metric.key, p.lost])).toEqual([["m:M02", 20]]);
    expect(s.lenses.some((l) => l.metric.key === "__time")).toBe(true);
    const widgets = focusWidgets(focus, metrics, null).map((w) => w.type);
    expect(widgets).toContain("fll-missions");
    expect(focusPresets(focus, null).map((p) => p.key)).toEqual(["focus-fll-challenge", "focus-fll-challenge-treino"]);
  });

  it("protocolo: indicador principal é o placar do protocolo; direção e metas vêm da criação", () => {
    const protocol = getProtocol("ftc.main.autonomous")!;
    const { config } = buildProtocolConfig({
      protocolId: protocol.id,
      settings: { rotina: "R", ruleset: "ftc.biobuzz", objetivos: [{ name: "LEAVE" }] },
      goals: [{ metric: "success_rate", target: 80 }],
    });
    const fields = protocolFieldDefinitions(protocol, config.goals);
    expect(fields.find((f) => f.fieldKey === "success_rate")).toMatchObject({ unit: "%", targetValue: 80 });
    expect(fields.find((f) => f.fieldKey === "colisoes")?.lowerIsBetter).toBe(true);
    const metrics: ViewMetric[] = [
      { key: "f:success_rate", label: "Taxa de sucesso", unit: "%", kind: "number", group: "campo", target: 80 },
      { key: "f:pontos", label: "Pontuação média", unit: "pts", kind: "number", group: "campo" },
    ];
    expect(mainMetric(metrics, protocol)?.key).toBe("f:pontos");
  });

  it("CalibraBot e Personalizado: amostra recomendada, metas e instabilidade", () => {
    const err: ViewMetric = { key: "f:erro", label: "Erro", unit: "cm", kind: "number", group: "campo", lowerIsBetter: true, target: 1 };
    const leitura: ViewMetric = { key: "f:leitura", label: "Leitura", kind: "number", group: "campo" };
    const rows = rowsOf({ "f:erro": [3, 2, 0.8], "f:leitura": [10, 30, 50] });
    const cal = resolveFocus({ mode: "calibrabot", config: {}, protocol: null, isFllRuns: false });
    const s = summarizeFocus(cal, [err, leitura], rows, null, { repeticoes: 10 });
    expect(s.recommended).toBe(10);
    expect(s.goals).toEqual({ met: 0, total: 1 });
    expect(s.unstable?.metric.key).toBe("f:leitura");
    expect(focusWidgets(cal, [err, leitura], null).some((w) => w.title === "Erro · Erro")).toBe(true);
  });
});

describe("destaques", () => {
  const rows = rowsOf({ __total: [100, 90, 130, 135, 140], __time: [150, 140, 145, 120, 130] });

  it("recordes respeitam a direção e marcam recorde recente", () => {
    const r = records(rows, [total, time], total);
    expect(r[0]).toMatchObject({ value: 140, executionNumber: 5, isLatest: true, n: 5 });
    expect(r[1]).toMatchObject({ metric: time, value: 120, executionNumber: 4, isLatest: false });
    expect(bestExecution(rows, total)?.entry.executionNumber).toBe(5);
  });

  it("momentos: meta, salto, queda, recordes, sequência e marcos", () => {
    const withTarget = { ...total, target: 130 };
    const m = moments(rows, [withTarget], withTarget);
    const kinds = m.map((x) => x.kind);
    expect(kinds).toContain("goal");
    expect(m.find((x) => x.kind === "goal")?.executionNumber).toBe(3);
    expect(m.find((x) => x.kind === "jump")).toMatchObject({ executionNumber: 3, detail: "90 pts → 130 pts" });
    expect(m.find((x) => x.kind === "drop")?.executionNumber).toBe(2);
    expect(m.filter((x) => x.kind === "record").map((x) => x.executionNumber)).toEqual([5, 4, 3]);
    expect(m.find((x) => x.kind === "streak")?.title).toBe("4 execuções seguidas sem piorar");
    const ten = rowsOf({ __total: Array.from({ length: 10 }, (_, i) => i) });
    expect(moments(ten, [total], total).some((x) => x.kind === "milestone" && x.executionNumber === 10)).toBe(true);
    expect(moments(rowsOf({ __total: [null, null] }), [total], total)).toEqual([]);
  });
});

describe("estado da visão e telas", () => {
  it("guarda abas novas, estrelas e painéis salvos; descarta lixo", () => {
    const v = normalizeViewState({
      tab: "highlights",
      starred: ["e1", 2, "e3"],
      panels: [
        { id: "p1", name: "Torneio", widgets: [{ type: "kpi", metrics: ["__total"] }, { type: "inexistente" }] },
        { name: "", widgets: [] },
        "x",
      ],
    });
    expect(v.tab).toBe("highlights");
    expect(v.starred).toEqual(["e1", "e3"]);
    expect(v.panels).toHaveLength(1);
    expect(v.panels[0].widgets.map((w) => w.type)).toEqual(["kpi"]);
    expect(normalizeViewState({ tab: "hack" }).tab).toBe("analysis");
    expect(DEFAULT_VIEW_STATE.panels).toEqual([]);
  });

  it("renderiza foco, destaques e a barra de painéis", () => {
    const focus = resolveFocus({ mode: "runs", config: {}, protocol: getProtocol("obr.rescue.full-course")!, isFllRuns: false });
    const metrics: ViewMetric[] = [
      total,
      time,
      { key: "__multiplier", label: "Multiplicador OBR", unit: "×", kind: "number", group: "resultado" },
      { key: "__failures", label: "Falhas", kind: "number", group: "resultado", lowerIsBetter: true },
    ];
    const rows = rowsOf({ __total: [80, 95, 110], __time: [200, 190, 180], __multiplier: [1.2, 1.4, 1.5], __failures: [3, 2, 1] });
    const theme = { series: SERIES_LIGHT, sequential: "#cf2a2a", status: { good: "#0a0", warning: "#fa0", critical: "#e00" }, grid: "#ddd", axis: "#888", text: "#333", surface: "#fff", mode: "light" as const };
    const ctx = { rows, metrics, theme, fileName: "t" };
    const html = renderToStaticMarkup(
      createElement(FocusPanel, {
        focus,
        summary: summarizeFocus(focus, metrics, rows, null, {}),
        widgets: focusWidgets(focus, metrics, null),
        ctx,
        onUseInDashboard: () => {},
      }),
    );
    expect(html).toContain("Foco · OBR Resgate");
    expect(html).toContain("O multiplicador se mantém?");
    const hl = renderToStaticMarkup(createElement(HighlightsPanel, { rows, metrics, main: total, starred: ["e2"], onToggleStar: () => {} }));
    for (const t of ["Melhor execução", "Recordes", "Momentos", "Execuções em destaque"]) expect(hl).toContain(t);
    const bar = renderToStaticMarkup(
      createElement(PanelLibrary, {
        widgets: [],
        panels: [],
        onPanels: () => {},
        onLoad: () => {},
        templateScope: "obr-rescue",
        competition: "OBR Resgate",
        presets: focusPresets(focus, null),
        onPreset: () => {},
      }),
    );
    expect(bar).toContain("Painéis deste teste");
    expect(bar).toContain("Modelos · OBR Resgate");
    expect(bar).toContain("Foco OBR Resgate");
  });
});
