/**
 * Modelo geométrico idealizado de travessia de lacuna (sem escorregamento).
 * Desvio lateral ao fim da lacuna: d = L · tan(θ).
 */
import { SPECS, type Level } from "./rules-2026";

/** Metade da largura útil do array de sensores (cm) para "reencontrar" a linha. */
export const CAPTURE_HALF_WIDTH_CM = 3;
/** Varredura lateral máxima da busca limitada, para cada lado (cm). */
export const SEARCH_SWEEP_CM = 4;

export function maxGap(level: Level) {
  return SPECS.gap.maxCm[level];
}

/**
 * Comprimento aceito no modo manual. Fora do treino extra, limita ao máximo do
 * nível; no treino extra (rotulado), aceita até 2× o máximo.
 */
export function clampGapLength(lengthCm: number, level: Level, trainingExtra = false) {
  const max = trainingExtra ? maxGap(level) * 2 : maxGap(level);
  if (!Number.isFinite(lengthCm)) return 0;
  return Math.min(max, Math.max(0, lengthCm));
}

export function isOfficialGap(lengthCm: number, level: Level) {
  return lengthCm > 0 && lengthCm <= maxGap(level);
}

export function lateralOffset(lengthCm: number, angleDeg: number) {
  return lengthCm * Math.tan((angleDeg * Math.PI) / 180);
}

export type GapOutcome = {
  offsetCm: number;
  /** Reencontra já no fim da lacuna. */
  immediate: boolean;
  /** Reencontra durante a busca limitada. */
  withinSearch: boolean;
  result: "found" | "search" | "lost";
};

/**
 * "found" = capturou no fim da lacuna; "search" = capturou numa varredura
 * lateral limitada (±SEARCH_SWEEP_CM); "lost" = a busca acabou sem a linha.
 */
export function gapOutcome(lengthCm: number, angleDeg: number): GapOutcome {
  const offsetCm = lateralOffset(lengthCm, angleDeg);
  const immediate = Math.abs(offsetCm) <= CAPTURE_HALF_WIDTH_CM;
  const withinSearch = !immediate && Math.abs(offsetCm) <= CAPTURE_HALF_WIDTH_CM + SEARCH_SWEEP_CM;
  return { offsetCm, immediate, withinSearch, result: immediate ? "found" : withinSearch ? "search" : "lost" };
}

/** Distância percorrida em t segundos (caso do Sam: "avançar sempre 1 s"). */
export function distanceInTime(speedCmS: number, seconds: number) {
  return Math.max(0, speedCmS) * Math.max(0, seconds);
}
