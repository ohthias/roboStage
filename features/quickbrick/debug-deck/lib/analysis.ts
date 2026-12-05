import type { Analysis, LogRecord, MessageGroup, Severity } from "../types";
import { matchRules } from "./rules";
import { SEVERITY_RANK, isProblem } from "./severity";

/**
 * Normaliza a mensagem para agrupar repetições equivalentes: números,
 * endereços, ids e textos entre aspas viram marcadores. Só a primeira
 * linha conta (o stack trace fica no registro original).
 */
export function messageSignature(message: string): string {
  return (message.split("\n", 1)[0] ?? "")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<id>")
    .replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, "<mac>")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, "<ip>")
    .replace(/0x[0-9a-f]+/gi, "<hex>")
    .replace(/"[^"]{0,120}"|'[^']{0,120}'/g, "<texto>")
    .replace(/@[0-9a-f]{4,}/gi, "@<ref>")
    .replace(/-?\d+(?:[.,]\d+)?/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

/** Prefiltro barato antes de rodar as regras do assistente. */
const RULE_HINT =
  /(respond|communicat|lynx|nack|time|usb|detach|attach|hardware|config|initiali|init\b|exception|error|caused by|stuck|stop|restart|battery|volt|brown|reset|watchdog|imu|bno|bhi|i2c|sensor|loop|cycle|frames|\bgc\b|paus|block|firmware|heartbeat|connection|disconnect|wifi|ft_?device|keep-?alive|reboot|power)/i;

export function applyRules(records: LogRecord[]) {
  for (const r of records) {
    const text = r.message.length > 4000 ? r.message.slice(0, 4000) : r.message;
    r.rules = RULE_HINT.test(text) || (r.tag && RULE_HINT.test(r.tag)) ? matchRules(text, r.tag) : [];
  }
}

const emptyCounts = (): Record<Severity, number> => ({ verbose: 0, debug: 0, info: 0, warning: 0, error: 0, fatal: 0, unknown: 0 });

export function analyze(records: LogRecord[]): Analysis {
  const bySeverity = emptyCounts();
  const tags = new Map<string, number>();
  const comps = new Map<string, number>();
  const groups = new Map<string, MessageGroup>();
  const rules = new Map<string, number[]>();
  const opModes = new Set<string>();
  let min = Infinity;
  let max = -Infinity;
  let rawCount = 0;

  for (const r of records) {
    bySeverity[r.severity]++;
    if (!r.parsed) rawCount++;
    if (r.tag) tags.set(r.tag, (tags.get(r.tag) ?? 0) + 1);
    if (r.component) comps.set(r.component, (comps.get(r.component) ?? 0) + 1);
    if (r.opMode) opModes.add(r.opMode);
    if (r.time != null) {
      if (r.time < min) min = r.time;
      if (r.time > max) max = r.time;
    }
    for (const id of r.rules) {
      let ids = rules.get(id);
      if (!ids) rules.set(id, (ids = []));
      ids.push(r.id);
    }
    const signature = messageSignature(r.message);
    if (!signature) continue;
    const key = `${isProblem(r.severity) ? "p" : "o"}|${r.tag ?? ""}|${signature}`;
    let g = groups.get(key);
    if (!g) {
      g = { key, signature, sample: r.message.split("\n", 1)[0], tag: r.tag, severity: r.severity, count: 0, ids: [], firstTime: r.timeText, lastTime: r.timeText };
      groups.set(key, g);
    }
    g.count++;
    g.ids.push(r.id);
    if (r.timeText) g.lastTime = r.timeText;
    if (SEVERITY_RANK[r.severity] > SEVERITY_RANK[g.severity]) g.severity = r.severity;
  }

  const sortedGroups = [...groups.values()].sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || b.count - a.count);
  const top = (m: Map<string, number>, n: number) =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n);

  return {
    total: records.length,
    bySeverity,
    rawCount,
    timeRange: Number.isFinite(min) ? { min, max } : null,
    groups: sortedGroups,
    topTags: top(tags, 12).map(([tag, count]) => ({ tag, count })),
    topComponents: top(comps, 10).map(([name, count]) => ({ name, count })),
    opModes: [...opModes],
    ruleHits: [...rules.entries()].map(([ruleId, ids]) => ({ ruleId, count: ids.length, ids })).sort((a, b) => b.count - a.count),
  };
}

/** Grupos de mensagens recorrentes entre erros e avisos (2+ ocorrências). */
export function recurringProblems(a: Analysis, limit = 8): MessageGroup[] {
  return a.groups.filter((g) => isProblem(g.severity) && g.count >= 2).slice(0, limit);
}

/** Histograma da linha do tempo: erros, avisos e demais registros por faixa. */
export function timelineBins(records: LogRecord[], range: { min: number; max: number }, bins = 60) {
  const span = Math.max(1, range.max - range.min);
  const size = span / bins;
  const out = Array.from({ length: bins }, (_, i) => ({ i, start: range.min + i * size, end: range.min + (i + 1) * size, errors: 0, warnings: 0, other: 0 }));
  for (const r of records) {
    if (r.time == null) continue;
    const idx = Math.min(bins - 1, Math.floor((r.time - range.min) / size));
    const b = out[idx];
    if (r.severity === "error" || r.severity === "fatal") b.errors++;
    else if (r.severity === "warning") b.warnings++;
    else b.other++;
  }
  return out;
}
