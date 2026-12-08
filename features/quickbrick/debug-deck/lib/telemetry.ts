import type { ClockKind, LogRecord, Severity, Telemetry, TelemetryPoint, TelemetrySeries } from "../types";
import { DEBUG_DECK_CONFIG } from "./config";
import { CLOCK_LABEL, clocksCompatible, toComparable } from "./time";

export interface SeriesStats {
  min: number;
  max: number;
  mean: number;
  count: number;
  tMin: number;
  tMax: number;
}

/** Primeiro índice com t >= x (pontos ordenados por tempo). */
function lowerBound(points: TelemetryPoint[], x: number) {
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function sliceRange(points: TelemetryPoint[], range: [number, number] | null): TelemetryPoint[] {
  if (!range) return points;
  return points.slice(lowerBound(points, range[0]), lowerBound(points, range[1] + 1e-9));
}

export function seriesStats(points: TelemetryPoint[]): SeriesStats | null {
  if (!points.length) return null;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const p of points) {
    if (p.v < min) min = p.v;
    if (p.v > max) max = p.v;
    sum += p.v;
  }
  return { min, max, mean: sum / points.length, count: points.length, tMin: points[0].t, tMax: points[points.length - 1].t };
}

/**
 * Reduz os pontos desenhados preservando picos e vales: em cada faixa,
 * guarda o mínimo e o máximo na ordem em que aparecem. Os dados
 * originais não são alterados.
 */
export function downsample(points: TelemetryPoint[], maxPoints: number = DEBUG_DECK_CONFIG.maxChartPoints): TelemetryPoint[] {
  if (points.length <= maxPoints) return points;
  const buckets = Math.max(1, Math.floor(maxPoints / 2));
  const size = points.length / buckets;
  const out: TelemetryPoint[] = [];
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * size);
    const end = Math.min(points.length, Math.floor((b + 1) * size));
    if (start >= end) continue;
    let lo = points[start];
    let hi = points[start];
    for (let i = start + 1; i < end; i++) {
      if (points[i].v < lo.v) lo = points[i];
      if (points[i].v > hi.v) hi = points[i];
    }
    if (lo === hi) out.push(lo);
    else if (lo.t <= hi.t) out.push(lo, hi);
    else out.push(hi, lo);
  }
  return out;
}

/** Linhas para o Recharts: uma por instante, uma coluna por série. */
export function chartRows(series: TelemetrySeries[], range: [number, number] | null, maxPoints = DEBUG_DECK_CONFIG.maxChartPoints) {
  const byT = new Map<number, Record<string, number>>();
  for (const s of series) {
    for (const p of downsample(sliceRange(s.points, range), maxPoints)) {
      let row = byT.get(p.t);
      if (!row) byT.set(p.t, (row = { t: p.t }));
      row[s.id] = p.v;
    }
  }
  return [...byT.values()].sort((a, b) => a.t - b.t);
}

/** Unidade comparável para sobrepor séries (sem unidade só com sem unidade). */
export const unitKey = (s: TelemetrySeries) => s.unit ?? "∅";

export interface Correlation {
  ok: boolean;
  reason: string;
  /** Converte tempo do log e da telemetria para o eixo comum. */
  mixed: boolean;
}

/**
 * Decide se os eventos do log podem ser marcados no gráfico. Exige relógios
 * compatíveis e intervalos que se sobrepõem; tempo relativo só vale dentro
 * do mesmo arquivo.
 */
export function correlate(logClock: ClockKind, logRange: { min: number; max: number } | null, telemetry: Telemetry, sameFile: boolean): Correlation {
  if (!logRange) return { ok: false, reason: "O log não tem horários, então os eventos não podem ser posicionados no gráfico.", mixed: false };
  if (!clocksCompatible(logClock, telemetry.clock, sameFile)) {
    const why =
      logClock === "relative" && telemetry.clock === "relative"
        ? "os dois usam tempo relativo, mas vêm de arquivos diferentes (cada um começa do seu próprio zero)"
        : `o log usa ${CLOCK_LABEL[logClock]} e a telemetria usa ${CLOCK_LABEL[telemetry.clock]}`;
    return { ok: false, reason: `Os eventos não foram marcados no gráfico: ${why}.`, mixed: false };
  }
  if (telemetry.timeUnit === "raw") return { ok: false, reason: "A unidade de tempo da telemetria não é informada no arquivo, então não dá para alinhar com o log.", mixed: false };
  const mixed = logClock !== telemetry.clock;
  const tl = telemetry.series.flatMap((s) => (s.points.length ? [s.points[0].t, s.points[s.points.length - 1].t] : []));
  if (!tl.length) return { ok: false, reason: "A telemetria não tem pontos.", mixed };
  const tMin = toComparable(Math.min(...tl), telemetry.clock);
  const tMax = toComparable(Math.max(...tl), telemetry.clock);
  const lMin = toComparable(logRange.min, logClock);
  const lMax = toComparable(logRange.max, logClock);
  if (lMax < tMin || lMin > tMax) return { ok: false, reason: "Os horários do log e da telemetria não se sobrepõem. Confira se os arquivos são da mesma sessão.", mixed };
  return { ok: true, reason: sameFile ? "Eventos e telemetria vêm do mesmo arquivo." : "Relógios compatíveis e intervalos sobrepostos: erros e avisos marcados no gráfico.", mixed };
}

export interface Marker {
  t: number;
  id: number;
  severity: Severity;
}

/** Erros e avisos dentro do intervalo, já no eixo da telemetria. */
export function markers(records: LogRecord[], logClock: ClockKind, telemetryClock: ClockKind, range: [number, number] | null, limit = DEBUG_DECK_CONFIG.maxChartMarkers): Marker[] {
  const out: Marker[] = [];
  const mixed = logClock !== telemetryClock;
  for (const r of records) {
    if (r.time == null || !(r.severity === "error" || r.severity === "fatal" || r.severity === "warning")) continue;
    const t = mixed ? toComparable(r.time, logClock) : r.time;
    if (range && (t < range[0] || t > range[1])) continue;
    out.push({ t, id: r.id, severity: r.severity });
  }
  if (out.length <= limit) return out;
  // mantém todos os erros primeiro, depois avisos espaçados
  const errors = out.filter((m) => m.severity !== "warning");
  const warnings = out.filter((m) => m.severity === "warning");
  const keep = errors.slice(0, limit);
  const room = limit - keep.length;
  if (room > 0) {
    const step = warnings.length / room;
    for (let i = 0; i < room; i++) keep.push(warnings[Math.floor(i * step)]);
  }
  return keep.sort((a, b) => a.t - b.t);
}

/** Telemetria com tempos convertidos ao eixo comum (wall → dia/mês) quando misturada com logcat. */
export function alignTelemetry(t: Telemetry, toMonthDay: boolean): Telemetry {
  if (!toMonthDay || t.clock !== "wall") return t;
  return { ...t, clock: "month-day", series: t.series.map((s) => ({ ...s, points: s.points.map((p) => ({ t: toComparable(p.t, "wall"), v: p.v })) })) };
}
