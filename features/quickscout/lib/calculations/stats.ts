/** Estatística descritiva usada pelo motor analítico (sem dependências). */

export const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);

export function stdev(xs: number[]) {
  if (xs.length < 2) return NaN;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}

export function median(xs: number[]) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Inclinação da reta (mínimos quadrados) de ys em função da ordem 0..n−1. */
export function slope(ys: number[]) {
  const n = ys.length;
  if (n < 3) return NaN;
  const mx = (n - 1) / 2;
  const my = mean(ys);
  let num = 0;
  let den = 0;
  ys.forEach((y, i) => {
    num += (i - mx) * (y - my);
    den += (i - mx) ** 2;
  });
  return den ? num / den : NaN;
}

/**
 * Consistência 0–1 a partir do coeficiente de variação: 1 = placares
 * idênticos, 0 = desvio igual ou maior que a média.
 */
export function consistency(xs: number[]) {
  if (xs.length < 3) return NaN;
  const m = mean(xs);
  if (!(m > 0)) return NaN;
  return Math.max(0, Math.min(1, 1 - stdev(xs) / m));
}

/** Função de distribuição acumulada da normal padrão (Abramowitz–Stegun 7.1.26). */
export function normalCdf(z: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

/** Percentil (0–1) de `value` dentro de `pool`. */
export function percentile(value: number, pool: number[]) {
  const valid = pool.filter((x) => Number.isFinite(x));
  if (!valid.length || !Number.isFinite(value)) return NaN;
  const below = valid.filter((x) => x < value).length;
  const equal = valid.filter((x) => x === value).length;
  return (below + 0.5 * equal) / valid.length;
}

export const finite = (x: number) => (Number.isFinite(x) ? x : undefined);
