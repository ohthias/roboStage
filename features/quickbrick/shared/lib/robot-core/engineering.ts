/**
 * Contas de engenharia do robô: folga até tombar, de onde vem o peso, se o motor
 * da garra aguenta a vítima e quantos parafusos separar. São estimativas com o
 * peso de cada peça no centro dela. Sem React nem DOM.
 */
import { driveTrain, partMasses, placeParts, verifyParts, withParts } from "./assembly";
import { countParts } from "./bench";
import { partDef, type PartDef } from "./catalog";
import type { RobotPart, RobotSpec } from "./contract";
import { robotBalance, robotSupports, type Point } from "./geometry";

const G = 9.81;
const DEG = 180 / Math.PI;
/** folga abaixo disso é pouca para uma freada, mm */
export const SAFE_MARGIN = 15;

/* ------------------------------ equilíbrio ------------------------------ */

export type Side = "front" | "back" | "left" | "right";
export interface Balance {
  com: { x: number; y: number; z: number };
  /** polígono de apoio no chão */
  hull: Point[];
  /** do centro de massa até a borda do apoio; negativo = já tomba */
  margin: Record<Side, number>;
  /** inclinação em que ele vira para cada lado, graus */
  tips: Record<Side, number>;
  worst: Side;
  /** freada mais forte sem empinar, m/s² */
  brake: number;
}

export function convexHull(pts: Point[]): Point[] {
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const sorted = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const h: Point[] = [];
    for (const p of list) {
      while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return sorted.length < 3 ? sorted : [...half(sorted), ...half([...sorted].reverse())];
}

/** distância até a borda do polígono andando na direção `d`; negativa quando o ponto está fora */
function reach(hull: Point[], c: Point, d: Point): number {
  let to = Infinity;
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length];
    // lado percorrido no sentido anti-horário: a normal aponta para fora
    const nx = b.y - a.y;
    const ny = a.x - b.x;
    const toward = nx * d.x + ny * d.y;
    if (toward > 1e-9) to = Math.min(to, (nx * (a.x - c.x) + ny * (a.y - c.y)) / toward);
  });
  return to;
}

const DIR: Record<Side, Point> = { front: { x: 0, y: 1 }, back: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
export const SIDES = Object.keys(DIR) as Side[];

/** `null` quando falta apoio para ficar em pé */
export function balance(r: RobotSpec): Balance | null {
  // sem roda boba, a carroceria no chão não conta como apoio
  const hull = convexHull(robotSupports(r).filter((s) => s.side !== null || r.drive.casterY !== null).map(({ x, y }) => ({ x, y })));
  if (hull.length < 3) return null;
  const com = robotBalance(r, partMasses(r));
  const each = (f: (s: Side) => number) => Object.fromEntries(SIDES.map((s) => [s, f(s)])) as Record<Side, number>;
  const margin = each((s) => reach(hull, com, DIR[s]));
  const tips = each((s) => Math.max(0, Math.atan2(margin[s], Math.max(1, com.z)) * DEG));
  const worst = SIDES.reduce((a, b) => (margin[b] < margin[a] ? b : a));
  return { com, hull, margin, tips, worst, brake: Math.max(0, (G * margin.front) / Math.max(1, com.z)) };
}

export interface Fix {
  part: RobotPart;
  def: PartDef;
  /** quanto levar para a frente (negativo = para trás), mm */
  dy: number;
  parts: RobotPart[];
}

/** a menor mudança de lugar da bateria (ou da peça mais pesada solta) que dá folga na frente e atrás */
export function balanceFix(r: RobotSpec): Fix | null {
  const now = balance(r);
  if (!now || Math.min(now.margin.front, now.margin.back) >= SAFE_MARGIN) return null;
  const dir = now.margin.front < now.margin.back ? -1 : 1;
  const placed = placeParts(r.parts);
  const movable = placed.filter((p) => p.def.battery || p.def.group === "controlador").sort((a, b) => +!!b.def.battery - +!!a.def.battery || b.def.mass - a.def.mass);
  const bad = (parts: RobotPart[]) => verifyParts(parts).filter((i) => /^(hit|float)-/.test(i.id)).length;
  const before = bad(r.parts);
  const reachY = Math.max(...placed.map((p) => Math.abs(p.center.y) + p.box[1] / 2));
  for (const p of movable) {
    const step = p.def.system === "lego" ? 8 : 5;
    for (let d = step; d <= 120; d += step) {
      const dy = dir * d;
      if (Math.abs(p.center.y + dy) + p.box[1] / 2 > reachY) break;
      const parts = r.parts.map((q) => (q.id === p.part.id ? { ...q, y: q.y + dy } : q));
      const next = balance(withParts(r, parts));
      if (!next || Math.min(next.margin.front, next.margin.back) < SAFE_MARGIN) continue;
      if (bad(parts) <= before) return { part: p.part, def: p.def, dy, parts };
    }
  }
  return null;
}

/* ------------------------------ peso ------------------------------ */

export interface Weight {
  ref: string;
  name: string;
  n: number;
  grams: number;
}
export const weights = (r: RobotSpec): Weight[] =>
  countParts(r.parts)
    .map(({ def, n }) => ({ ref: def.id, name: def.name, n, grams: def.mass * n }))
    .sort((a, b) => b.grams - a.grams);

/* ------------------------------ garra ------------------------------ */

export interface Lift {
  motor: string;
  /** força do motor travado, N·cm */
  stall: number;
  /** força pedida com o braço na horizontal, N·cm */
  need: number;
  /** até metade do travado o motor trabalha frio */
  use: number;
  /** maior carga, em gramas, usando metade da força */
  safeGrams: number;
}

/** quanto a garra pede ao motor para levantar `grams`, com o braço na horizontal */
export function lift(r: RobotSpec, grams: number): Lift | null {
  const g = placeParts(r.parts).find((p) => p.def.gripper);
  if (!g || !r.gripper) return null;
  const servos = r.parts.flatMap((p) => partDef(p.ref) ?? []).filter((d) => d.servo);
  // motor sem roda é o do mecanismo
  const spare = driveTrain(placeParts(r.parts)).find((x) => !x.wheel)?.motor.def ?? r.parts.flatMap((p) => partDef(p.ref) ?? []).find((d) => d.motor && !d.motor.traction);
  // o servo que já vem na garra conta junto com os soltos
  const inside = g.def.gripper?.servo ? partDef(g.def.gripper.servo) : null;
  if (inside) servos.push(inside);
  const best = servos.sort((a, b) => b.servo!.torque - a.servo!.torque)[0];
  const lego = g.def.system === "lego";
  const def = lego ? spare : (best ?? partDef("sg90"));
  if (!def) return null;
  const stall = lego ? def.motor!.torque : def.servo!.torque;
  const arm = r.gripper.reach / 10; // cm
  const own = (g.def.mass / 1000) * G * (arm / 2);
  const need = (grams / 1000) * G * arm + own;
  return { motor: def.name, stall, need, use: need / stall, safeGrams: Math.max(0, Math.floor(((stall / 2 - own) / (G * arm)) * 1000)) };
}

/* ------------------------------ parafusos ------------------------------ */

export interface Screw {
  size: string;
  screws: number;
  nuts: number;
  /** em quais peças vai */
  where: string;
}
/** por peça: parafusos, porcas e medida, presos numa chapa de 3 mm */
const FIX: Record<string, [n: number, nuts: number, size: string]> = {
  "arduino-uno": [4, 4, "M3 × 12"],
  "arduino-mega": [4, 4, "M3 × 12"],
  "esp32-devkit": [4, 4, "M3 × 12"],
  l298n: [4, 4, "M3 × 12"],
  "tt-motor": [2, 2, "M3 × 25"],
  "tt-motor-120": [2, 2, "M3 × 25"],
  "tt-motor-encoder": [2, 2, "M3 × 25"],
  "tt-motor-120-encoder": [2, 2, "M3 × 25"],
  "motor-25d": [2, 0, "M3 × 6"],
  "motor-25d-encoder": [2, 0, "M3 × 6"],
  "bateria-18650": [2, 2, "M3 × 10"],
  "pilhas-aa": [2, 2, "M3 × 10"],
  tcrt5000: [1, 1, "M3 × 10"],
  "tcrt-5x": [2, 2, "M3 × 10"],
  "roda-boba": [2, 2, "M3 × 10"],
  mpu6050: [2, 2, "M3 × 10"],
  mg996r: [4, 4, "M4 × 12"],
  "suporte-tt": [2, 2, "M3 × 10"],
  "suporte-n20": [2, 2, "M2 × 10"],
  "suporte-25d": [4, 4, "M3 × 10"],
  "suporte-37d": [4, 4, "M3 × 10"],
  "suporte-hcsr04": [2, 2, "M3 × 10"],
  "cantoneira-20": [2, 2, "M3 × 10"],
  "roda-boba-metal": [2, 2, "M3 × 10"],
  rodizio: [4, 4, "M3 × 10"],
  "borne-distribuicao": [4, 4, "M2,5 × 12"],
  mx1508: [2, 2, "M2 × 10"],
  bts7960: [4, 4, "M3 × 12"],
  "raspberry-pi-4": [4, 4, "M2,5 × 12"],
  "raspberry-pi-5": [4, 4, "M2,5 × 12"],
  "raspberry-pi-zero-2": [4, 4, "M2,5 × 12"],
  "motor-37d": [6, 0, "M3 × 6"],
  pixy2: [4, 4, "M3 × 12"],
  huskylens: [2, 2, "M3 × 12"],
  rele: [4, 4, "M3 × 12"],
  ds3218: [4, 4, "M4 × 12"],
  "tcrt-3x": [2, 2, "M3 × 10"],
  mpu9250: [2, 2, "M3 × 10"],
  lm2596: [2, 2, "M3 × 10"],
  "bateria-18650-3": [2, 2, "M3 × 10"],
  pca9685: [4, 4, "M2 × 10"],
  tca9548a: [2, 2, "M2 × 10"],
  "camera-pi": [4, 4, "M2 × 10"],
  "lcd-1602": [4, 4, "M3 × 12"],
  "garra-concha": [4, 4, "M3 × 12"],
  "garra-paralela": [4, 4, "M3 × 12"],
  "cacamba-servo": [4, 4, "M3 × 12"],
  "coletor-rolo": [4, 4, "M3 × 12"],
  fs90r: [2, 2, "M2 × 10"],
  sg90: [2, 2, "M2 × 10"],
  mg90s: [2, 2, "M2 × 10"],
};

/** parafusos estimados do robô de chapas; no LEGO, pinos e eixos já são peças */
export function screws(r: RobotSpec): Screw[] {
  const out = new Map<string, { screws: number; nuts: number; where: Set<string> }>();
  const add = (size: string, n: number, nuts: number, where: string) => {
    const s = out.get(size) ?? { screws: 0, nuts: 0, where: new Set<string>() };
    s.screws += n;
    s.nuts += nuts;
    s.where.add(where);
    out.set(size, s);
  };
  for (const { def, n } of countParts(r.parts)) {
    const f = FIX[def.id];
    if (f) add(f[2], f[0] * n, f[1] * n, def.name);
    else if (def.look === "standoff" && def.group === "estrutura") add("M3 × 6", 2 * n, 0, "Espaçadores");
  }
  return [...out].map(([size, s]) => ({ size, screws: s.screws, nuts: s.nuts, where: [...s.where].join(", ") })).sort((a, b) => b.screws - a.screws);
}
