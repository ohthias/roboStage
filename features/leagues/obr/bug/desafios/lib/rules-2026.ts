/**
 * Regras da Robótica de Resgate usadas pela jornada .BUG: Desafios da Arena.
 *
 * Fonte única: Manual de Regras e Instruções — Modalidade Prática: Robótica de
 * Resgate Presencial/Nacional, versão 1.0, outubro de 2026 (Caderno Verde,
 * pp. 18–53; Caderno Azul, pp. 13–15). Unidade lógica: centímetros.
 *
 * Este módulo é didático: não substitui a arbitragem nem o pontuador oficial.
 * O pontuador do RoboStage (`features/leagues/obr/score`) segue outra versão de
 * regras (rodada de 300 s e fator ×1,1 para vítima invertida) e não é alterado aqui.
 */

export const RULES_VERSION = "OBR Resgate Presencial/Nacional 2026 · v1.0 (out/2026)";
export const MANUAL_URL = "https://obr.robocup.org.br/documentos-e-manuais/";

export type Level = 1 | 2;

/** Medidas com tolerância e páginas do manual. */
export const SPECS = {
  tile: { sizeCm: 30, toleranceCm: 2, minTiles: 8, pages: [18, 19, 20, 21, 22, 23, 24, 25] },
  line: { minWidthCm: 1, maxWidthCm: 2, maxStepMm: 3, pages: [18] },
  gap: { maxCm: { 1: 15, 2: 20 } as Record<Level, number>, minLeadCm: 5, pages: [30] },
  green: { sizeCm: 2.5, pages: [32, 33, 34] },
  obstacle: { minHeightCm: 15, pages: [27, 28] },
  bump: { maxHeightCm: 1, maxFootprintCm: 30, pages: [29] },
  ramp: { widthCm: 30, maxAngleDeg: 25, toleranceDeg: 1, pages: [31] },
  seesaw: { angleDeg: 20, toleranceDeg: 2, pages: [36, 45] },
  passage: { minWidthCm: 25, minHeightCm: 25, pages: [35] },
  room: {
    sizesCm: [
      [90, 90],
      [120, 90],
    ] as const,
    minWallCm: 10,
    wallToleranceCm: 1,
    doorCm: 25,
    stripeMm: 25,
    areaLegCm: 30,
    barrier: { 1: { heightMm: 5, hollow: false }, 2: { heightMm: 60, hollow: true } } as Record<Level, { heightMm: number; hollow: boolean }>,
    pages: [38, 39, 40, 41, 42, 43],
  },
  victims: { live: 2, dead: 1, minDiameterCm: 4, maxDiameterCm: 5, maxMassG: 80, pages: [40, 41] },
  finish: { stripeWidthMm: 25, stripeLengthMm: 300, stopSeconds: 5, pages: [37] },
  routine: { seconds: 480, idleFailSeconds: 10, pages: [44, 51, 52] },
} as const;

/** Pontos por perigo (percurso). `per` explica a unidade de contagem. */
export const HAZARD_POINTS = {
  obstacle: { points: 20, per: "obstáculo" },
  seesaw: { points: 20, per: "gangorra" },
  gap: { points: 10, per: "ladrilho com gap(s)" },
  bump: { points: 10, per: "ladrilho com lombada(s)" },
  ramp: { points: 10, per: "ladrilho de rampa" },
  "intersection-marked": { points: 10, per: "interseção" },
  "intersection-unmarked": { points: 10, per: "interseção" },
  "dead-end": { points: 10, per: "beco sem saída" },
  passage: { points: 0, per: "passagem" },
} as const;

export type HazardKind = keyof typeof HAZARD_POINTS;

export const START_POINTS = 5;
export const FINISH_MAX = 60;
export const FINISH_PENALTY = 5;

/** Pontos por ladrilho ao alcançar um checkpoint, pela tentativa do segmento. */
export function checkpointRate(attempt: number): 5 | 3 | 1 | 0 {
  if (!Number.isFinite(attempt) || attempt <= 1) return 5;
  if (attempt === 2) return 3;
  if (attempt === 3) return 1;
  return 0;
}

/** Bônus de chegada: max(0, 60 − 5 × falhas) quando a chegada é válida; senão 0. */
export function finishBonus(failures: number, valid: boolean): number {
  if (!valid) return 0;
  const f = Math.max(0, Math.floor(failures || 0));
  return Math.max(0, FINISH_MAX - FINISH_PENALTY * f);
}

/** Fatores como frações (evita erro de ponto flutuante no arredondamento). */
export const RESCUE_FACTOR = { num: 13, den: 10 } as const;
export const SURPRISE_FACTOR = { num: 3, den: 2 } as const;
