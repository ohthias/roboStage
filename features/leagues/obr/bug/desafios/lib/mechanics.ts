/**
 * Modelos mecânicos idealizados para lombada, rampa, gangorra e passagem.
 * Servem para raciocinar sobre geometria e forças; não preveem torque, tração,
 * flexão nem a capacidade real de um robô.
 */
import { SPECS } from "./rules-2026";

export const G = 9.81;
const rad = (deg: number) => (deg * Math.PI) / 180;

/* ------------------------------------------------------------------ lombada */

export type BumpInput = { bumpCm: number; wheelDiameterCm: number; clearanceCm: number; sensorHeightCm?: number };

export type BumpResult = {
  bumpCm: number;
  /** O chassi (entre as rodas) pode encostar no detrito. */
  chassisContact: boolean;
  /** Degrau maior que o raio da roda: a roda não sobe nem no modelo geométrico. */
  wheelBlocked: boolean;
  /** Faixa da distância sensor–piso durante a travessia (cm). */
  sensorRange: [number, number];
  verdict: "contact" | "variable" | "clear";
};

export function evaluateBump({ bumpCm, wheelDiameterCm, clearanceCm, sensorHeightCm = 0.8 }: BumpInput): BumpResult {
  const h = Math.min(SPECS.bump.maxHeightCm, Math.max(0, bumpCm));
  const chassisContact = h >= clearanceCm;
  const wheelBlocked = h >= wheelDiameterCm / 2;
  // sensor à frente: sobe a lombada (fica mais perto) e, com a roda dianteira em cima, se afasta
  const near = Math.max(0, sensorHeightCm - h);
  const far = sensorHeightCm + h;
  const verdict = chassisContact || wheelBlocked ? "contact" : h > 0 ? "variable" : "clear";
  return { bumpCm: h, chassisContact, wheelBlocked, sensorRange: [near, far], verdict };
}

/* -------------------------------------------------------------------- rampa */

export type RampResult = {
  parallelN: number;
  normalN: number;
  frictionLimitN: number;
  /** μ ≥ tan θ: no modelo estático idealizado, o atrito segura o peso paralelo. */
  holds: boolean;
  /** Ângulo dentro de 25° ± 1°. */
  withinRule: boolean;
};

export function rampForces(angleDeg: number, massKg: number, mu: number): RampResult {
  const a = Math.max(0, angleDeg);
  const m = Math.max(0, massKg);
  const parallelN = m * G * Math.sin(rad(a));
  const normalN = m * G * Math.cos(rad(a));
  const frictionLimitN = Math.max(0, mu) * normalN;
  return {
    parallelN,
    normalN,
    frictionLimitN,
    holds: frictionLimitN >= parallelN,
    withinRule: a <= SPECS.ramp.maxAngleDeg + SPECS.ramp.toleranceDeg,
  };
}

/* ----------------------------------------------------------------- gangorra */

/**
 * Inclinação qualitativa da plataforma: o lado em que está o centro de massa
 * do robô desce. Posições em fração da meia-plataforma (−1…1), pivô em 0.
 * `softness` suaviza a transição perto do pivô (apenas visual).
 */
export function seesawTilt(robotPos: number, comOffset: number, softness = 0.06) {
  const com = robotPos + comOffset;
  const t = Math.max(-1, Math.min(1, com / softness));
  return { com, angleDeg: SPECS.seesaw.angleDeg * t, side: com > 0 ? ("right" as const) : com < 0 ? ("left" as const) : ("level" as const) };
}

/* ----------------------------------------------------------------- passagem */

export type ClearanceResult = {
  marginSideCm: number;
  marginTopCm: number;
  fits: boolean;
  /** Abertura menor que o mínimo do manual (25 × 25 cm): cenário fora da regra. */
  openingBelowRule: boolean;
};

export function passageClearance(robotW: number, robotH: number, openW: number, openH: number): ClearanceResult {
  const marginSideCm = (openW - robotW) / 2;
  const marginTopCm = openH - robotH;
  return {
    marginSideCm,
    marginTopCm,
    fits: marginSideCm > 0 && marginTopCm > 0,
    openingBelowRule: openW < SPECS.passage.minWidthCm || openH < SPECS.passage.minHeightCm,
  };
}
