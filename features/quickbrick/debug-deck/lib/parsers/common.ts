import type { ClockKind, LogRecord, Severity, Telemetry, TimeUnit } from "../../types";
import { DEBUG_DECK_CONFIG } from "../config";
import { classifyVariable } from "../extract";

/** Erro com mensagem pronta para a pessoa (estrutura incompatível, arquivo inválido…). */
export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ParseError";
  }
}

export function makeRecord(partial: Partial<LogRecord> & Pick<LogRecord, "id" | "message" | "line" | "raw">): LogRecord {
  return {
    time: null,
    timeText: null,
    severity: "unknown" as Severity,
    tag: null,
    component: null,
    opMode: null,
    pid: null,
    tid: null,
    values: null,
    lineEnd: partial.line,
    parsed: true,
    rules: [],
    ...partial,
  };
}

/** Relógio predominante dos registros com tempo. */
export function dominantClock(clocks: Map<ClockKind, number>): ClockKind {
  let best: ClockKind = "none";
  let n = 0;
  for (const [c, count] of clocks) if (count > n) (best = c), (n = count);
  return best;
}

/**
 * Séries a partir dos pares nome=valor dos registros (ex.: "voltage=12.4V").
 * Só vira série o nome que aparece em registros com tempo pelo menos
 * `minLogSeriesSamples` vezes; a unidade é a escrita no próprio log.
 */
export function telemetryFromRecords(fileName: string, records: LogRecord[], units: Map<string, Map<string, number>>, clock: ClockKind, timeUnit: TimeUnit): Telemetry | null {
  if (clock === "none") return null;
  const points = new Map<string, { t: number; v: number }[]>();
  for (const r of records) {
    if (r.time == null || !r.values) continue;
    for (const [k, v] of Object.entries(r.values)) {
      let arr = points.get(k);
      if (!arr) points.set(k, (arr = []));
      arr.push({ t: r.time, v });
    }
  }
  const series = [...points.entries()]
    .filter(([, pts]) => pts.length >= DEBUG_DECK_CONFIG.minLogSeriesSamples)
    .map(([name, pts]) => {
      const u = units.get(name);
      let unit: string | null = null;
      if (u) {
        let best = 0;
        for (const [k, c] of u) if (c > best) (unit = k), (best = c);
      }
      pts.sort((a, b) => a.t - b.t);
      return { id: `log:${name}`, name, unit, kind: classifyVariable(name, unit), points: pts };
    });
  if (!series.length) return null;
  return { fileName, clock, timeUnit, timeLabel: "tempo do registro", origin: "log", series };
}

export function stripBom(text: string) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Recusa arquivos binários (muitos bytes nulos ou de controle no começo). */
export function assertText(text: string) {
  const head = text.slice(0, 4096);
  let bad = 0;
  for (let i = 0; i < head.length; i++) {
    const c = head.charCodeAt(i);
    if (c === 0 || (c < 9 && c !== 0)) bad++;
  }
  if (head.length && bad / head.length > 0.02) throw new ParseError("O arquivo parece binário. Envie o log em texto (.txt, .log, .logcat), .csv ou .json.");
}
