/** Sólidos das peças feitas pela pessoa, para a tela e para a impressora 3D. */
import * as THREE from "three";
import { insetOf, plateBox, readPlate, type PlateDesign } from "@/features/quickbrick/shared/lib/robot-core/plate";
import { customRef, readCustom, type CustomPart } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { customDef } from "@/features/quickbrick/shared/lib/robot-core/custom";
import type { RobotGripper } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { bucketLine, circle, disc, fingerLine, gearShape, gripLayout, holeOf, opening, polygon, prism, rackShape, rect, ribbon, rounded, shaftHole, slot, type GripSize } from "./shapes";

const { PI } = Math;
/** uma coisa que sai da impressora: um ou mais prismas que se sobrepõem */
export interface Printable {
  name: string;
  solids: THREE.BufferGeometry[];
  /** quantas iguais; sem valor, uma */
  n?: number;
  /** peça plana: também dá para cortar a laser */
  flat?: { shape: THREE.Shape; t: number };
}

/** malha de furos dentro de um retângulo: 1 = nenhum, 2 = M3 a cada 20 mm, 3 = LEGO a cada 8 mm */
function grid(s: THREE.Shape, kind: number, w: number, l: number, x = 0, y = 0, edge = 5, round = 0) {
  if (kind < 2) return s;
  // chapa grande com furos LEGO usa um furo a cada dois módulos: são furos demais para cortar
  const [step, d] = kind === 2 ? [Math.min(20, Math.max(10, Math.min(w, l) - 2 * edge)), 3.4] : [w * l > 45000 ? 16 : 8, 4.9];
  const margin = kind === 2 ? edge : 4;
  const [nx, ny] = [Math.floor((w - 2 * margin) / step + 1e-6), Math.floor((l - 2 * margin) / step + 1e-6)];
  if (nx < 0 || ny < 0) return s;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const [px, py] = [(i - nx / 2) * step, (j - ny / 2) * step];
    // no canto arredondado, o furo que cortaria a borda fica de fora
    const [cx, cy] = [Math.abs(px) - (w / 2 - round), Math.abs(py) - (l / 2 - round)];
    if (cx > 0 && cy > 0 && Math.hypot(cx, cy) + d / 2 + 1 > round) continue;
    s.holes.push(circle(x + px, y + py, d));
  }
  return s;
}

/** `n` furos em volta do centro, a 56% do raio */
const around = (s: THREE.Shape, n: number, R: number, d: number) => {
  for (let i = 0; i < n; i++) s.holes.push(circle(Math.cos((i / n) * PI * 2) * R * 0.56, Math.sin((i / n) * PI * 2) * R * 0.56, d));
  return s;
};
function beamShape(n: number) {
  const s = rect(7.6, n * 8 - 0.4, 0, 0, 3.79);
  for (let i = 0; i < n; i++) s.holes.push(circle(0, (i - (n - 1) / 2) * 8, 4.9));
  return s;
}
function wheelShape(d: number, axle: number) {
  const s = disc(d);
  s.holes.push(shaftHole(axle));
  return d > 40 ? around(s, 5, d / 2, d * 0.22) : s;
}
function cogShape(teeth: number, axle: number) {
  const s = gearShape(teeth, shaftHole(axle));
  const R = teeth / 2 + 1;
  return teeth >= 28 ? around(s, 6, R, R * 0.34) : s;
}

/** base com recorte para as rodas: chapa inteira na frente e atrás, estreita ao lado do eixo */
function basePlate(v: CustomPart["values"]): THREE.Shape {
  const [a, b] = [v.w / 2, v.l / 2];
  const r = Math.min(v.r, a - 1, b - 1);
  const half = Math.min(v.n / 2, b - r - 4);
  const cut = half > 4 ? Math.min(v.p, a - 12) : 0;
  // fora da malha por um fio de cabelo: quina alinhada com furo confunde a triangulação
  const y = Math.max(-b + r + 2 + half, Math.min(b - r - 2 - half, v.y)) + 0.0137;
  const s = new THREE.Shape();
  s.moveTo(-a + r, -b).lineTo(a - r, -b);
  if (r > 0) s.absarc(a - r, -b + r, r, -PI / 2, 0, false);
  if (cut > 0) s.lineTo(a, y - half).lineTo(a - cut, y - half).lineTo(a - cut, y + half).lineTo(a, y + half);
  s.lineTo(a, b - r);
  if (r > 0) s.absarc(a - r, b - r, r, 0, PI / 2, false);
  s.lineTo(-a + r, b);
  if (r > 0) s.absarc(-a + r, b - r, r, PI / 2, PI, false);
  if (cut > 0) s.lineTo(-a, y + half).lineTo(-a + cut, y + half).lineTo(-a + cut, y - half).lineTo(-a, y - half);
  s.lineTo(-a, -b + r);
  if (r > 0) s.absarc(-a + r, -b + r, r, PI, (3 * PI) / 2, false);
  // rasgos para os cabos passarem de um andar ao outro
  const wide = Math.min(26, v.w * 0.3);
  const slots = v.s === 1 ? [] : v.s === 2 ? [-b + 16.0137] : [-b + 16.0137, b - 16.0137];
  for (const at of slots) s.holes.push(slot(wide, 8, 0, at));
  grid(s, v.f, v.w, v.l, 0, 0, 7, r);
  // furos que cairiam no recorte das rodas ou num rasgo ficam de fora
  s.holes = s.holes.filter((h) => {
    const o = holeOf(h);
    if (!o) return true;
    const m = o.d / 2 + 1.2;
    if (cut > 0 && Math.abs(o.x) > a - cut - m && Math.abs(o.y - y) < half + m) return false;
    return slots.every((at) => Math.abs(o.x) > wide / 2 + m || Math.abs(o.y - at) > 4 + m);
  });
  return s;
}
function freePlate(d: PlateDesign): THREE.Shape {
  const s = rounded(d.points);
  const { x, y, w, l } = plateBox(d.points);
  const holes = d.holes.map((h) => ({ ...h }));
  const [step, dia, edge] = d.grid === 2 ? [w * l > 45000 ? 16 : 8, 4.9, 4] : [d.grid === 3 ? 16 : 20, 3.2, 6];
  if (d.grid) {
    const [nx, ny] = [Math.floor((w - 2 * edge) / step), Math.floor((l - 2 * edge) / step)];
    const pts = s.getPoints(10);
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++) {
        const [px, py] = [x + (i - nx / 2) * step, y + (j - ny / 2) * step];
        // a malha respeita a borda, os furos desenhados e as aberturas
        if (insetOf(pts, px, py) < dia / 2 + 2) continue;
        if (d.holes.some((h) => Math.hypot(h.x - px, h.y - py) < (h.d + dia) / 2 + 1.2)) continue;
        if (d.slots.some((q) => Math.abs(px - q.x) < q.w / 2 + dia / 2 + 1.5 && Math.abs(py - q.y) < q.l / 2 + dia / 2 + 1.5)) continue;
        holes.push({ x: px, y: py, d: dia });
      }
  }
  // um fio de cabelo fora do lugar: pontos alinhados (entre si também) confundem a triangulação
  s.holes = [...d.slots.map((q, i) => opening(q.x + 0.0137 + i * 0.0071, q.y + 0.0091 + i * 0.0053, q.w, q.l, q.cable ? Math.min(q.w, q.l) / 2 : 4)), ...holes.map((h) => circle(h.x, h.y, h.d))];
  return s;
}
/** chapas próprias, em (x, y) com o centro na origem; `null` para o que não é chapa */
export function customPlate(ref: string): THREE.Shape | null {
  const own = readPlate(ref);
  if (own) return freePlate(own);
  const c = readCustom(ref);
  if (!c) return null;
  const v = c.values;
  if (c.kind.id === "chapa") return grid(rect(v.w, v.l, 0, 0, v.r), v.f, v.w, v.l, 0, 0, 5, Math.min(v.r, v.w / 2, v.l / 2));
  if (c.kind.id === "disco") return grid(disc(v.d), v.f, v.d, v.d, 0, 0, 5, v.d / 2);
  return c.kind.id === "base" ? basePlate(v) : null;
}

/** aba com furos presa a uma parede com um furo grande: suporte de motor */
function motorWall(w: number, h: number, foot: number, t: number, bore: number, screws: readonly (readonly [number, number, number])[]) {
  const wall = rect(w, h, 0, h / 2, 2);
  wall.holes.push(circle(0, h / 2, bore));
  for (const [x, y, d] of screws) wall.holes.push(circle(x, h / 2 + y, d));
  const base = rect(foot, w);
  for (const s of [-1, 1]) base.holes.push(circle(t / 2, s * (w / 2 - 5), 3.4));
  return [prism(base, t), prism(wall, t, "x", [-foot / 2, 0, 0])];
}

/** peça simples, com o canto de baixo em z = 0 e centrada em x e y */
function plain({ kind, values: v }: CustomPart): THREE.BufferGeometry[] {
  switch (kind.id) {
    case "chapa":
    case "disco":
    case "base":
      return [prism(customPlate(customRef(kind.id, v))!, v.t, "z", [0, 0, 0], kind.id === "disco" ? 32 : 14)];
    case "metal": {
      // face do motorredutor: 25 mm (dois M3 a 17 mm) ou 37 mm (seis M3 num círculo de 31 mm)
      const big = v.m === 2;
      const size = big ? 44 : 32;
      const ring = big ? [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * PI) / 3) * 15.5, Math.sin((i * PI) / 3) * 15.5, 3.2] as const) : ([[-8.5, 0, 3.2], [8.5, 0, 3.2]] as const);
      return motorWall(size, size, v.a, v.t, big ? 13 : 8, ring);
    }
    case "servo": {
      // moldura em pé: o corpo passa e as abas parafusam
      const [body, ears, d, h] = [[12.6, 28, 2.2, 23.4], [20.6, 49.5, 4.4, 41.2]][v.m - 1];
      const L = ears + 14;
      const wall = rect(L, body + 12, 0, (body + 12) / 2, 2);
      const m = (body + 12) / 2;
      wall.holes.push(polygon([[-h / 2, m - body / 2], [-h / 2, m + body / 2], [h / 2, m + body / 2], [h / 2, m - body / 2]]) as unknown as THREE.Path);
      for (const s of [-1, 1]) for (const k of v.m === 2 ? [-1, 1] : [0]) wall.holes.push(circle((s * ears) / 2, m + k * 5, d));
      const foot = rect(L, v.a);
      for (const s of [-1, 1]) foot.holes.push(circle(s * (L / 2 - 6), v.t / 2, 3.4));
      return [prism(foot, v.t), prism(wall, v.t, "y", [0, -v.a / 2, 0])];
    }
    case "canto":
      return [prism(grid(rect(v.w, v.a), v.f, v.w, v.a - v.t, 0, v.t / 2), v.t), prism(grid(rect(v.w, v.b, 0, v.b / 2), v.f, v.w, v.b - v.t, 0, (v.b + v.t) / 2), v.t, "y", [0, -v.a / 2, 0])];
    case "sonar": {
      const wall = rect(50, v.b, 0, v.b / 2, 2);
      for (const s of [-1, 1]) wall.holes.push(circle(s * 13, v.b - 10.6, 16.6));
      const foot = rect(50, v.a);
      for (const s of [-1, 1]) foot.holes.push(circle(s * 17, v.t / 2, 3.4));
      return [prism(foot, v.t), prism(wall, v.t, "y", [0, -v.a / 2, 0])];
    }
    case "motor": {
      const wall = rect(v.w, 26, 0, 13, 2);
      for (const s of [-1, 1]) wall.holes.push(circle(v.w / 2 - 6, 11 + s * 8.75, 3.2));
      const foot = rect(v.a, v.w);
      for (const s of [-1, 1]) foot.holes.push(circle(v.t / 2, s * (v.w / 2 - 5), 3.4));
      return [prism(foot, v.t, "z", [0, 0, 26 - v.t]), prism(wall, v.t, "x", [-v.a / 2, 0, 0])];
    }
    case "viga":
      return [prism(beamShape(v.n), v.t)];
    case "roda":
      return [prism(wheelShape(v.d, v.e), v.w, "x", [-v.w / 2, 0, v.d / 2], 32)];
    case "engrenagem":
      return [prism(cogShape(v.z, v.e), v.w, "x", [-v.w / 2, 0, v.z / 2 + 1])];
    case "espacador": {
      const s = disc(v.d);
      s.holes.push(circle(0, 0, Math.min(v.i, v.d - 1.6)));
      return [prism(s, v.h, "z", [0, 0, 0], 24)];
    }
    default: {
      // paredes com um pouco de sobreposição no fundo e nos cantos
      const [a, b] = [v.w / 2, v.l / 2];
      const ring = rect(v.w, v.l, 0, 0, 3);
      ring.holes.push(polygon([[a - v.t, b - v.t], [a - v.t, -b + v.t], [-a + v.t, -b + v.t], [-a + v.t, b - v.t]].reverse() as [number, number][]) as unknown as THREE.Path);
      return [prism(rect(v.w, v.l, 0, 0, 3), v.t), prism(ring, v.h)];
    }
  }
}

/* ------------------------------ garras ------------------------------ */

const WALL = 4;
const GEAR = 6;
/** dedo que gira: tubo no eixo, engrenagem em cima e a lâmina */
export function swingFinger(g: GripSize & { height: number }, side: 1 | -1): THREE.BufferGeometry[] {
  const { teeth, out, long } = gripLayout(g);
  const ring = disc(11);
  ring.holes.push(circle(0, 0, 3.4));
  const gear = gearShape(teeth, circle(0, 0, 3.4));
  // furos do braço do servo, dos dois lados do eixo
  for (const k of [-1, 1]) for (const r of [4.6]) gear.holes.push(circle(0, k * r, 1.5));
  const line = fingerLine(g, out, long).map(([x, y]) => [side * x, y] as const);
  // a lâmina começa fora do furo do eixo
  const start = [line[0][0] + side * 3.5, line[0][1]] as const;
  return [prism(ring, g.height + GEAR), prism(ribbon([start, ...line.slice(1)], WALL), g.height), prism(gear, GEAR, "z", [0, 0, g.height])];
}
/** dedo que desliza: cremalheira em cima e a lâmina */
export function slideFinger(g: GripSize & { height: number }, side: 1 | -1): THREE.BufferGeometry[] {
  const { long } = gripLayout(g);
  const line = fingerLine({ ...g, opening: g.opening }, 0, long).map(([x, y]) => [side * x, y] as const);
  const len = g.opening * 0.62;
  const rack = prism(rackShape(len, 7, side), GEAR, "z", [-side * (len / 2 - 6), -side * 9.4, g.height]);
  return [prism(ribbon([[0, -12], [0, 4], ...line.slice(2)], WALL), g.height + GEAR * 0.6), rack];
}
export const gripBase = (g: GripSize, parallel: boolean) => [prism(gripBaseShape(g, parallel), 3)];
export function gripBaseShape(g: GripSize, parallel: boolean): THREE.Shape {
  const { spacing, wrist } = gripLayout(g);
  const w = parallel ? g.opening + 10 : Math.max(spacing + 16, 40);
  const s = rect(w, wrist + 14, 0, 0, 4);
  const y = (wrist + 14) / 2 - 8;
  if (parallel) s.holes.push(circle(0, y - 3, 3.4));
  else for (const k of [-1, 1]) s.holes.push(circle((k * spacing) / 2, y, 3.4));
  for (const k of [-1, 1]) s.holes.push(circle(k * (w / 2 - 5), -(wrist + 14) / 2 + 5, 3.4));
  return s;
}
export function bucket(w: number, length: number, height: number, t: number, slots: number): THREE.BufferGeometry[] {
  const line = bucketLine(length, height);
  const cheek = () => {
    const s = polygon([...line, [length, 5], [length * 0.72, height * 0.72], [0, height]].slice(0, -1) as [number, number][]);
    s.holes.push(circle(8, height - 8, 3.4));
    return s;
  };
  const shell = prism(ribbon(line, t), w, "x", [-w / 2, 0, 0]);
  const walls = [-w / 2, w / 2 - t].map((x) => prism(cheek(), t, "x", [x, 0, 0]));
  const fins = Array.from({ length: Math.max(0, slots - 1) }, (_, i) => prism(polygon([[1, 0], [length * 0.55, 0], [1, height * 0.6]]), t, "x", [-w / 2 + ((i + 1) * w) / slots - t / 2, 0, 0]));
  return [shell, ...walls, ...fins];
}

/** vigas, engrenagens e rodas próprias são planas: servem para o laser se a chapa for fina */
export function customProfile(ref: string): { shape: THREE.Shape; t: number } | null {
  const c = readCustom(ref);
  if (!c) return null;
  const { kind, values: v } = c;
  if (kind.id === "viga") return { shape: beamShape(v.n), t: v.t };
  if (kind.id === "engrenagem") return { shape: cogShape(v.z, v.e), t: v.w };
  if (kind.id === "roda") return { shape: wheelShape(v.d, v.e), t: v.w };
  return null;
}

/** os sólidos juntos, no lugar da peça (garras são desenhadas por `grippers.ts`) */
export function customSolids(ref: string): THREE.BufferGeometry[] {
  const c = readCustom(ref);
  if (!c || c.kind.id === "garra" || c.kind.id === "pa") return [];
  return plain(c);
}

/** braços da fixação até o pulso, em (x, y) com a fixação na origem */
export const clawArm = (wrist: number) => {
  const l = Math.max(16, wrist + 6);
  const s = rect(10, l, 0, wrist / 2 - 2, 3);
  for (const k of [-1, 1]) s.holes.push(circle(0, wrist / 2 - 2 + k * (l / 2 - 4), 3.2));
  return s;
};
/** braço da caçamba, de lado: x para a frente, y para cima */
export const bucketArm = (g: Pick<RobotGripper, "z" | "reach" | "height">) => {
  const back = Math.max(8, g.reach * 0.12);
  const up = g.z - 4;
  const s = polygon([[-5, -5], [5, -5], [back + 1, -up + g.height - 14], [back + 1, -up + g.height - 4], [-5, 6]]);
  s.holes.push(circle(0, 0, 4));
  return s;
};
/** laterais, bandeja e rolo do coletor */
export function rollerParts(wide: number, len: number, height: number) {
  const D = Math.min(38, height * 0.86);
  const cheek = polygon([[0, 0], [len, 0], [len, 5], [len * 0.92, height], [0, height + 6]]);
  cheek.holes.push(circle(len * 0.72, height * 0.72, 5));
  return {
    D,
    axle: [len * 0.72, height * 0.72] as const,
    cheek,
    tray: [prism(rect(wide, len * 0.8, 0, len * 0.4), 2), prism(rect(wide, height * 0.7, 0, height * 0.35), 2.5, "y")],
    core: prism(disc(D * 0.42), wide - 4, "x", [-(wide - 4) / 2, 0, 0], 20),
    fin: () => prism(rect(2, D * 0.34, 0, D * 0.34), wide - 8, "x", [-(wide - 8) / 2, 0, 0]),
  };
}
/** altura do dedo no robô: o que passa disso bateria no chão ou na base */
export const fingerTall = (h: number) => Math.max(12, Math.min(h, 60));

/** as partes de uma garra que se fazem em casa, deitadas na mesa */
export function gripPrintables(g: RobotGripper, wall = 2.4): Printable[] {
  const arm = (shape: THREE.Shape): Printable => ({ name: "Braço", n: 2, solids: [prism(shape, 3)], flat: { shape, t: 3 } });
  if (g.kind === "scoop") {
    if (g.style === "roller") {
      const p = rollerParts(g.opening, g.reach, g.height);
      const roll = [p.core, ...[0, 1, 2, 3, 4, 5].map((i) => p.fin().rotateX((i / 6) * PI * 2))];
      return [{ name: "Lateral", n: 2, solids: [prism(p.cheek, 3)], flat: { shape: p.cheek, t: 3 } }, { name: "Bandeja", solids: p.tray }, { name: "Rolo", solids: roll.map((s) => s.rotateY(PI / 2)) }];
    }
    const back = Math.max(8, g.reach * 0.12);
    return [{ name: "Caçamba", solids: bucket(g.opening, g.reach - back, g.height, wall, g.capacity) }, arm(bucketArm(g))];
  }
  const size = { ...g, height: fingerTall(g.height) };
  const slide = g.style === "parallel";
  const make = slide ? slideFinger : swingFinger;
  // de cabeça para baixo: a engrenagem fica na mesa e o dedo cresce para cima
  const flip = (list: THREE.BufferGeometry[]) => list.map((s) => s.rotateX(PI));
  const pinion = gearShape(12, circle(0, 0, 3.4));
  for (const k of [-1, 1]) pinion.holes.push(circle(0, k * 3.6, 1.3));
  return [
    { name: "Dedo esquerdo", solids: flip(make(size, -1)) },
    { name: "Dedo direito", solids: flip(make(size, 1)) },
    { name: "Base", solids: gripBase(g, slide), flat: { shape: gripBaseShape(g, slide), t: 3 } },
    arm(clawArm(gripLayout(g).wrist)),
    ...(slide ? [{ name: "Engrenagem do servo", solids: [prism(pinion, GEAR)] }] : []),
  ];
}

/** o que imprimir, já deitado na mesa */
export function printables(ref: string): Printable[] {
  const c = readCustom(ref);
  const def = customDef(ref);
  if (!c || !def) return [];
  const { values: v } = c;
  if (c.kind.id === "pa") return [{ name: "Caçamba", solids: bucket(v.a, v.r, v.h, v.t, v.c) }];
  if (c.kind.id === "garra") return gripPrintables({ ...def.gripper!, y: 0, z: 0, height: v.h }).filter((p) => p.name !== "Braço");
  const solids = plain(c);
  // rodas e engrenagens deitam no lado
  if (c.kind.id === "roda" || c.kind.id === "engrenagem") solids.forEach((s) => s.rotateY(PI / 2));
  if (c.kind.id === "motor") solids.forEach((s) => s.rotateX(PI));
  return [{ name: def.name, solids }];
}
