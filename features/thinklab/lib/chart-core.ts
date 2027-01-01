import type { ChartKind, ChartSeries, ChartSpec } from "@/features/thinklab/types";

export const CHART_KINDS: { id: ChartKind; label: string; hint: string }[] = [
  { id: "bar", label: "Colunas", hint: "Comparar valores" },
  { id: "hbar", label: "Barras", hint: "Comparar nomes longos" },
  { id: "stacked", label: "Empilhado", hint: "Partes de cada total" },
  { id: "line", label: "Linha", hint: "Evolução" },
  { id: "area", label: "Área", hint: "Evolução de um valor" },
  { id: "donut", label: "Rosca", hint: "Partes de um todo" },
  { id: "radar", label: "Radar", hint: "Perfil em vários critérios" },
];

export const MAX_SERIES = 6;
export const MAX_ROWS = 60;

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
export const formatNumber = (v: number) => number.format(v);

export function formatValue(v: number, unit?: string) {
  const text = formatNumber(v);
  if (!unit) return text;
  return unit === "%" || unit === "°" ? `${text}${unit}` : `${text} ${unit}`;
}

/** "1.234,5", "1234.5", "12,5%" ou "R$ 10" → número. */
export function parseNumber(raw: string): number | null {
  let s = raw.trim().replace(/[^\d.,+-]/g, "");
  if (!/\d/.test(s)) return null;
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (comma >= 0) s = s.split(",").length > 2 ? s.replace(/,/g, "") : s.replace(",", ".");
  else if (s.split(".").length > 2) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Tabela colada (Planilhas, Excel ou CSV) → rótulos e séries. A primeira linha
 * é cabeçalho quando nenhuma célula de valor dela é número. `null` = não é tabela.
 */
export function parseTable(text: string): Pick<ChartSpec, "labels" | "series"> | null {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return null;
  const sep = lines[0].includes("\t") ? "\t" : lines[0].includes(";") ? ";" : ",";
  const rows = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, "$1")));
  const cols = Math.max(...rows.map((r) => r.length));
  if (cols < 2) return null;
  const isNum = (c: string | undefined) => !!c && parseNumber(c) !== null && /^[^A-Za-zÀ-ÿ]*$/.test(c.replace(/^R\$\s*/, ""));
  const header = !rows[0].slice(1).some(isNum);
  const body = header ? rows.slice(1) : rows;
  if (!body.some((r) => r.slice(1).some(isNum))) return null;
  const count = Math.min(cols - 1, MAX_SERIES);
  return {
    labels: body.slice(0, MAX_ROWS).map((r, i) => r[0] || String(i + 1)),
    series: Array.from({ length: count }, (_, s) => ({
      name: (header && rows[0][s + 1]) || `Série ${s + 1}`,
      values: body.slice(0, MAX_ROWS).map((r) => (r[s + 1] ? parseNumber(r[s + 1]) : null)),
    })),
  };
}

export const chartToTsv = (c: ChartSpec) =>
  [["", ...c.series.map((s) => s.name)], ...c.labels.map((l, i) => [l, ...c.series.map((s) => (s.values[i] === null || s.values[i] === undefined ? "" : String(s.values[i]).replace(".", ",")))])]
    .map((r) => r.join("\t"))
    .join("\n");

/** Marcas "redondas" do eixo, sempre com o zero. */
export function ticks(min: number, max: number, target = 4): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  const span = hi - lo || 1;
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const from = Math.floor(lo / step + 1e-9) * step;
  const out: number[] = [];
  for (let v = from; v < hi + step * 0.999; v += step) out.push(Number(v.toPrecision(12)));
  return out.length > 1 ? out : [0, step];
}

/** Resumo em frase: vira o texto alternativo do gráfico. */
export function describeChart(c: ChartSpec) {
  const kind = CHART_KINDS.find((k) => k.id === c.kind)?.label ?? "Gráfico";
  const parts = c.series.map((s: ChartSeries) => {
    const v = s.values.filter((x): x is number => x !== null);
    return v.length ? `${s.name}: de ${formatValue(Math.min(...v), c.unit)} a ${formatValue(Math.max(...v), c.unit)}` : s.name;
  });
  return `${kind}${c.title ? ` “${c.title}”` : ""}. ${parts.join("; ")}.`;
}

export const EMPTY_CHART: ChartSpec = {
  kind: "bar",
  title: "Pontuação por treino",
  unit: "pts",
  labels: ["Treino 1", "Treino 2", "Treino 3", "Treino 4"],
  series: [{ name: "Pontuação", values: [180, 235, 220, 310] }],
  values: true,
};
