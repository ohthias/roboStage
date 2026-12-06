import type { LogRecord, Severity } from "../types";

export interface EventFilter {
  query: string;
  /** Vazio = todas. */
  severities: Severity[];
  tag: string | null;
  range: [number, number] | null;
  /** Recorte por um conjunto de registros (grupo, regra do assistente). */
  ids: number[] | null;
  idsLabel: string | null;
  markedOnly: boolean;
  order: "asc" | "desc";
}

export const defaultFilter = (): EventFilter => ({ query: "", severities: [], tag: null, range: null, ids: null, idsLabel: null, markedOnly: false, order: "asc" });

export const isFiltered = (f: EventFilter) => !!(f.query || f.severities.length || f.tag || f.range || f.ids || f.markedOnly);

/** Aplica os filtros. A ordem cronológica segue a ordem do arquivo (o log já é gravado em sequência). */
export function applyFilter(records: LogRecord[], f: EventFilter, marked: Set<number>): LogRecord[] {
  const q = f.query.trim().toLowerCase();
  const sev = f.severities.length ? new Set(f.severities) : null;
  const ids = f.ids ? new Set(f.ids) : null;
  const out: LogRecord[] = [];
  for (const r of records) {
    if (sev && !sev.has(r.severity)) continue;
    if (f.tag && r.tag !== f.tag) continue;
    if (ids && !ids.has(r.id)) continue;
    if (f.markedOnly && !marked.has(r.id)) continue;
    if (f.range && (r.time == null || r.time < f.range[0] || r.time > f.range[1])) continue;
    if (q && !r.message.toLowerCase().includes(q) && !(r.tag ?? "").toLowerCase().includes(q) && !(r.component ?? "").toLowerCase().includes(q)) continue;
    out.push(r);
  }
  return f.order === "desc" ? out.reverse() : out;
}
