/**
 * Chapa livre: contorno por pontos, furos e aberturas à vontade. A referência guarda o
 * desenho inteiro ("meu:placa:t=3;g=1;p=…"), então a chapa vai com o robô para o arquivo,
 * o simulador e a sala. Aqui ficam o desenho e as ferramentas que o montam sozinhas a
 * partir das peças. Medidas em mm, nos eixos da chapa: x direita, y frente, centro na origem.
 */
import { newPart, placeParts, turnPoint, type Placed } from "./assembly";
import { partDef } from "./catalog";
import type { RobotPart } from "./contract";
import { isCustom, PLATE_PREFIX, readCustom } from "./custom";
import { MAX_PARTS } from "./spec";

export interface PlatePoint {
  x: number;
  y: number;
  /** raio do canto */
  r: number;
}
export interface PlateHole {
  x: number;
  y: number;
  d: number;
}
/** janela ou rasgo de cantos redondos */
export interface PlateSlot {
  x: number;
  y: number;
  w: number;
  l: number;
  /** passagem de cabos: os fios em 3D passam por ela */
  cable: boolean;
}
export interface PlateDesign {
  t: number;
  /** malha: 0 nenhuma, 1 M3 a cada 20 mm, 2 LEGO a cada 8 mm, 3 M3 a cada 16 mm */
  grid: 0 | 1 | 2 | 3;
  points: PlatePoint[];
  holes: PlateHole[];
  slots: PlateSlot[];
}
export const GRID_LABEL = ["Sem malha", "M3 a cada 20 mm", "LEGO a cada 8 mm", "M3 a cada 16 mm"];
export const PLATE_LIMITS = { points: 40, holes: 80, slots: 24, half: 200, t: [1.2, 10] as const };

const r1 = (v: number) => Math.round(v * 10) / 10 + 0;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

/* ------------------------------ referência ------------------------------ */

export function plateRef(d: PlateDesign): string {
  const list = (rows: number[][]) => rows.map((x) => x.map(r1).join(",")).join("_");
  const parts = [`t=${r1(d.t)}`, `g=${d.grid}`, `p=${list(d.points.map((p) => [p.x, p.y, p.r]))}`];
  if (d.holes.length) parts.push(`h=${list(d.holes.map((h) => [h.x, h.y, h.d]))}`);
  if (d.slots.length) parts.push(`s=${list(d.slots.map((s) => [s.x, s.y, s.w, s.l, s.cable ? 1 : 0]))}`);
  return PLATE_PREFIX + parts.join(";");
}
const cache = new Map<string, PlateDesign | null>();
/** lê a referência; `null` se o desenho não fechar uma chapa */
export function readPlate(ref: string): PlateDesign | null {
  if (!ref.startsWith(PLATE_PREFIX)) return null;
  const hit = cache.get(ref);
  if (hit !== undefined) return hit;
  const d = parse(ref);
  if (cache.size > 300) cache.clear();
  cache.set(ref, d);
  return d;
}
function parse(ref: string): PlateDesign | null {
  const body = ref.slice(PLATE_PREFIX.length);
  if (body.length > 4000 || !/^[a-z0-9.,=;_-]*$/.test(body)) return null;
  const field = new Map(body.split(";").map((x) => [x.slice(0, 1), x.slice(2)]));
  const rows = (k: string, max: number) => (field.get(k) ? field.get(k)!.split("_") : []).slice(0, max).map((x) => x.split(",").map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0)));
  const at = (v: number | undefined) => clamp(v ?? 0, -PLATE_LIMITS.half, PLATE_LIMITS.half);
  const g = Number(field.get("g"));
  const d: PlateDesign = {
    t: clamp(Number(field.get("t") ?? 3), ...PLATE_LIMITS.t),
    grid: g === 1 || g === 2 || g === 3 ? g : 0,
    points: rows("p", PLATE_LIMITS.points).map(([x, y, r]) => ({ x: at(x), y: at(y), r: clamp(r ?? 0, 0, 100) })),
    holes: rows("h", PLATE_LIMITS.holes).map(([x, y, h]) => ({ x: at(x), y: at(y), d: clamp(h ?? 3.2, 1, 40) })),
    slots: rows("s", PLATE_LIMITS.slots).map(([x, y, w, l, c]) => ({ x: at(x), y: at(y), w: clamp(w ?? 20, 2, 300), l: clamp(l ?? 8, 2, 300), cable: c === 1 })),
  };
  return validOutline(d.points) ? d : null;
}

/* ------------------------------ geometria ------------------------------ */

type XY = { x: number; y: number };
const area = (p: readonly XY[]) => p.reduce((n, a, i) => n + a.x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * a.y, 0) / 2;
const crosses = (a: XY, b: XY, c: XY, d: XY) => {
  const s = (p: XY, q: XY, r: XY) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
};
/** três pontos ou mais, sem cruzar a si mesmo e com área de verdade */
export function validOutline(p: readonly XY[]): boolean {
  if (p.length < 3 || Math.abs(area(p)) < 100) return false;
  for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) if ((j + 1) % p.length !== i && crosses(p[i], p[i + 1], p[j], p[(j + 1) % p.length])) return false;
  return true;
}
export const plateArea = (d: PlateDesign) => {
  const holes = d.holes.reduce((n, h) => n + Math.PI * (h.d / 2) ** 2, 0) + d.slots.reduce((n, s) => n + s.w * s.l * 0.94, 0);
  return Math.max(50, Math.abs(area(d.points)) * (d.grid ? 0.96 : 1) - holes);
};
export const plateBox = (p: readonly XY[]) => {
  const [xs, ys] = [p.map((q) => q.x), p.map((q) => q.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, l: y1 - y0 };
};
/** distância até a borda: positiva dentro, negativa fora */
export function insetOf(pts: readonly XY[], x: number, y: number): number {
  let best = Infinity;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[j], pts[i]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(a.x + dx * t - x, a.y + dy * t - y));
  }
  return inside ? best : -best;
}
/** folga entre um ponto e um retângulo; negativa dentro dele */
const boxGap = (b: { x: number; y: number; w: number; l: number }, x: number, y: number) => {
  const [dx, dy] = [Math.abs(x - b.x) - b.w / 2, Math.abs(y - b.y) - b.l / 2];
  return dx > 0 || dy > 0 ? Math.hypot(Math.max(0, dx), Math.max(0, dy)) : Math.max(dx, dy);
};
const boxesTouch = (a: Foot | PlateSlot, b: Foot | PlateSlot, m: number) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.y - b.y) < (a.l + b.l) / 2 + m;
/** ponto espelhado no eixo do meio */
export const twinIndex = (list: readonly XY[], i: number) => (Math.abs(list[i].x) < 0.6 ? -1 : list.findIndex((q, j) => j !== i && Math.abs(q.x + list[i].x) < 0.6 && Math.abs(q.y - list[i].y) < 0.6));

/* ------------------------------ contornos prontos ------------------------------ */

export const OUTLINES: { id: string; label: string; make: (w: number, l: number) => PlatePoint[] }[] = [
  { id: "arredondada", label: "Retangular", make: (w, l) => ring([[w / 2, -l / 2], [w / 2, l / 2]], 10) },
  { id: "bico", label: "Frente estreita", make: (w, l) => ring([[w / 2, -l / 2], [w / 2, l * 0.16], [w * 0.32, l / 2]], 10) },
  { id: "chanfro", label: "Cantos cortados", make: (w, l) => ring([[w / 2 - w * 0.16, -l / 2], [w / 2, -l / 2 + w * 0.16], [w / 2, l / 2 - w * 0.2], [w / 2 - w * 0.2, l / 2]], 4) },
  { id: "octogono", label: "Octógono", make: (w, l) => ring([[w * 0.21, -l / 2], [w / 2, -l * 0.21], [w / 2, l * 0.21], [w * 0.21, l / 2]], 5) },
  { id: "cintura", label: "Com cintura", make: (w, l) => ring([[w / 2, -l / 2], [w / 2, -l * 0.26], [w * 0.36, -l * 0.18], [w * 0.36, l * 0.18], [w / 2, l * 0.26], [w / 2, l / 2]], 8) },
  { id: "escudo", label: "Escudo", make: (w, l) => ring([[w * 0.34, -l / 2], [w / 2, -l * 0.3], [w / 2, l * 0.2], [w * 0.26, l / 2]], 14) },
];
/** metade direita, de trás para a frente → contorno inteiro, no sentido anti-horário */
function ring(right: [number, number][], r: number): PlatePoint[] {
  const p = right.map(([x, y]): PlatePoint => ({ x: r1(x), y: r1(y), r }));
  return [...p, ...p.toReversed().map((q) => ({ ...q, x: -q.x }))];
}
export const blankPlate = (w = 110, l = 160, outline = "arredondada"): PlateDesign => ({ t: 3, grid: 1, points: (OUTLINES.find((o) => o.id === outline) ?? OUTLINES[0]).make(w, l), holes: [], slots: [] });

/** qualquer chapa do robô vira uma chapa livre com o mesmo contorno */
export function toDesign(ref: string): PlateDesign | null {
  const own = readPlate(ref);
  if (own) return structuredClone(own);
  const def = partDef(ref);
  if (!def) return null;
  const [w, l, t] = def.size;
  const c = isCustom(ref) ? readCustom(ref) : null;
  const round = ref.startsWith("chapa-redonda") || c?.kind.id === "disco";
  const v = c?.values ?? {};
  const grid = (c ? (v.f === 3 ? 2 : v.f === 2 ? 1 : 0) : 1) as PlateDesign["grid"];
  if (round) return { t, grid, points: Array.from({ length: 24 }, (_, i) => ({ x: r1((Math.cos((i / 24) * Math.PI * 2) * w) / 2), y: r1((Math.sin((i / 24) * Math.PI * 2) * w) / 2), r: 60 })), holes: [], slots: [] };
  if (def.look !== "plate" && c?.kind.id !== "chapa" && c?.kind.id !== "base") return null;
  const d: PlateDesign = { ...blankPlate(w, l), t, grid };
  d.points = d.points.map((p) => ({ ...p, r: c ? v.r : Math.min(8, w / 4) }));
  if (c?.kind.id === "base") {
    if (v.n > 8 && v.p > 0) d.points = [1, -1].reduce((p, side) => notch(p, side as 1 | -1, w / 2 - v.p, v.y - v.n / 2, v.y + v.n / 2), d.points);
    const at = v.s === 1 ? [] : v.s === 2 ? [-1] : [-1, 1];
    d.slots = at.map((s) => ({ x: 0, y: s * (l / 2 - 16), w: Math.min(26, w * 0.3), l: 8, cable: true }));
  }
  return d;
}

/** troca o desenho de uma chapa sem tirá-la do lugar: o centro da caixa pode mudar */
export function applyPlate(part: RobotPart, d: PlateDesign): RobotPart {
  const { x, y } = plateBox(d.points);
  const move = <T extends XY>(q: T): T => ({ ...q, x: r1(q.x - x), y: r1(q.y - y) });
  const v = turnPoint(part, { x, y, z: 0 });
  const ref = plateRef({ ...d, points: d.points.map(move), holes: d.holes.map(move), slots: d.slots.map(move) });
  return { ...part, ref, x: part.x + v.x, y: part.y + v.y };
}
export const isPlateRef = (ref: string) => {
  const kind = isCustom(ref) ? readCustom(ref)?.kind.id : null;
  return partDef(ref)?.look === "plate" || !!readPlate(ref) || kind === "chapa" || kind === "disco" || kind === "base";
};

/* ------------------------------ peças em volta ------------------------------ */

/** sombra de uma peça na chapa, nos eixos dela */
export interface Foot {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  l: number;
  /** 1 em cima, −1 embaixo, 0 atravessa a altura da chapa */
  face: 1 | 0 | -1;
  /** encosta na chapa ou quase */
  held: boolean;
  /** quanto passa da face, mm */
  tall: number;
  kind: "post" | "wheel" | "other";
}
const NEAR = 14;
export function feetOf(parts: RobotPart[], plateId: string): Foot[] {
  const placed = placeParts(parts);
  const me = placed.find((p) => p.part.id === plateId);
  if (!me) return [];
  const axis = [turnPoint(me.part, { x: 1, y: 0, z: 0 }), turnPoint(me.part, { x: 0, y: 1, z: 0 }), turnPoint(me.part, { x: 0, y: 0, z: 1 })];
  const half = me.def.size[2] / 2;
  return placed.flatMap((p): Foot[] => {
    if (p === me || (isPlateRef(p.part.ref) && p !== me)) return [];
    const [dx, dy, dz] = [p.center.x - me.center.x, p.center.y - me.center.y, p.center.z - me.center.z];
    const on = (a: (typeof axis)[number]) => dx * a.x + dy * a.y + dz * a.z;
    // caixa da peça, do tamanho que ela tem nos eixos da chapa
    const own = [turnPoint(p.part, { x: p.def.size[0], y: 0, z: 0 }), turnPoint(p.part, { x: 0, y: p.def.size[1], z: 0 }), turnPoint(p.part, { x: 0, y: 0, z: p.def.size[2] })];
    const size = axis.map((a) => own.reduce((n, o) => n + Math.abs(o.x * a.x + o.y * a.y + o.z * a.z), 0));
    const z = on(axis[2]);
    const [low, high] = [z - size[2] / 2, z + size[2] / 2];
    const face = low > half - 1.5 ? 1 : high < -half + 1.5 ? -1 : 0;
    const gap = face > 0 ? low - half : face < 0 ? -half - high : 0;
    if (gap > 120) return [];
    const kind = p.def.wheel || p.def.track ? "wheel" : p.def.look === "standoff" && p.def.group === "estrutura" ? "post" : "other";
    return [{ id: p.part.id, name: p.part.name || p.def.name, x: r1(on(axis[0])), y: r1(on(axis[1])), w: r1(size[0]), l: r1(size[1]), face, held: gap < NEAR && kind !== "wheel" && !p.def.gripper, tall: Math.max(0, face > 0 ? high - half : -half - low), kind }];
  });
}

/* ------------------------------ ferramentas ------------------------------ */

/** contorno justo: envolve tudo o que está preso na chapa, igual dos dois lados */
export function fitOutline(d: PlateDesign, feet: Foot[], margin = 7): PlateDesign {
  const held = feet.filter((f) => f.held && f.face !== 0);
  if (!held.length) return d;
  const pts = held.flatMap((f) => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((m): XY => ({ x: m * (f.x + a * (f.w / 2 + margin)), y: f.y + b * (f.l / 2 + margin) })))));
  const next = hull(pts).map((p): PlatePoint => ({ x: r1(clamp(p.x, -PLATE_LIMITS.half, PLATE_LIMITS.half)), y: r1(clamp(p.y, -PLATE_LIMITS.half, PLATE_LIMITS.half)), r: 8 }));
  return next.length <= PLATE_LIMITS.points && validOutline(next) ? tidy({ ...d, points: next }) : d;
}
function hull(list: XY[]): XY[] {
  const p = [...list].sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (o: XY, a: XY, b: XY) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (pts: XY[]) => {
    const out: XY[] = [];
    for (const q of pts) {
      // quina quase reta não vira ponto
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 25) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.toReversed())];
}

/** abre um recorte na lateral: de `x` para fora, entre `y0` e `y1` */
export function notch(points: PlatePoint[], side: 1 | -1, x: number, y0: number, y1: number): PlatePoint[] {
  const flip = (p: PlatePoint[]) => p.map((q) => ({ ...q, x: -q.x })).reverse();
  const p = area(points) > 0 ? points : [...points].reverse();
  const work = side > 0 ? p : flip(p);
  // na lateral direita o contorno sobe: acha onde ele cruza cada altura, o mais para fora
  const cross = (y: number) => {
    let best: { i: number; x: number } | null = null;
    work.forEach((a, i) => {
      const b = work[(i + 1) % work.length];
      if (!(a.y < y && b.y >= y)) return;
      const at = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      if (!best || at > best.x) best = { i, x: at };
    });
    return best as { i: number; x: number } | null;
  };
  const box = plateBox(work);
  const [lo, hi] = [Math.max(y0, box.y - box.l / 2 + 8), Math.min(y1, box.y + box.l / 2 - 8)];
  if (hi - lo < 4) return points;
  const [a, b] = [cross(lo), cross(hi)];
  if (!a || !b || a.x <= x + 0.5 || b.x <= x + 0.5) return points;
  const out: PlatePoint[] = [];
  for (let k = 0; k < work.length; k++) {
    const i = (b.i + 1 + k) % work.length;
    out.push(work[i]);
    if (i === a.i) break;
  }
  const c = (px: number, py: number, r: number): PlatePoint => ({ x: r1(px), y: r1(py), r });
  out.push(c(a.x, lo, 3), c(x, lo, 4), c(x, hi, 4), c(b.x, hi, 3));
  if (out.length > PLATE_LIMITS.points || !validOutline(out)) return points;
  return side > 0 ? out : flip(out);
}
/** recorta a chapa onde uma roda passa por ela */
export function clearWheels(d: PlateDesign, feet: Foot[], gap = 4): PlateDesign {
  let points = d.points;
  for (const f of feet) {
    if (f.kind !== "wheel" || f.face !== 0) continue;
    const side = f.x < 0 ? -1 : 1;
    points = notch(points, side, Math.abs(f.x) - f.w / 2 - gap, f.y - f.l / 2 - gap, f.y + f.l / 2 + gap);
  }
  return tidy({ ...d, points });
}
/** tira furos e aberturas que ficaram fora do contorno */
function tidy(d: PlateDesign): PlateDesign {
  return {
    ...d,
    holes: d.holes.filter((h) => insetOf(d.points, h.x, h.y) >= h.d / 2 + 1),
    slots: d.slots.filter((s) => corners(s).every(([x, y]) => insetOf(d.points, x, y) >= 2)),
  };
}
const corners = (s: { x: number; y: number; w: number; l: number }) => [-1, 1].flatMap((a) => [-1, 1].map((b) => [s.x + (a * s.w) / 2, s.y + (b * s.l) / 2] as const));

/** a abertura cabe sem encostar em peça, furo, outra abertura ou borda? */
function free(d: PlateDesign, s: PlateSlot, feet: Foot[], keep: readonly PlateHole[], edge: number, rib: number, blocks: boolean): boolean {
  if (corners(s).some(([x, y]) => insetOf(d.points, x, y) < edge)) return false;
  // o contorno pode entrar pelo meio de um lado comprido
  if (d.points.some((p) => boxGap(s, p.x, p.y) < edge)) return false;
  if ([...d.holes, ...keep].some((h) => boxGap(s, h.x, h.y) < h.d / 2 + rib)) return false;
  if (d.slots.some((o) => boxesTouch(o, s, rib))) return false;
  return feet.every((f) => !f.held || !(blocks || f.kind === "post") || !boxesTouch(f, s, f.kind === "post" ? 3 : 1));
}
/** abre passagens para os cabos perto da frente e de trás, longe das peças */
export function cableSlots(d: PlateDesign, feet: Foot[], keep: readonly PlateHole[]): PlateDesign {
  let next = d;
  const b = plateBox(d.points);
  for (const s of [-1, 1]) {
    if (next.slots.length >= PLATE_LIMITS.slots) break;
    let best: { slot: PlateSlot; cost: number } | null = null;
    for (let y = -b.l / 2; y <= b.l / 2; y += 2)
      for (let x = -b.w / 2; x <= b.w / 2; x += 2)
        for (const [w, l] of [[26, 8], [8, 26]]) {
          const slot: PlateSlot = { x: r1(b.x + x), y: r1(b.y + y), w, l, cable: true };
          const cost = Math.abs(y - s * (b.l / 2 - 16)) + Math.abs(x) * 0.8 + (w < l ? 6 : 0);
          if (y * s >= 0 && (!best || cost < best.cost) && free(next, slot, feet, keep, 4, 2, true)) best = { slot, cost };
        }
    if (best) next = { ...next, slots: [...next.slots, (best as { slot: PlateSlot }).slot] };
  }
  return next;
}
/** abre janelas onde não há nada preso, deixando nervuras; a chapa perde peso e mostra o que está embaixo */
export function lighten(d: PlateDesign, feet: Foot[], keep: readonly PlateHole[], share = 0.34): PlateDesign {
  let next = d;
  const b = plateBox(d.points);
  const total = Math.abs(area(d.points));
  let open = d.slots.reduce((n, s) => n + s.w * s.l, 0);
  for (let k = 0; k < 10 && open < total * share && next.slots.length < PLATE_LIMITS.slots; k++) {
    let best: PlateSlot | null = null;
    for (const w of [44, 36, 28, 20, 14])
      for (const l of [44, 36, 28, 20, 14]) {
        if (best && w * l <= best.w * best.l) continue;
        // do meio para fora, e simétrica quando dá
        search: for (let y = 0; y <= b.l / 2; y += 4)
          for (const sy of y ? [1, -1] : [1])
            for (let x = 0; x <= b.w / 2; x += 4) {
              const slot: PlateSlot = { x: r1(b.x + x), y: r1(b.y + y * sy), w, l, cable: false };
              const pair = { ...slot, x: -slot.x };
              if (x && x < w / 2 + 3) continue;
              if (!free(next, slot, feet, keep, 7, 6, false) || !free(next, pair, feet, keep, 7, 6, false)) continue;
              best = slot;
              break search;
            }
      }
    if (!best) break;
    const add = best.x ? [best, { ...best, x: -best.x }] : [best];
    next = { ...next, slots: [...next.slots, ...add] };
    open += add.reduce((n, s) => n + s.w * s.l, 0);
  }
  return next;
}

/* ------------------------------ andares ------------------------------ */

const POSTS = [50, 40, 30, 25, 20, 15, 10, 5];
/** coluna de espaçadores do comércio que soma `gap`, ou o mais perto por baixo */
export function postStack(gap: number): number[] {
  const out: number[] = [];
  let left = gap;
  for (const h of POSTS) while (h <= left + 0.5) {
    out.push(h);
    left -= h;
  }
  return out;
}
/** menor altura de espaçador que passa por cima do que está na chapa */
export const floorGap = (feet: Foot[]) => {
  const need = Math.max(12, ...feet.filter((f) => f.face > 0 && f.kind === "other" && f.held).map((f) => f.tall)) + 3;
  return [15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80].find((h) => h >= need) ?? 80;
};
/** quatro cantos livres para espaçadores, iguais dos dois lados */
export function postSpots(points: readonly PlatePoint[], feet: Foot[]): XY[] {
  const b = plateBox(points);
  const out: XY[] = [];
  for (const s of [-1, 1]) {
    let best: { x: number; y: number; far: number } | null = null;
    for (let y = 4; y <= b.l / 2; y += 2)
      for (let x = 8; x <= b.w / 2; x += 2) {
        const at = { x: b.x + x, y: b.y + s * y };
        // longe da borda e do que está em cima; embaixo só vai a cabeça do parafuso
        const ok = [1, -1].every((m) => insetOf(points, b.x + m * x, at.y) >= 6 && feet.every((f) => (f.kind === "wheel" ? f.face < 0 : !f.held || f.face < 0) || boxGap(f, b.x + m * x, at.y) > 4));
        const far = Math.hypot(x, y * 1.3);
        if (ok && (!best || far > best.far)) best = { x, y: at.y, far };
      }
    if (best) {
      const q = best as { x: number; y: number };
      out.push({ x: b.x + q.x, y: q.y }, { x: b.x - q.x, y: q.y });
    }
  }
  return out;
}
/** põe um andar igual em cima da chapa, com os espaçadores; o que já estava mais alto sobe junto */
export function addFloor(parts: RobotPart[], plateId: string, gap?: number): { parts: RobotPart[]; id: string } | null {
  const base = placeParts(parts).find((p) => p.part.id === plateId);
  const d = base && toDesign(base.part.ref);
  if (!base || !d) return null;
  const feet = feetOf(parts, plateId);
  const high = gap ?? floorGap(feet);
  const stack = postStack(high);
  const real = stack.reduce((a, h) => a + h, 0);
  const spots = postSpots(d.points, feet);
  if (spots.length < 4 || parts.length + 1 + spots.length * stack.length > MAX_PARTS) return null;
  const topZ = base.part.z + base.box[2];
  const floorZ = topZ + real;
  // outro andar logo acima: abre espaço para o novo
  const above = placeParts(parts).filter((p) => p.part.id !== plateId && p.part.z >= topZ + 14);
  const lift = above.some((p) => isPlateRef(p.part.ref)) ? real + d.t : 0;
  const up = new Set(above.map((p) => p.part.id));
  const next = parts.map((p) => (lift && up.has(p.id) ? { ...p, z: p.z + lift } : p));
  const at = (x: number, y: number) => {
    const v = turnPoint(base.part, { x, y, z: 0 });
    return { x: r1(base.part.x + v.x), y: r1(base.part.y + v.y) };
  };
  for (const s of spots) {
    let z = topZ;
    for (const h of stack) {
      next.push(newPart(`espacador-${h}`, { ...at(s.x, s.y), z }));
      z += h;
    }
  }
  const floor = applyPlate(newPart(base.part.ref, { x: base.part.x, y: base.part.y, z: floorZ, yaw: base.part.yaw, color: base.part.color }), { ...d, holes: [], slots: d.slots.filter((s) => s.cable) });
  next.push(floor);
  return { parts: next, id: floor.id };
}

/* ------------------------------ conferência ------------------------------ */

export interface PlateIssue {
  id: string;
  level: "error" | "warning";
  text: string;
  /** onde, na chapa */
  at?: XY;
  /** ferramenta que resolve */
  fix?: "wheels" | "fit" | "tidy";
}
/** `mounts`: furos e janelas que as peças presas pedem (de `plateMounts`) */
export function checkPlate(d: PlateDesign, feet: Foot[], mounts: readonly { x: number; y: number; d: number; kind: string; w?: number; l?: number }[] = []): PlateIssue[] {
  const out: PlateIssue[] = [];
  mounts.forEach((m, i) => {
    if (m.w && m.l) {
      const box = { x: m.x, y: m.y, w: m.w, l: m.l, cable: false };
      if (d.slots.some((s) => boxesTouch(s, box, 2))) out.push({ id: `panel-${i}`, level: "error", text: "A chave geral cai em cima de uma abertura: mude uma das duas de lugar.", at: m });
    } else if (m.kind === "board" && d.slots.some((s) => boxGap(s, m.x, m.y) < m.d / 2 + 0.8)) out.push({ id: `mount-${i}`, level: "warning", text: "O parafuso de uma placa cai numa abertura.", at: m });
  });
  const b = plateBox(d.points);
  for (const f of feet) {
    if (f.kind === "wheel" && f.face === 0) {
      const inner = Math.abs(f.x) - f.w / 2;
      const hit = [-0.5, -0.25, 0, 0.25, 0.5].some((k) => insetOf(d.points, Math.sign(f.x) * (inner + 1), f.y + k * f.l * 0.96) > 0);
      if (hit) out.push({ id: `wheel-${f.id}`, level: "error", text: `${f.name} raspa na chapa.`, at: f, fix: "wheels" });
    } else if (f.held && f.kind !== "wheel" && f.face !== 0 && insetOf(d.points, f.x, f.y) < 0) out.push({ id: `out-${f.id}`, level: "warning", text: `${f.name} está fora da chapa.`, at: f, fix: "fit" });
    if (f.held && f.kind === "post") for (const s of d.slots) if (boxGap(s, f.x, f.y) < 2.5) out.push({ id: `post-${f.id}`, level: "error", text: "Uma abertura tira o apoio de um espaçador.", at: f });
  }
  d.holes.forEach((h, i) => {
    if (insetOf(d.points, h.x, h.y) < h.d / 2 + 1.5) out.push({ id: `edge-${i}`, level: "warning", text: `Furo de ${h.d.toLocaleString("pt-BR")} mm perto demais da borda: pode rachar.`, at: h, fix: "tidy" });
    if (d.holes.some((o, j) => j > i && Math.hypot(o.x - h.x, o.y - h.y) < (o.d + h.d) / 2 + 1)) out.push({ id: `twin-${i}`, level: "warning", text: "Dois furos quase juntos.", at: h });
    if (d.slots.some((s) => boxGap(s, h.x, h.y) < h.d / 2 + 1)) out.push({ id: `slot-${i}`, level: "warning", text: "Furo encostado numa abertura.", at: h });
  });
  d.slots.forEach((s, i) => {
    if (corners(s).some(([x, y]) => insetOf(d.points, x, y) < 3)) out.push({ id: `rim-${i}`, level: "warning", text: "Abertura perto demais da borda: sobra menos de 3 mm.", at: s, fix: "tidy" });
    if (d.slots.some((o, j) => j > i && boxesTouch(o, s, 3))) out.push({ id: `rib-${i}`, level: "warning", text: "Pouco material entre duas aberturas.", at: s });
  });
  if (Math.max(b.w, b.l) > 300) out.push({ id: "big", level: "warning", text: `Chapa de ${Math.round(b.w)} × ${Math.round(b.l)} mm: confira se cabe no laser.` });
  return out;
}
export const fixPlate = (d: PlateDesign, feet: Foot[], fix: NonNullable<PlateIssue["fix"]>): PlateDesign =>
  fix === "wheels" ? clearWheels(d, feet) : fix === "fit" ? fitOutline(d, feet) : { ...tidy(d), holes: tidy(d).holes.filter((h) => insetOf(d.points, h.x, h.y) >= h.d / 2 + 1.5), slots: tidy(d).slots.filter((s) => corners(s).every(([x, y]) => insetOf(d.points, x, y) >= 3)) };

/** chapas do robô, de baixo para cima */
export const platesOf = (parts: RobotPart[]): Placed[] => placeParts(parts).filter((p) => isPlateRef(p.part.ref)).sort((a, b) => a.center.z - b.center.z);
