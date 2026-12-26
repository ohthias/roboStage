/** Medidas derivadas do robô. Funções puras, usadas pelo 2D, pelo 3D e pelas ferramentas. */
import type { RobotSpec } from "./contract";

export interface Point {
  x: number;
  y: number;
}
/** posição no palco ou na arena (mm; ângulo horário, 0° = +y), como no `StageSpec` */
export interface RobotPose extends Point {
  angle: number;
}

export interface RobotWheel extends Point {
  side: "left" | "right";
  /** giro da roda visto de cima, graus (rodas omni) */
  yaw: number;
}

export function robotWheels({ drive }: RobotSpec): RobotWheel[] {
  const hx = drive.trackWidth / 2;
  const hy = drive.wheelBase / 2;
  const pair = (y: number, yaw = 0): RobotWheel[] => [
    { x: -hx, y, side: "left", yaw: yaw },
    { x: hx, y, side: "right", yaw: -yaw },
  ];
  switch (drive.kind) {
    case "static":
      return [];
    case "two-wheel":
      return pair(drive.axleY);
    case "omni":
      return [...pair(drive.axleY + hy, 45), ...pair(drive.axleY - hy, -45)];
    default:
      return [...pair(drive.axleY + hy), ...pair(drive.axleY - hy)];
  }
}

export interface RobotBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  height: number;
}

/** caixa que envolve carroceria, rodas, sensores e garra recolhida à frente */
export function robotBounds(r: RobotSpec): RobotBounds {
  const { chassis: c, drive, gripper } = r;
  const b: RobotBounds = {
    minX: -c.width / 2,
    maxX: c.width / 2,
    minY: -c.length / 2,
    maxY: c.length / 2,
    height: c.clearance + c.height,
  };
  const grow = (x: number, y: number, hx: number, hy: number) => {
    b.minX = Math.min(b.minX, x - hx);
    b.maxX = Math.max(b.maxX, x + hx);
    b.minY = Math.min(b.minY, y - hy);
    b.maxY = Math.max(b.maxY, y + hy);
  };
  const rad = drive.wheelDiameter / 2;
  for (const w of robotWheels(r)) {
    const a = (Math.abs(w.yaw) * Math.PI) / 180;
    const hx = (drive.wheelWidth / 2) * Math.cos(a) + rad * Math.sin(a);
    const hy = (drive.wheelWidth / 2) * Math.sin(a) + rad * Math.cos(a);
    grow(w.x, w.y, hx, hy);
    b.height = Math.max(b.height, drive.wheelDiameter);
  }
  for (const s of r.sensors) {
    grow(s.x, s.y, 5, 5);
    b.height = Math.max(b.height, s.z + 5);
  }
  if (gripper) {
    grow(0, gripper.y + gripper.reach, gripper.opening / 2, 0);
    b.height = Math.max(b.height, gripper.z + 10);
  }
  return b;
}

/** medidas de fora a fora */
export function robotSize(r: RobotSpec) {
  const b = robotBounds(r);
  return { width: b.maxX - b.minX, length: b.maxY - b.minY, height: b.height };
}

/** caixa centrada na origem do robô: é a que as cenas usam para colisão */
export function robotFootprint(r: RobotSpec) {
  const b = robotBounds(r);
  return {
    w: Math.round(2 * Math.max(-b.minX, b.maxX)),
    d: Math.round(2 * Math.max(-b.minY, b.maxY)),
    h: Math.round(b.height),
  };
}

/** velocidade em linha reta com o motor no máximo, sem carga (mm/s) */
export const topSpeed = (r: RobotSpec) =>
  r.drive.kind === "static" ? 0 : (r.motors.maxRpm / 60) * Math.PI * r.drive.wheelDiameter;

/** giro no próprio eixo com as rodas em sentidos opostos (graus/s) */
export const topTurnRate = (r: RobotSpec) =>
  r.drive.kind === "static" ? 0 : ((2 * topSpeed(r)) / r.drive.trackWidth) * (180 / Math.PI);

/** ponto do robô (x à direita, y à frente) no palco ou na arena */
export function toWorld(pose: RobotPose, p: Point): Point {
  const a = (pose.angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  // frente = (−sin, cos); direita = (−cos, −sin)
  return { x: pose.x - p.x * cos - p.y * sin, y: pose.y - p.x * sin + p.y * cos };
}
