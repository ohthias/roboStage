// ---------------------------------------------------------------------------
// Estatística básica do LabTest. Funções puras; `null` sempre significa
// "sem dado" (nunca é tratado como zero).
// ---------------------------------------------------------------------------

export const MIN_SAMPLES_STDDEV = 2;

const finite = (values: readonly (number | null | undefined)[]) =>
  values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));

export function mean(values: readonly (number | null | undefined)[]): number | null {
  const v = finite(values);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function median(values: readonly (number | null | undefined)[]): number | null {
  const v = finite(values).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** Desvio-padrão amostral (n − 1). Precisa de pelo menos 2 valores. */
export function stdDev(values: readonly (number | null | undefined)[]): number | null {
  const v = finite(values);
  if (v.length < MIN_SAMPLES_STDDEV) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((acc, x) => acc + (x - m) ** 2, 0) / (v.length - 1));
}

/** Coeficiente de variação (desvio / |média|). null se a média for 0. */
export function coefficientOfVariation(values: readonly (number | null | undefined)[]): number | null {
  const m = mean(values);
  const sd = stdDev(values);
  if (m === null || sd === null || m === 0) return null;
  return sd / Math.abs(m);
}

export function min(values: readonly (number | null | undefined)[]): number | null {
  const v = finite(values);
  return v.length ? Math.min(...v) : null;
}

export function max(values: readonly (number | null | undefined)[]): number | null {
  const v = finite(values);
  return v.length ? Math.max(...v) : null;
}

export function sum(values: readonly (number | null | undefined)[]): number | null {
  const v = finite(values);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
}

/**
 * Limite inferior do intervalo de Wilson (95%) para uma proporção. Usado como
 * "confiabilidade": 9/10 e 90/100 têm a mesma taxa, mas a segunda é mais
 * confiável.
 */
export function wilsonLowerBound(successes: number, total: number, z = 1.96): number | null {
  if (total <= 0) return null;
  const p = successes / total;
  const denom = 1 + (z * z) / total;
  const centre = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * total)) / total);
  return Math.max(0, (centre - margin) / denom);
}

export interface SampleSummary {
  /** Tentativas consideradas (válidas). */
  n: number;
  /** Quantas dessas tinham valor (as demais estão sem dado). */
  withValue: number;
  missing: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  stdDev: number | null;
}

export function summarize(values: readonly (number | null | undefined)[]): SampleSummary {
  const v = finite(values);
  return {
    n: values.length,
    withValue: v.length,
    missing: values.length - v.length,
    mean: mean(v),
    median: median(v),
    min: min(v),
    max: max(v),
    stdDev: stdDev(v),
  };
}
