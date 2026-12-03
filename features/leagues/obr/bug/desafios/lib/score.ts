/**
 * Calculadora de aprendizagem da rodada (não é o sistema oficial).
 * total = ceil((trajeto + bônus de chegada) × 1,3^vivas × 1,3^morta × 1,5^surpresa)
 * Cálculo em inteiros (BigInt) para o ceil nunca errar por ponto flutuante.
 */
import { finishBonus, RESCUE_FACTOR, SURPRISE_FACTOR } from "./rules-2026";

export type RoundInput = {
  /** Pontos de trajeto já validados: partida, checkpoints e perigos, sem duplicidade. */
  path: number;
  failures: number;
  finishValid: boolean;
  /** Vivas resgatadas corretamente (0–2). */
  livesValid: number;
  /** Morta entregue corretamente depois de ambas as vivas. */
  deadValid: boolean;
  surpriseValid: boolean;
};

export type RoundResult = {
  path: number;
  finish: number;
  base: number;
  /** Fator acumulado como número (para exibir). */
  multiplier: number;
  rescueMultiplier: number;
  surpriseMultiplier: number;
  /** Resultado antes do arredondamento. */
  raw: number;
  total: number;
  factors: string[];
  /** Morta pedida sem as duas vivas: ignorada, com explicação. */
  deadIgnored: boolean;
};

export function normalizeInput(i: RoundInput): RoundInput {
  const livesValid = Math.min(2, Math.max(0, Math.floor(i.livesValid || 0)));
  return {
    path: Math.max(0, Math.floor(i.path || 0)),
    failures: Math.max(0, Math.floor(i.failures || 0)),
    finishValid: !!i.finishValid,
    livesValid,
    // a morta só vale depois de ambas as vivas
    deadValid: !!i.deadValid && livesValid === 2,
    surpriseValid: !!i.surpriseValid,
  };
}

export function roundScore(input: RoundInput): RoundResult {
  const i = normalizeInput(input);
  const finish = finishBonus(i.failures, i.finishValid);
  const base = i.path + finish;
  const rescueCount = i.livesValid + (i.deadValid ? 1 : 0);

  let num = BigInt(base);
  let den = BigInt(1);
  for (let k = 0; k < rescueCount; k++) {
    num *= BigInt(RESCUE_FACTOR.num);
    den *= BigInt(RESCUE_FACTOR.den);
  }
  if (i.surpriseValid) {
    num *= BigInt(SURPRISE_FACTOR.num);
    den *= BigInt(SURPRISE_FACTOR.den);
  }
  const total = Number((num + den - BigInt(1)) / den);
  const rescueMultiplier = Math.pow(1.3, rescueCount);
  const surpriseMultiplier = i.surpriseValid ? 1.5 : 1;

  const factors: string[] = [];
  for (let k = 0; k < i.livesValid; k++) factors.push("viva na área verde ×1,3");
  if (i.deadValid) factors.push("morta na área vermelha após as vivas ×1,3");
  if (i.surpriseValid) factors.push("Desafio Surpresa ×1,5");

  return {
    path: i.path,
    finish,
    base,
    multiplier: rescueMultiplier * surpriseMultiplier,
    rescueMultiplier,
    surpriseMultiplier,
    raw: Number(num) / Number(den),
    total,
    factors,
    deadIgnored: !!input.deadValid && !i.deadValid,
  };
}
