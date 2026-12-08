/** .BUG — PWM de 8 bits (0–255) a partir do ciclo de trabalho. */
import { clamp } from "@/features/leagues/obr/bug/shared/lib/math";

export const PWM_8BIT_MAX = 255;

/** Ciclo de trabalho (0–100 %) → comando de 8 bits arredondado. 50 % ≈ 128. */
export function dutyToPwm8(dutyPercent: number) {
  return Math.round((clamp(dutyPercent, 0, 100) / 100) * PWM_8BIT_MAX);
}

/**
 * Pontos de uma onda quadrada (para SVG): `cycles` períodos de `width` px,
 * nível alto em `high`, baixo em `low`. 0 % fica sempre baixo e 100 % sempre alto,
 * sem bordas verticais falsas.
 */
export function squareWave(dutyPercent: number, cycles: number, width: number, high: number, low: number) {
  const d = clamp(dutyPercent, 0, 100) / 100;
  const period = width / cycles;
  if (d <= 0) return [`0,${low}`, `${width},${low}`];
  if (d >= 1) return [`0,${high}`, `${width},${high}`];
  const pts: string[] = [];
  for (let i = 0; i < cycles; i++) {
    const x0 = i * period;
    const x1 = x0 + d * period;
    const x2 = x0 + period;
    pts.push(`${x0},${low}`, `${x0},${high}`, `${x1},${high}`, `${x1},${low}`, `${x2},${low}`);
  }
  return pts;
}
