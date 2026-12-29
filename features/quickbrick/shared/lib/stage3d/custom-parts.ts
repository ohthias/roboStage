/** Sólidos das peças feitas pela pessoa, para a tela e para a impressora 3D. */
import * as THREE from "three";
import { readCustom, type CustomPart } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { customDef } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { bucketLine, circle, disc, fingerLine, gearShape, gripLayout, polygon, prism, rackShape, rect, ribbon, shaftHole, type GripSize } from "./shapes";

/** uma coisa que sai da impressora: um ou mais prismas que se sobrepõem */
export interface Printable {
  name: string;
  solids: THREE.BufferGeometry[];
}

/** malha de furos dentro de um retângulo: 1 = nenhum, 2 = M3 a cada 20 mm, 3 = LEGO a cada 8 mm */
function grid(s: THREE.Shape, kind: number, w: number, l: number, x = 0, y = 0, edge = 5, round = 0) {
  if (kind < 2) return s;
  const [step, d] = kind === 2 ? [Math.min(20, Math.max(10, Math.min(w, l) - 2 * edge)), 3.4] : [8, 4.9];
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

/** peça simples, com o canto de baixo em z = 0 e centrada em x e y */
function plain({ kind, values: v }: CustomPart): THREE.BufferGeometry[] {
  switch (kind.id) {
    case "chapa":
      return [prism(grid(rect(v.w, v.l, 0, 0, v.r), v.f, v.w, v.l, 0, 0, 5, Math.min(v.r, v.w / 2, v.l / 2)), v.t)];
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
    case "viga": {
      const L = v.n * 8 - 0.4;
      const s = rect(7.6, L, 0, 0, 3.79);
      for (let i = 0; i < v.n; i++) s.holes.push(circle(0, (i - (v.n - 1) / 2) * 8, 4.9));
      return [prism(s, v.t)];
    }
    case "roda": {
      const R = v.d / 2;
      const s = disc(v.d);
      s.holes.push(shaftHole(v.e));
      if (R > 20) for (let i = 0; i < 5; i++) s.holes.push(circle(Math.cos((i / 5) * Math.PI * 2) * R * 0.56, Math.sin((i / 5) * Math.PI * 2) * R * 0.56, R * 0.44));
      return [prism(s, v.w, "x", [-v.w / 2, 0, R], 32)];
    }
    case "engrenagem": {
      const R = v.z / 2 + 1;
      const s = gearShape(v.z, shaftHole(v.e));
      if (v.z >= 28) for (let i = 0; i < 6; i++) s.holes.push(circle(Math.cos((i / 6) * Math.PI * 2) * R * 0.56, Math.sin((i / 6) * Math.PI * 2) * R * 0.56, R * 0.34));
      return [prism(s, v.w, "x", [-v.w / 2, 0, R])];
    }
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
export function gripBase(g: GripSize, parallel: boolean): THREE.BufferGeometry[] {
  const { spacing, wrist } = gripLayout(g);
  const w = parallel ? g.opening + 10 : Math.max(spacing + 16, 40);
  const s = rect(w, wrist + 14, 0, 0, 4);
  const y = (wrist + 14) / 2 - 8;
  if (parallel) s.holes.push(circle(0, y - 3, 3.4));
  else for (const k of [-1, 1]) s.holes.push(circle((k * spacing) / 2, y, 3.4));
  for (const k of [-1, 1]) s.holes.push(circle(k * (w / 2 - 5), -(wrist + 14) / 2 + 5, 3.4));
  return [prism(s, 3)];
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

/** os sólidos juntos, no lugar da peça (garras são desenhadas por `grippers.ts`) */
export function customSolids(ref: string): THREE.BufferGeometry[] {
  const c = readCustom(ref);
  if (!c || c.kind.id === "garra" || c.kind.id === "pa") return [];
  return plain(c);
}

/** o que imprimir, já deitado na mesa */
export function printables(ref: string): Printable[] {
  const c = readCustom(ref);
  const def = customDef(ref);
  if (!c || !def) return [];
  const { values: v } = c;
  if (c.kind.id === "pa") return [{ name: "Caçamba", solids: bucket(v.a, v.r, v.h, v.t, v.c) }];
  if (c.kind.id === "garra") {
    const g = { ...def.gripper!, height: v.h };
    const slide = v.m === 2;
    const make = slide ? slideFinger : swingFinger;
    // de cabeça para baixo: a engrenagem fica na mesa e o dedo cresce para cima
    const flip = (list: THREE.BufferGeometry[]) => list.map((s) => s.rotateX(Math.PI));
    const pinion = gearShape(12, circle(0, 0, 3.4));
    for (const k of [-1, 1]) pinion.holes.push(circle(0, k * 3.6, 1.3));
    return [
      { name: "Dedo esquerdo", solids: flip(make(g, -1)) },
      { name: "Dedo direito", solids: flip(make(g, 1)) },
      { name: "Base", solids: gripBase(g, slide) },
      ...(slide ? [{ name: "Engrenagem do servo", solids: [prism(pinion, GEAR)] }] : []),
    ];
  }
  const solids = plain(c);
  // rodas e engrenagens deitam no lado
  if (c.kind.id === "roda" || c.kind.id === "engrenagem") solids.forEach((s) => s.rotateY(Math.PI / 2));
  if (c.kind.id === "motor") solids.forEach((s) => s.rotateX(Math.PI));
  return [{ name: def.name, solids }];
}
