import type { Severity } from "../types";

export const SEVERITIES: Severity[] = ["fatal", "error", "warning", "info", "debug", "verbose", "unknown"];

/** Peso para ordenar (maior = mais grave). */
export const SEVERITY_RANK: Record<Severity, number> = {
  fatal: 6,
  error: 5,
  warning: 4,
  info: 3,
  debug: 2,
  verbose: 1,
  unknown: 0,
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  verbose: "Verbose",
  debug: "Debug",
  info: "Info",
  warning: "Aviso",
  error: "Erro",
  fatal: "Fatal",
  unknown: "Desconhecido",
};

const LETTER: Record<string, Severity> = { V: "verbose", D: "debug", I: "info", W: "warning", E: "error", F: "fatal", A: "fatal" };

const WORDS: [RegExp, Severity][] = [
  [/^(verbose|trace|v)$/i, "verbose"],
  [/^(debug|dbg|d)$/i, "debug"],
  [/^(info|information|notice|i)$/i, "info"],
  [/^(warn|warning|wrn|w)$/i, "warning"],
  [/^(error|err|severe|e)$/i, "error"],
  [/^(fatal|assert|critical|crit|panic|wtf|f|a)$/i, "fatal"],
];

/** Normaliza letras do logcat (V/D/I/W/E/F/A), palavras e prioridades numéricas do Android (2–7). */
export function normalizeSeverity(value: unknown): Severity {
  if (value == null) return "unknown";
  if (typeof value === "number") {
    // android.util.Log: VERBOSE=2 … ASSERT=7
    return ({ 2: "verbose", 3: "debug", 4: "info", 5: "warning", 6: "error", 7: "fatal" } as Record<number, Severity>)[value] ?? "unknown";
  }
  const s = String(value).trim();
  if (s.length === 1 && LETTER[s.toUpperCase()]) return LETTER[s.toUpperCase()];
  if (/^\d$/.test(s)) return normalizeSeverity(Number(s));
  for (const [re, sev] of WORDS) if (re.test(s)) return sev;
  return "unknown";
}

export const isProblem = (s: Severity) => s === "error" || s === "fatal" || s === "warning";
export const isError = (s: Severity) => s === "error" || s === "fatal";
