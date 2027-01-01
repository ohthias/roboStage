import type { ChartSource, ChartSpec } from "@/features/thinklab/types";
import { MAX_SERIES } from "./chart-core";

/** Campo de um teste que pode virar série de gráfico. */
export type TestField = { key: string; label: string; unit: string | null; goal: number | null };
/** Números de um teste do LabTest, prontos para o painel de gráfico. */
export type TestNumbers = { id: string; title: string; fields: TestField[]; rows: { n: number; values: Record<string, number | null> }[] };

/** Campos escolhidos + últimas N execuções → gráfico. Mantém tipo, título e estilo de `previous`. */
export function chartFromTest(data: TestNumbers, options: { fields?: string[]; last?: number }, previous?: ChartSpec, now = new Date()): ChartSpec {
  const known = data.fields.filter((f) => options.fields?.includes(f.key));
  const fields = (known.length ? known : data.fields.slice(0, 1)).slice(0, MAX_SERIES);
  const last = options.last ?? 12;
  const rows = data.rows.slice(-last);
  const units = new Set(fields.map((f) => f.unit));
  const source: ChartSource = { kind: "test", id: data.id, title: data.title, fields: fields.map((f) => f.key), last, at: now.toISOString() };
  const goal = fields.length === 1 ? fields[0].goal : null;
  return {
    kind: previous?.kind ?? "line",
    title: previous?.title || (fields.length === 1 ? `${fields[0].label}: ${data.title}` : data.title),
    unit: units.size === 1 ? (fields[0]?.unit ?? undefined) : undefined,
    labels: rows.map((r) => `#${r.n}`),
    series: fields.map((f, i) => ({ name: f.label, values: rows.map((r) => r.values[f.key] ?? null), ...(previous?.series[i]?.tone ? { tone: previous.series[i].tone } : {}) })),
    values: previous?.values ?? true,
    goal: previous?.source?.id === data.id ? previous.goal : (goal ?? undefined),
    goalLabel: previous?.goalLabel,
    source,
  };
}
