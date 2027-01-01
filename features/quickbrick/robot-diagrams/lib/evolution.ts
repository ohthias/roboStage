/** Evolução do Robô: medidas de cada versão, para mostrar que a mudança melhorou. */
import { isDayKey } from "@/lib/day";
import { fmt, num, obj, oneOf, plural, rows, text } from "./shared";

export type Metric = { id: string; name: string; unit: string; better: "maior" | "menor" };
export type Entry = { id: string; label: string; /** AAAA-MM-DD ou vazio */ date: string; change: string; values: Record<string, number> };
export type Evolution = { metrics: Metric[]; entries: Entry[] };
export const MAX_METRICS = 8;
export const MAX_ENTRIES = 40;

export function sanitizeEvolution(raw: unknown): Evolution {
  const d = obj(raw);
  const metrics = rows(d.metrics, MAX_METRICS, (r, id): Metric => ({ id, name: text(r.name, 40), unit: text(r.unit, 12), better: oneOf(r.better, ["maior", "menor"], "maior") }));
  return {
    metrics,
    entries: rows(d.entries, MAX_ENTRIES, (r, id): Entry => {
      const v = obj(r.values);
      return { id, label: text(r.label, 60), date: isDayKey(r.date) ? r.date : "", change: text(r.change, 300), values: Object.fromEntries(metrics.flatMap((m) => (typeof v[m.id] === "number" ? [[m.id, num(v[m.id], -1e6, 1e6)]] : []))) };
    }),
  };
}

export type Trend = { points: { index: number; entry: Entry; value: number }[]; first: number; last: number; /** % em relação à primeira; null quando ela é zero */ change: number | null; improved: boolean | null; best: number };
export function trendOf(e: Evolution, m: Metric): Trend | null {
  const points = e.entries.flatMap((entry, index) => (entry.values[m.id] === undefined ? [] : [{ index, entry, value: entry.values[m.id] }]));
  if (!points.length) return null;
  const [first, last] = [points[0].value, points.at(-1)!.value];
  const values = points.map((p) => p.value);
  return { points, first, last, change: first ? ((last - first) / Math.abs(first)) * 100 : null, improved: points.length < 2 || first === last ? null : last > first === (m.better === "maior"), best: m.better === "maior" ? Math.max(...values) : Math.min(...values) };
}
export function trendText(m: Metric, t: Trend): string {
  const unit = m.unit ? (m.unit === "%" ? "%" : ` ${m.unit}`) : "";
  if (t.improved === null) return t.points.length < 2 ? `${fmt(t.last)}${unit}, só uma medida` : `Continua em ${fmt(t.last)}${unit}`;
  return `De ${fmt(t.first)} para ${fmt(t.last)}${unit}${t.change === null ? "" : ` (${t.change > 0 ? "+" : ""}${fmt(t.change, 0)}%)`}, ${t.improved ? "melhorou" : "piorou"}`;
}
export function summarizeEvolution(raw: unknown): string {
  const e = sanitizeEvolution(raw);
  if (!e.entries.length) return "Nenhuma versão medida";
  const up = e.metrics.filter((m) => trendOf(e, m)?.improved).length;
  return `${plural(e.entries.length, "versão medida", "versões medidas")}, ${up} de ${plural(e.metrics.length, "medida melhorou", "medidas melhoraram")}`;
}
