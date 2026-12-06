import type { ClockKind, TimeUnit } from "../types";

/**
 * Tempos do DebugDeck. Nada é inventado: datas sem ano (logcat) ficam no
 * relógio "month-day" e só se comparam com outras do mesmo tipo. O ano
 * interno (2000, bissexto) existe só para ordenar e nunca é exibido.
 */
const BASE_YEAR = 2000;

export interface ParsedTime {
  t: number;
  clock: ClockKind;
}

const RE_MD = /^(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2}):(\d{2})(?:[.,](\d{1,9}))?$/;
const RE_WALL = /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{1,2}):(\d{2}):(\d{2})(?:[.,](\d{1,9}))?$/;
const RE_ISO_ZONE = /^\d{4}-\d{2}-\d{2}[T\s]\d{1,2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})$/i;
const RE_CLOCK = /^(\d{1,2}):(\d{2}):(\d{2})(?:[.,](\d{1,9}))?$/;

const frac = (s?: string) => (s ? Math.round(Number(`0.${s}`) * 1000) : 0);

function valid(month: number, day: number, h: number, m: number, s: number) {
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 && h < 24 && m < 60 && s < 61;
}

/** Interpreta um texto de data/hora. Retorna null quando o formato não é reconhecido. */
export function parseTimeText(text: string): ParsedTime | null {
  const s = text.trim();
  let m = RE_MD.exec(s);
  if (m) {
    const [mo, d, h, mi, se] = [+m[1], +m[2], +m[3], +m[4], +m[5]];
    if (!valid(mo, d, h, mi, se)) return null;
    return { t: Date.UTC(BASE_YEAR, mo - 1, d, h, mi, se, frac(m[6])), clock: "month-day" };
  }
  if (RE_ISO_ZONE.test(s)) {
    const t = Date.parse(s.replace(" ", "T").replace(",", "."));
    return Number.isFinite(t) ? { t, clock: "instant" } : null;
  }
  m = RE_WALL.exec(s);
  if (m) {
    const [y, mo, d, h, mi, se] = [+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]];
    if (!valid(mo, d, h, mi, se)) return null;
    return { t: Date.UTC(y, mo - 1, d, h, mi, se, frac(m[7])), clock: "wall" };
  }
  m = RE_CLOCK.exec(s);
  if (m) {
    // Só hora, sem data: tratada como tempo relativo ao início do dia do arquivo.
    const [h, mi, se] = [+m[1], +m[2], +m[3]];
    if (h >= 24 || mi >= 60 || se >= 61) return null;
    return { t: ((h * 60 + mi) * 60 + se) * 1000 + frac(m[4]), clock: "relative" };
  }
  return null;
}

/**
 * Coluna numérica de tempo: epoch (ms ou s) vira "instant"; o resto é
 * relativo. A unidade só é convertida para ms quando o cabeçalho a diz.
 */
export function numericTimeClock(header: string, values: (number | null)[]): { clock: ClockKind; timeUnit: TimeUnit; scale: number } | null {
  const xs = values.filter((v): v is number => v != null);
  if (xs.length < 2) return null;
  let increasing = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i] >= xs[i - 1]) increasing++;
  if (increasing / (xs.length - 1) < 0.95) return null;
  const median = xs[Math.floor(xs.length / 2)];
  if (median > 1e12 && median < 1e14) return { clock: "instant", timeUnit: "ms", scale: 1 };
  if (median > 1e9 && median < 1e10 && !/ms|milli/i.test(header)) return { clock: "instant", timeUnit: "ms", scale: 1000 };
  const h = header.toLowerCase();
  if (/(\bns\b|nano|_ns\b|\(ns\))/.test(h)) return { clock: "relative", timeUnit: "ms", scale: 1e-6 };
  if (/(\bus\b|micro|_us\b|\(us\)|µs)/.test(h)) return { clock: "relative", timeUnit: "ms", scale: 1e-3 };
  if (/(ms\b|millis|milli|_ms|\(ms\))/.test(h)) return { clock: "relative", timeUnit: "ms", scale: 1 };
  if (/(\bs\b|\bsec|seconds|segundos|_s\b|\(s\))/.test(h)) return { clock: "relative", timeUnit: "ms", scale: 1000 };
  return { clock: "relative", timeUnit: "raw", scale: 1 };
}

/** Converte um tempo para a escala comparável entre relógios compatíveis (wall → month-day). */
export function toComparable(t: number, clock: ClockKind): number {
  if (clock !== "wall") return t;
  const d = new Date(t);
  return Date.UTC(BASE_YEAR, d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
}

/** Relógios que podem ser alinhados no mesmo eixo. `sameFile` libera tempos relativos. */
export function clocksCompatible(a: ClockKind, b: ClockKind, sameFile: boolean): boolean {
  if (a === "none" || b === "none") return false;
  const absolute = (c: ClockKind) => c === "month-day" || c === "wall";
  if (absolute(a) && absolute(b)) return true;
  if (a === "instant" && b === "instant") return true;
  return a === "relative" && b === "relative" && sameFile;
}

export const CLOCK_LABEL: Record<ClockKind, string> = {
  "month-day": "data e hora sem ano (logcat)",
  wall: "data e hora",
  instant: "instante absoluto",
  relative: "tempo desde o início",
  none: "sem tempo",
};

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** Formata um tempo no relógio dado (curto, para eixos e tabelas). */
export function formatTime(t: number, clock: ClockKind, unit: TimeUnit = "ms", withDate = false): string {
  if (clock === "none") return `#${Math.round(t)}`;
  if (unit === "raw") return t.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  if (clock === "relative") return formatDuration(t, true);
  const d = new Date(t);
  const hms = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}`;
  if (clock === "instant") {
    // instante absoluto: mostra no fuso de quem está vendo
    const l = new Date(t);
    const loc = `${pad(l.getHours())}:${pad(l.getMinutes())}:${pad(l.getSeconds())}.${pad(l.getMilliseconds(), 3)}`;
    return withDate ? `${l.toLocaleDateString("pt-BR")} ${loc}` : loc;
  }
  if (!withDate) return hms;
  const date = clock === "wall" ? `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}`;
  return `${date} ${hms}`;
}

/** Duração em ms → "1 h 02 min", "3 min 05 s", "12,4 s", "850 ms". */
export function formatDuration(ms: number, signed = false): string {
  const neg = ms < 0;
  const a = Math.abs(ms);
  let out: string;
  if (a < 1000) out = `${Math.round(a)} ms`;
  else if (a < 60_000) out = `${(a / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`;
  else if (a < 3_600_000) out = `${Math.floor(a / 60_000)} min ${pad(Math.floor((a % 60_000) / 1000))} s`;
  else out = `${Math.floor(a / 3_600_000)} h ${pad(Math.floor((a % 3_600_000) / 60_000))} min`;
  return signed && neg ? `−${out}` : out;
}

/** Intervalo entre dois tempos, considerando a unidade. */
export function formatSpan(min: number, max: number, unit: TimeUnit, clock: ClockKind): string {
  if (clock === "none") return `${Math.round(max - min) + 1} amostras`;
  if (unit === "raw") return `${(max - min).toLocaleString("pt-BR", { maximumFractionDigits: 3 })} (unidade do arquivo)`;
  return formatDuration(max - min);
}
