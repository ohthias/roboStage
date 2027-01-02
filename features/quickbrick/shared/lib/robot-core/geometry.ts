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

/** onde o robô se apoia no chão; `side` = roda com motor daquele lado */
export interface Support extends Point {
  side: 0 | 1 | null;
}

export function robotSupports(r: RobotSpec): Support[] {
  const wheels: Support[] = robotWheels(r).map((w) => ({ x: w.x, y: w.y, side: w.side === "left" ? 0 : 1 }));
  if (r.drive.kind === "tracks") wheels.push(...([0, 1] as const).map((side) => ({ x: (side ? 1 : -1) * (r.drive.trackWidth / 2), y: r.drive.axleY, side })));
  if (r.drive.kind !== "two-wheel") return wheels;
  // sem roda boba, a carroceria encosta na frente ou atrás
  const extra = r.drive.casterY === null ? [-r.chassis.length / 2, r.chassis.length / 2] : [r.drive.casterY];
  return [...wheels, ...extra.map((y): Support => ({ x: 0, y, side: null }))];
}

/** centro de massa (mm): estimado pelas rodas no robô por medidas, somado das peças no montado */
export function robotBalance(r: RobotSpec, parts: { x: number; y: number; z: number; mass: number }[] = []) {
  const total = parts.reduce((n, p) => n + p.mass, 0);
  if (total > 0) {
    const mean = (k: "x" | "y" | "z") => parts.reduce((n, p) => n + p[k] * p.mass, 0) / total;
    return { x: mean("x"), y: mean("y"), z: mean("z") };
  }
  const { drive: d, chassis: c } = r;
  const y = d.kind === "two-wheel" && d.casterY !== null ? d.axleY + 0.4 * (d.casterY - d.axleY) : d.axleY;
  return { x: 0, y, z: c.clearance + c.height * 0.3 };
}

/** quanto do peso do robô os motores aguentam puxar para cima: 1 = sobe uma parede, 0 = não sai do lugar */
export const climbForce = (r: RobotSpec) => {
  const force = (2 * r.motors.torque * 10) / (r.drive.wheelDiameter / 2); // N
  return force / Math.max(0.01, (r.mass / 1000) * 9.81);
};

/** parte da velocidade máxima que sobra na rampa mais íngreme do manual (25°); 0 = não sobe */
export function rampSpeed(r: RobotSpec) {
  if (r.drive.kind === "static") return 0;
  const slope = Math.sin((25 * Math.PI) / 180);
  const hold = r.drive.grip * Math.cos((25 * Math.PI) / 180) * (r.drive.kind === "two-wheel" ? 0.75 : 1);
  return hold <= slope ? 0 : Math.max(0, 1 - slope / Math.max(0.05, climbForce(r)));
}
