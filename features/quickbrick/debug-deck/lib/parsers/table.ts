import type { ClockKind, LogRecord, TabularData, Telemetry, TimeColumn } from "../../types";
import { classifyVariable, detectComponent, unitFromHeader } from "../extract";
import { normalizeSeverity } from "../severity";
import { numericTimeClock, parseTimeText } from "../time";
import { makeRecord } from "./common";

/**
 * Tabelas (CSV e JSON): colunas numéricas, colunas de tempo candidatas e,
 * quando houver coluna de mensagem, registros de eventos.
 */

export type Cell = string | number | boolean | null;

const TIME_HEADER = /^(t|time|tempo|timestamp|ts|elapsed|elapsed_?\w*|seconds|secs|sec|millis|ms|nanos|ns|runtime|clock|datetime|date|data|hora|hour|time_?\w*|\w*_?time(_\w+)?|\w*timestamp\w*)$/i;
const MESSAGE_HEADER = /^(message|msg|text|event|evento|mensagem|log|description|descricao|descrição|detail)$/i;
const LEVEL_HEADER = /^(level|severity|priority|prio|severidade|nivel|nível|loglevel|log_level)$/i;
const TAG_HEADER = /^(tag|source|origem|logger|category|categoria|component|componente|subsystem)$/i;

export function toNumber(cell: Cell, decimalComma = false): number | null {
  if (cell == null || cell === "") return null;
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  if (typeof cell === "boolean") return null;
  let s = cell.trim();
  if (!s) return null;
  if (decimalComma) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const cellText = (c: Cell) => (c == null ? "" : String(c));

export function buildTable(headers: string[], rows: Cell[][], decimalComma = false): TabularData {
  const cols = headers.length;
  const numeric: (number | null)[][] = headers.map(() => new Array(rows.length).fill(null));
  const nonEmpty = new Array(cols).fill(0);
  const numericCount = new Array(cols).fill(0);
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < cols; c++) {
      const cell = row[c] ?? null;
      if (cell == null || cell === "") continue;
      nonEmpty[c]++;
      const n = toNumber(cell, decimalComma);
      if (n != null) {
        numeric[c][r] = n;
        numericCount[c]++;
      }
    }
  }

  const numericColumns: number[] = [];
  for (let c = 0; c < cols; c++) if (numericCount[c] >= 2 && numericCount[c] / Math.max(1, nonEmpty[c]) >= 0.6) numericColumns.push(c);

  const timeColumns: TimeColumn[] = [];
  let suggestedTime = -1;
  for (let c = 0; c < cols; c++) {
    const header = headers[c];
    const named = TIME_HEADER.test(header.trim());
    if (numericColumns.includes(c)) {
      const info = numericTimeClock(header, numeric[c]);
      if (!info) continue;
      const values = numeric[c].map((v) => (v == null ? null : v * info.scale));
      timeColumns.push({ index: c, header, clock: info.clock, timeUnit: info.timeUnit, values });
      if (named && suggestedTime === -1) suggestedTime = c;
      continue;
    }
    // coluna de texto: datas/horas legíveis
    if (nonEmpty[c] < 2) continue;
    const parsed: (number | null)[] = new Array(rows.length).fill(null);
    const clocks = new Map<ClockKind, number>();
    let ok = 0;
    for (let r = 0; r < rows.length; r++) {
      const t = rows[r][c];
      if (t == null || t === "") continue;
      const p = typeof t === "string" ? parseTimeText(t) : null;
      if (p) {
        parsed[r] = p.t;
        clocks.set(p.clock, (clocks.get(p.clock) ?? 0) + 1);
        ok++;
      }
    }
    if (ok / nonEmpty[c] < 0.8) continue;
    let clock: ClockKind = "none";
    let best = 0;
    for (const [k, n] of clocks) if (n > best) (clock = k), (best = n);
    timeColumns.push({ index: c, header, clock, timeUnit: "ms", values: parsed });
    if (suggestedTime === -1) suggestedTime = c;
  }

  return { headers, rowCount: rows.length, numeric, numericColumns, timeColumns, suggestedTime };
}

/** Monta a telemetria a partir da coluna de tempo escolhida (-1 = número da amostra). */
export function telemetryFromTable(fileName: string, table: TabularData, timeIndex: number): Telemetry | null {
  const time = table.timeColumns.find((t) => t.index === timeIndex) ?? null;
  // colunas de tempo com nome de tempo não viram variável; uma coluna crescente
  // qualquer (ex.: posição do encoder) continua disponível como série
  const isTimeNamed = (c: number) => table.timeColumns.some((t) => t.index === c) && TIME_HEADER.test(table.headers[c].trim());
  const series = table.numericColumns
    .filter((c) => c !== timeIndex && !isTimeNamed(c))
    .map((c) => {
      const { name, unit } = unitFromHeader(table.headers[c]);
      const points: { t: number; v: number }[] = [];
      const col = table.numeric[c];
      for (let r = 0; r < table.rowCount; r++) {
        const v = col[r];
        const t = time ? time.values[r] : r + 1;
        if (v != null && t != null) points.push({ t, v });
      }
      if (time) points.sort((a, b) => a.t - b.t);
      return { id: `col:${c}`, name: name || table.headers[c], unit, kind: classifyVariable(name, unit), points };
    })
    .filter((s) => s.points.length >= 2);
  if (!series.length) return null;
  return {
    fileName,
    clock: time ? time.clock : "none",
    timeUnit: time ? time.timeUnit : "ms",
    timeLabel: time ? time.header : "amostra",
    origin: "table",
    series,
  };
}

/** Registros de eventos de uma tabela com coluna de mensagem. */
export function recordsFromTable(headers: string[], rows: Cell[][], table: TabularData, lineOf: (row: number) => number, rawOf: (row: number) => string): LogRecord[] | null {
  const msgCol = headers.findIndex((h) => MESSAGE_HEADER.test(h.trim()));
  if (msgCol === -1) return null;
  const levelCol = headers.findIndex((h) => LEVEL_HEADER.test(h.trim()));
  const tagCol = headers.findIndex((h) => TAG_HEADER.test(h.trim()));
  const time = table.timeColumns.find((t) => t.index === table.suggestedTime) ?? null;
  const out: LogRecord[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const message = cellText(row[msgCol] ?? null);
    if (!message) continue;
    const t = time ? time.values[r] : null;
    const tagText = tagCol >= 0 ? cellText(row[tagCol] ?? null) || null : null;
    out.push(
      makeRecord({
        id: out.length,
        message,
        time: t,
        timeText: time ? cellText(row[time.index] ?? null) || null : null,
        severity: levelCol >= 0 ? normalizeSeverity(row[levelCol]) : "unknown",
        tag: tagText,
        component: detectComponent(`${tagText ?? ""} ${message}`),
        line: lineOf(r),
        raw: rawOf(r),
      }),
    );
  }
  return out;
}
