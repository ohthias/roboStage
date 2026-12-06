import type { Analysis, LogRecord, ParseResult } from "../types";
import { getRule, CATEGORY_LABEL } from "./rules";
import { SEVERITY_LABEL } from "./severity";
import { CLOCK_LABEL, formatSpan } from "./time";

export interface ReportForm {
  testName: string;
  date: string;
  causes: string;
  actions: string;
  notes: string;
}

export const emptyReport = (): ReportForm => ({
  testName: "",
  date: new Date().toISOString().slice(0, 10),
  causes: "",
  actions: "",
  notes: "",
});

const fmtInt = (n: number) => n.toLocaleString("pt-BR");
const firstLine = (s: string) => s.split("\n", 1)[0];

export function summaryLines(file: ParseResult, a: Analysis): string[] {
  const lines = [
    `Registros: ${fmtInt(a.total)} (${fmtInt(a.bySeverity.error + a.bySeverity.fatal)} erros, ${fmtInt(a.bySeverity.warning)} avisos, ${fmtInt(a.rawCount)} brutos)`,
    `Formato: ${file.formatLabel}${file.origin ? ` · origem: ${file.origin}` : ""}`,
  ];
  if (a.timeRange) lines.push(`Intervalo registrado: ${formatSpan(a.timeRange.min, a.timeRange.max, file.logTimeUnit, file.logClock)} (${CLOCK_LABEL[file.logClock]})`);
  if (a.opModes.length) lines.push(`OpModes no log: ${a.opModes.join(", ")}`);
  return lines;
}

/** Possíveis causas sugeridas pelas regras que reconheceram os eventos marcados. */
export function suggestedCauses(records: LogRecord[]): string[] {
  const ids = new Set(records.flatMap((r) => r.rules));
  const out: string[] = [];
  for (const id of ids) {
    const rule = getRule(id);
    if (!rule) continue;
    out.push(`[${CATEGORY_LABEL[rule.category]}] ${rule.title}: ${rule.causes[0]}`);
  }
  return out;
}

export function suggestedChecks(records: LogRecord[]): string[] {
  const ids = new Set(records.flatMap((r) => r.rules));
  return [...ids].flatMap((id) => getRule(id)?.checks.slice(0, 2) ?? []);
}

/** Relatório em texto simples (copiar, colar no caderno de engenharia ou imprimir). */
export function reportText(form: ReportForm, file: ParseResult, a: Analysis, marked: LogRecord[]): string {
  const out: string[] = [];
  out.push(`RELATÓRIO DE DIAGNÓSTICO — DebugDeck (RoboStage)`);
  out.push(`Teste: ${form.testName || "(sem nome)"}`);
  out.push(`Data: ${form.date || "(sem data)"}`);
  out.push(`Arquivo analisado: ${file.fileName}`);
  out.push("");
  out.push("RESUMO DOS REGISTROS");
  for (const l of summaryLines(file, a)) out.push(`- ${l}`);
  out.push("");
  out.push(`EVENTOS SELECIONADOS (${marked.length})`);
  if (!marked.length) out.push("- Nenhum evento marcado.");
  for (const r of marked) {
    out.push(`- [${SEVERITY_LABEL[r.severity]}] ${r.timeText ?? "sem horário"} · linha ${r.line}${r.tag ? ` · ${r.tag}` : ""}`);
    out.push(`  ${firstLine(r.message)}`);
    for (const id of r.rules) {
      const rule = getRule(id);
      if (rule) out.push(`  Registro associado: ${rule.title} (${CATEGORY_LABEL[rule.category]})`);
    }
  }
  out.push("");
  out.push("POSSÍVEIS CAUSAS");
  out.push(form.causes.trim() || "- (não preenchido)");
  out.push("");
  out.push("AÇÕES CORRETIVAS");
  out.push(form.actions.trim() || "- (não preenchido)");
  out.push("");
  out.push("OBSERVAÇÕES DA EQUIPE");
  out.push(form.notes.trim() || "- (não preenchido)");
  out.push("");
  out.push("As possíveis causas são hipóteses para verificação, não diagnósticos confirmados.");
  return out.join("\n");
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function recordsCsv(records: LogRecord[]): string {
  const header = ["linha", "horario", "severidade", "tag", "componente", "opmode", "mensagem", "regras"];
  const rows = records.map((r) =>
    [r.line, r.timeText ?? "", SEVERITY_LABEL[r.severity], r.tag ?? "", r.component ?? "", r.opMode ?? "", r.message, r.rules.join(" ")].map(csvCell).join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function analysisJson(form: ReportForm, file: ParseResult, a: Analysis, marked: LogRecord[]): string {
  return JSON.stringify(
    {
      kind: "robostage/debug-deck-analysis",
      version: 1,
      generatedAt: new Date().toISOString(),
      report: form,
      file: { name: file.fileName, size: file.fileSize, format: file.formatLabel, origin: file.origin, clock: file.logClock, warnings: file.warnings },
      summary: {
        total: a.total,
        bySeverity: a.bySeverity,
        raw: a.rawCount,
        timeRange: a.timeRange,
        topTags: a.topTags,
        topComponents: a.topComponents,
        opModes: a.opModes,
        recurring: a.groups.filter((g) => g.count > 1).slice(0, 20).map((g) => ({ message: g.sample, tag: g.tag, severity: g.severity, count: g.count })),
        assistant: a.ruleHits.map((h) => ({ rule: h.ruleId, title: getRule(h.ruleId)?.title, count: h.count })),
      },
      markedEvents: marked.map((r) => ({ line: r.line, lineEnd: r.lineEnd, time: r.timeText, severity: r.severity, tag: r.tag, message: r.message, rules: r.rules })),
    },
    null,
    2,
  );
}
