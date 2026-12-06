import type { SensorConfig } from "../types";

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Inversão lógica: min + max − bruto. Com a faixa 0–1023, 850 vira 173.
 * Só muda a interpretação; o valor bruto recebido continua o mesmo.
 */
export function invertValue(raw: number, min: number, max: number): number {
  return min + max - raw;
}

/** Valor interpretado: o bruto, ou o invertido se a opção estiver ligada. */
export function interpret(raw: number, sensor: Pick<SensorConfig, "invert" | "min" | "max">): number {
  return sensor.invert ? invertValue(raw, sensor.min, sensor.max) : raw;
}

/**
 * Normaliza para 0–100 dentro da faixa do sensor (0 = claro, 100 = escuro,
 * quando a polaridade está certa). Faixa vazia ou inválida devolve null.
 */
export function normalize(raw: number, sensor: Pick<SensorConfig, "invert" | "min" | "max">): number | null {
  const span = sensor.max - sensor.min;
  if (!Number.isFinite(raw) || !(span > 0)) return null;
  return clamp(((interpret(raw, sensor) - sensor.min) / span) * 100, 0, 100);
}

/** Limiar em % convertido para o valor bruto equivalente (considerando a inversão). */
export function thresholdToRaw(sensor: Pick<SensorConfig, "invert" | "min" | "max" | "threshold">): number {
  const interpreted = sensor.min + (sensor.threshold / 100) * (sensor.max - sensor.min);
  return sensor.invert ? invertValue(interpreted, sensor.min, sensor.max) : interpreted;
}

/** Valor bruto convertido para % do limiar (inverso de thresholdToRaw). */
export function rawToPercent(raw: number, sensor: Pick<SensorConfig, "invert" | "min" | "max">): number {
  return normalize(raw, sensor) ?? 0;
}

/** O valor bruto está fora da faixa configurada além da tolerância (fração da faixa)? */
export function isOutOfRange(raw: number, sensor: Pick<SensorConfig, "min" | "max">, tolerance = 0.08): boolean {
  const span = sensor.max - sensor.min;
  if (!(span > 0)) return true;
  return raw < sensor.min - span * tolerance || raw > sensor.max + span * tolerance;
}
