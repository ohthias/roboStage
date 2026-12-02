/**
 * Motor de simulação cinemática. O estado é só o ângulo acumulado da motora;
 * o ângulo de cada engrenagem é `rotação inicial + fator × θ_motora`, com o
 * fator vindo do grafo (`solveKinematics`). A integração usa delta time, então
 * a velocidade não depende da taxa de quadros.
 *
 * Simulação cinemática ideal: não considera atrito, folga dinâmica,
 * deformação, inércia nem resistência dos dentes.
 */
import type { Kinematics } from "./graph";
import type { GearProject } from "../types";

export interface SimState {
  /** Ângulo acumulado da motora, rad. */
  theta: number;
  playing: boolean;
  /** Multiplicador de reprodução (câmera lenta / acelerada). */
  playbackRate: number;
  /** +1 = sentido definido pela RPM; −1 = invertido. */
  direction: 1 | -1;
}

export const initialSim = (): SimState => ({ theta: 0, playing: false, playbackRate: 1, direction: 1 });

/** Velocidade angular da motora em rad/s (com sinal). */
export const driverOmega = (rpm: number, direction: 1 | -1) => ((rpm * 2 * Math.PI) / 60) * direction;

/** Avança o estado por `dt` segundos (limitado para evitar saltos ao voltar à aba). */
export function stepSim(s: SimState, rpm: number, dt: number): SimState {
  if (!s.playing) return s;
  const clamped = Math.min(Math.max(dt, 0), 0.1);
  return { ...s, theta: s.theta + driverOmega(rpm, s.direction) * s.playbackRate * clamped };
}

/** Passo manual: um dente da motora (no sentido atual). */
export const toothStep = (driverTeeth: number, direction: 1 | -1) => ((2 * Math.PI) / driverTeeth) * direction;

/** Ângulo (rad) de uma engrenagem no instante θ da motora. */
export function gearAngle(rotationDeg: number, factor: number, theta: number) {
  return (rotationDeg * Math.PI) / 180 + factor * theta;
}

export type Turn = "anti-horário" | "horário" | "parada";

export interface GearMotion {
  rpm: number;
  omega: number;
  turn: Turn;
}

export function motionOf(factor: number | undefined, rpm: number, direction: 1 | -1): GearMotion {
  const f = factor ?? 0;
  const w = driverOmega(rpm, direction) * f;
  const r = rpm * direction * f;
  return { rpm: Math.abs(r), omega: Math.abs(w), turn: Math.abs(f) < 1e-12 || rpm === 0 ? "parada" : r > 0 ? "anti-horário" : "horário" };
}

export interface TrainMetrics {
  inputRpm: number;
  outputRpm: number | null;
  inputOmega: number;
  outputOmega: number | null;
  /** ω_entrada / ω_saída (> 1 = redução). */
  totalRatio: number | null;
  /** Multiplicação teórica de torque, sem perdas (= relação total). */
  torqueFactor: number | null;
  inputTurn: Turn;
  outputTurn: Turn | null;
  /** Relação de cada par do caminho (z_movida / z_motora). */
  stages: Array<{ connectionId: string; from: string; to: string; ratio: number; type: "mesh" | "shaft" }>;
}

export function trainMetrics(project: GearProject, kin: Kinematics, direction: 1 | -1): TrainMetrics | null {
  const driver = project.gears.find((g) => g.id === project.driverId);
  if (!driver) return null;
  const rpm = driver.inputRpm;
  const input = motionOf(1, rpm, direction);
  const outId = project.outputId && kin.reached.has(project.outputId) ? project.outputId : null;
  const f = outId ? kin.factor.get(outId) ?? 0 : null;
  const output = f != null ? motionOf(f, rpm, direction) : null;
  const stages: TrainMetrics["stages"] = [];
  let cur = driver.id;
  for (const c of kin.pathToOutput) {
    const next = c.a === cur ? c.b : c.a;
    const g1 = project.gears.find((g) => g.id === cur)!;
    const g2 = project.gears.find((g) => g.id === next)!;
    stages.push({ connectionId: c.id, from: cur, to: next, ratio: c.type === "shaft" ? 1 : g2.teeth / g1.teeth, type: c.type });
    cur = next;
  }
  const total = f ? 1 / Math.abs(f) : null;
  return {
    inputRpm: input.rpm,
    outputRpm: output?.rpm ?? null,
    inputOmega: input.omega,
    outputOmega: output?.omega ?? null,
    totalRatio: total,
    torqueFactor: total,
    inputTurn: input.turn,
    outputTurn: output?.turn ?? null,
    stages,
  };
}
