// ---------------------------------------------------------------------------
// Destaques do teste: recordes por indicador, momentos marcantes (primeira
// meta atingida, maior salto, recorde recente, sequência sem piorar, marcos
// de execuções) e a melhor execução. Puro (sem React), sobre as linhas e
// métricas de `buildViewMetrics`; valores ausentes não contam.
// ---------------------------------------------------------------------------

import type { ViewMetric, ViewRow } from "./view-dashboard";

export interface RecordHighlight {
  metric: ViewMetric;
  value: number;
  executionNumber: number;
  entryId: string;
  date: string;
  /** O recorde é da última execução com valor. */
  isLatest: boolean;
  /** Quanto o recorde supera a média (na direção "melhor"). */
  overAvg: number | null;
  n: number;
}

export type MomentKind = "goal" | "jump" | "record" | "streak" | "milestone" | "drop";

export interface Moment {
  kind: MomentKind;
  executionNumber: number;
  entryId: string;
  date: string;
  title: string;
  detail: string;
}

const better = (m: ViewMetric, a: number, b: number) => (m.lowerIsBetter ? a < b : a > b);
const scale = (m: ViewMetric, v: number) => (m.kind === "boolean" ? v * 100 : v);
const unitOf = (m: ViewMetric) => (m.kind === "boolean" ? "%" : m.unit ? ` ${m.unit}` : "");
const fmt = (m: ViewMetric, v: number) =>
  `${scale(m, v).toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(scale(m, v)) >= 100 ? 0 : 1 })}${unitOf(m)}`;
const series = (rows: ViewRow[], key: string) =>
  rows
    .map((r) => ({ row: r, v: r.values[key] }))
    .filter((x): x is { row: ViewRow; v: number } => typeof x.v === "number" && Number.isFinite(x.v));

/** Recordes dos indicadores numéricos (o principal primeiro). Sim/não fica de fora. */
export function records(rows: ViewRow[], metrics: ViewMetric[], main: ViewMetric | null, max = 8): RecordHighlight[] {
  const ordered = [...(main ? [main] : []), ...metrics.filter((m) => m !== main)]
    .filter((m) => m.kind === "number" && m.group !== "missao")
    .slice(0, max);
  return ordered.flatMap((m) => {
    const s = series(rows, m.key);
    if (s.length === 0) return [];
    let best = s[0];
    for (const x of s) if (better(m, x.v, best.v)) best = x;
    const avg = s.reduce((a, x) => a + x.v, 0) / s.length;
    return [
      {
        metric: m,
        value: best.v,
        executionNumber: best.row.entry.executionNumber,
        entryId: best.row.entry.id,
        date: best.row.entry.createdAt,
        isLatest: s.length > 1 && best.row === s[s.length - 1].row,
        overAvg: s.length > 1 ? (m.lowerIsBetter ? avg - best.v : best.v - avg) : null,
        n: s.length,
      },
    ];
  });
}

/** Momentos marcantes, do mais recente para o mais antigo. */
export function moments(rows: ViewRow[], metrics: ViewMetric[], main: ViewMetric | null): Moment[] {
  const out: Moment[] = [];
  const at = (row: ViewRow) => ({ executionNumber: row.entry.executionNumber, entryId: row.entry.id, date: row.entry.createdAt });

  // Primeira vez que cada meta foi atingida.
  for (const m of metrics.filter((x) => x.target != null && x.group !== "missao")) {
    const hit = series(rows, m.key).find((x) => (m.lowerIsBetter ? x.v <= m.target! : x.v >= m.target!));
    if (hit) out.push({ kind: "goal", ...at(hit.row), title: `Meta atingida: ${m.label}`, detail: `${fmt(m, hit.v)} (meta ${fmt(m, m.target!)})` });
  }

  if (main) {
    const s = series(rows, main.key);
    // Maior salto (melhora) e maior queda entre execuções seguidas.
    let jump: { from: number; to: number; row: ViewRow } | null = null;
    let drop: { from: number; to: number; row: ViewRow } | null = null;
    for (let i = 1; i < s.length; i++) {
      const gain = main.lowerIsBetter ? s[i - 1].v - s[i].v : s[i].v - s[i - 1].v;
      if (gain > 0 && (!jump || gain > Math.abs(jump.to - jump.from))) jump = { from: s[i - 1].v, to: s[i].v, row: s[i].row };
      if (gain < 0 && (!drop || -gain > Math.abs(drop.to - drop.from))) drop = { from: s[i - 1].v, to: s[i].v, row: s[i].row };
    }
    if (jump) out.push({ kind: "jump", ...at(jump.row), title: `Maior salto em ${main.label}`, detail: `${fmt(main, jump.from)} → ${fmt(main, jump.to)}` });
    if (drop && s.length >= 4) out.push({ kind: "drop", ...at(drop.row), title: `Maior queda em ${main.label}`, detail: `${fmt(main, drop.from)} → ${fmt(main, drop.to)}. Vale ver as observações dessa execução.` });

    // Novos recordes do indicador principal (a partir da 2ª execução); só os 3 mais recentes.
    const recs: Moment[] = [];
    let best = s[0]?.v;
    for (let i = 1; i < s.length; i++) {
      if (better(main, s[i].v, best)) {
        recs.push({ kind: "record", ...at(s[i].row), title: `Novo recorde: ${main.label}`, detail: `${fmt(main, best)} → ${fmt(main, s[i].v)}` });
        best = s[i].v;
      }
    }
    out.push(...recs.slice(-3));

    // Sequência atual sem piorar (≥ 3 execuções).
    let streak = 1;
    for (let i = s.length - 1; i > 0; i--) {
      if (better(main, s[i - 1].v, s[i].v)) break;
      streak++;
    }
    if (s.length >= 3 && streak >= 3) {
      const last = s[s.length - 1];
      out.push({ kind: "streak", ...at(last.row), title: `${streak} execuções seguidas sem piorar`, detail: `${main.label}: ${fmt(main, s[s.length - streak].v)} → ${fmt(main, last.v)}` });
    }
  }

  // Marcos de quantidade.
  for (const mark of [10, 25, 50, 100]) {
    const row = rows[mark - 1];
    if (row) out.push({ kind: "milestone", ...at(row), title: `${mark}ª execução`, detail: "Amostra maior, conclusões mais firmes." });
  }

  return out.sort((a, b) => b.executionNumber - a.executionNumber || order(a.kind) - order(b.kind));
}

const order = (k: MomentKind) => ["record", "goal", "jump", "streak", "drop", "milestone"].indexOf(k);

/** Melhor execução pelo indicador principal. */
export function bestExecution(rows: ViewRow[], main: ViewMetric | null) {
  if (!main) return null;
  const s = series(rows, main.key);
  if (!s.length) return null;
  return s.reduce((a, b) => (better(main, b.v, a.v) ? b : a)).row;
}
