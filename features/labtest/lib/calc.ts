// ---------------------------------------------------------------------------
// Campos calculados dos presets (CalibraBot). A equipe digita as medições e o
// LabTest calcula o resto — no formulário (ao vivo) e de novo no servidor.
//
//   "ratio:a/b"     → a ÷ b × 100 (porcentagem, 1 casa)
//   "per:a/b"       → a ÷ b (2 casas)
//   "mingap:a,b,c"  → menor distância entre quaisquer dois valores
//                     (ex.: margem de separação entre leituras de cores)
//   "diff:a-b"      → a − b (2 casas; ex.: atraso = real − previsto)
//   "absdiff:a-b"   → |a − b| (2 casas; ex.: erro até o alvo)
//   "pcterr:a/b"    → |a − b| ÷ |b| × 100 (erro relativo ao alvo b, 1 casa)
//   "mean:a,b,c"    → média dos valores preenchidos (2 casas)
//   "spread:a,b,c"  → maior − menor dos valores preenchidos (2 casas)
//
// Campo vazio não vira zero: sem os dados necessários o resultado fica null.
// ---------------------------------------------------------------------------

type Values = Record<string, unknown>;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Campos usados por uma fórmula. */
export function calcInputs(calc: string): string[] {
  const [, expr = ""] = calc.split(":");
  return expr.split(/[/,-]/).map((s) => s.trim()).filter(Boolean);
}

function pair(expr: string, sep: string, values: Values) {
  const [a, b] = expr.split(sep).map((s) => num(values[s.trim()]));
  return a === null || b === null || a === undefined || b === undefined ? null : ([a, b] as const);
}

function list(expr: string, values: Values) {
  return expr
    .split(",")
    .map((s) => num(values[s.trim()]))
    .filter((v): v is number => v !== null);
}

/** Resultado da fórmula, ou null se faltam dados. */
export function computeCalc(calc: string, values: Values): number | null {
  const [kind, expr = ""] = calc.split(":");

  if (kind === "ratio" || kind === "per") {
    const p = pair(expr, "/", values);
    if (!p || p[1] === 0) return null;
    const v = p[0] / p[1];
    return kind === "ratio" ? r1(v * 100) : r2(v);
  }

  if (kind === "pcterr") {
    const p = pair(expr, "/", values);
    if (!p || p[1] === 0) return null;
    return r1((Math.abs(p[0] - p[1]) / Math.abs(p[1])) * 100);
  }

  if (kind === "diff" || kind === "absdiff") {
    const p = pair(expr, "-", values);
    if (!p) return null;
    const v = p[0] - p[1];
    return r2(kind === "absdiff" ? Math.abs(v) : v);
  }

  if (kind === "mean") {
    const l = list(expr, values);
    return l.length ? r2(l.reduce((s, v) => s + v, 0) / l.length) : null;
  }

  if (kind === "spread") {
    const l = list(expr, values);
    return l.length >= 2 ? r2(Math.max(...l) - Math.min(...l)) : null;
  }

  if (kind === "mingap") {
    const l = list(expr, values).sort((x, y) => x - y);
    if (l.length < 2) return null;
    let gap = Infinity;
    for (let i = 1; i < l.length; i++) gap = Math.min(gap, l[i] - l[i - 1]);
    return r2(gap);
  }

  return null;
}

export function isValidCalc(calc: unknown): calc is string {
  if (typeof calc !== "string") return false;
  const m = /^(ratio|per|pcterr|diff|absdiff|mean|spread|mingap):([a-z0-9_]+(?:[/,-][a-z0-9_]+)*)$/i.exec(calc);
  if (!m) return false;
  const [, kind, expr] = m;
  const parts = calcInputs(calc).length;
  if (kind === "ratio" || kind === "per" || kind === "pcterr") return /^[a-z0-9_]+\/[a-z0-9_]+$/i.test(expr);
  if (kind === "diff" || kind === "absdiff") return /^[a-z0-9_]+-[a-z0-9_]+$/i.test(expr);
  return /^[a-z0-9_]+(,[a-z0-9_]+)+$/i.test(expr) && parts >= 2;
}

/** Fórmula em palavras, com os rótulos dos campos (para a tela de execução). */
export function describeCalc(calc: string, label: (key: string) => string): string {
  const [kind, expr = ""] = calc.split(":");
  const parts = calcInputs(calc).map(label);
  switch (kind) {
    case "ratio":
      return `${parts[0]} ÷ ${parts[1]} × 100`;
    case "per":
      return `${parts[0]} ÷ ${parts[1]}`;
    case "pcterr":
      return `|${parts[0]} − ${parts[1]}| ÷ ${parts[1]} × 100`;
    case "diff":
      return `${parts[0]} − ${parts[1]}`;
    case "absdiff":
      return `|${parts[0]} − ${parts[1]}|`;
    case "mean":
      return `média de ${parts.join(", ")}`;
    case "spread":
      return `maior − menor entre ${parts.join(", ")}`;
    case "mingap":
      return `menor diferença entre ${parts.join(", ")}`;
    default:
      return expr;
  }
}
