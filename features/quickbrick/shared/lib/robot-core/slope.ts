/**
 * O robô sobe a rampa? Três forças ao longo do plano, em newtons: quanto a rampa
 * puxa para baixo, quanto os motores empurram e quanto os pneus agarram. É a
 * mesma conta da física do simulador e de `rampSpeed`.
 */
import { partMasses } from "./assembly";
import type { RobotSpec } from "./contract";
import { climbForce, robotBalance, robotSupports, topSpeed } from "./geometry";

const G = 9.81;
/** rampa mais íngreme do manual (p. 31) */
export const MAX_SLOPE = 25;

export type SlopeVerdict = "sobe" | "patina" | "sem-forca" | "empina" | "parado";

export interface Slope {
  pull: number;
  push: number;
  grip: number;
  verdict: SlopeVerdict;
  /** subindo com o motor no máximo, mm/s (0 se não sobe) */
  speed: number;
}

/** parte do peso sobre as rodas com motor */
const onDrive = (r: RobotSpec) => (r.drive.kind === "two-wheel" ? 0.75 : 1);

export function slopeAt(r: RobotSpec, deg: number, grip = r.drive.grip): Slope {
  const a = (deg * Math.PI) / 180;
  const weight = (r.mass / 1000) * G;
  const pull = weight * Math.sin(a);
  const push = r.drive.kind === "static" ? 0 : climbForce(r) * Math.max(0.01, r.mass / 1000) * G;
  const hold = r.drive.kind === "static" ? 0 : grip * weight * Math.cos(a) * onDrive(r);
  const c = robotBalance(r, partMasses(r));
  const rear = Math.min(...robotSupports(r).map((s) => s.y));
  // o centro de massa passou da roda de trás: o robô vira
  const tips = Number.isFinite(rear) && c.y - c.z * Math.tan(a) < rear;
  const verdict: SlopeVerdict = !push ? "parado" : tips ? "empina" : hold <= pull ? "patina" : push <= pull ? "sem-forca" : "sobe";
  return { pull, push, grip: hold, verdict, speed: verdict === "sobe" ? topSpeed(r) * (1 - pull / push) : 0 };
}

/** maior inclinação que ele ainda sobe, em graus (até 45) */
export function steepest(r: RobotSpec, grip = r.drive.grip): number {
  let best = 0;
  for (let deg = 0; deg <= 45; deg += 0.5) {
    if (slopeAt(r, deg, grip).verdict !== "sobe") break;
    best = deg;
  }
  return best;
}
