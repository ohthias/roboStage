/**
 * Chapas do robô: um contorno só, em mm, para a tela, o corte a laser e a impressora
 * 3D. Além da malha de furos, cada chapa ganha os furos do que está preso nela:
 * espaçadores e placas eletrônicas, na posição em que a pessoa montou.
 */
import * as THREE from "three";
import { placeParts, turnPoint, type Placed } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import type { PartDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import type { RobotPart, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { isPlateRef } from "@/features/quickbrick/shared/lib/robot-core/plate";
import { isCustom, readCustom } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { customPlate } from "./custom-parts";
import { SHEETS } from "./electronics";
import { circle, disc, holeOf, opening, rect } from "./shapes";
import { onSheet } from "./spots";

/** furo de fixação pedido por uma peça, nos eixos da chapa */
export interface Mount {
  x: number;
  y: number;
  d: number;
  /** `panel`: peça que atravessa a chapa por uma janela, como a chave geral */
  kind: "post" | "board" | "panel";
  /** face da chapa em que a peça está: 1 em cima, −1 embaixo */
  face: 1 | -1;
  /** distância entre a chapa e a placa, mm */
  gap: number;
  /** espessura da placa presa */
  thick: number;
  /** janela da peça de painel */
  w?: number;
  l?: number;
}

export const isPlate = (def: PartDef) => isPlateRef(def.id);
export const isRound = (def: PartDef) => def.id.startsWith("chapa-redonda");

/** folga mínima entre dois furos e entre o furo e a borda, mm */
const WALL = 1.2;
const outlineOf = (s: THREE.Shape) => s.getPoints(24);
const edgeGap = (pts: THREE.Vector2[], x: number, y: number) => {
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
};

function catalogPlate(def: PartDef): THREE.Shape {
  const [w, l] = def.size;
  const round = isRound(def);
  const s = round ? disc(w) : rect(w, l, 0, 0, Math.min(8, w / 4));
  // malha de furos M3
  const [nx, ny] = [Math.floor((w - 16) / 20), Math.floor((l - 16) / 20)];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const [x, y] = [(i - nx / 2) * 20, (j - ny / 2) * 20];
      if (!round || Math.hypot(x, y) < w / 2 - 7) s.holes.push(circle(x, y, 3.2));
    }
  return s;
}

/** abre os furos pedidos e tira os da malha que ficariam colados neles */
export function drill(s: THREE.Shape, all: readonly Pick<Mount, "x" | "y" | "d" | "w" | "l">[]): THREE.Shape {
  if (!all.length) return s;
  const mounts = all.filter((m) => !m.w);
  const pts = outlineOf(s);
  const done: { x: number; y: number; d: number }[] = [];
  const slots = s.holes.filter((h) => !holeOf(h));
  const boxes = slots.map((h) => new THREE.Box2().setFromPoints(h.getPoints(12)));
  // janela em cima de outra abertura não é aberta: a conferência da chapa avisa
  const windows = all
    .flatMap((m) => (m.w && m.l ? [{ x: m.x, y: m.y, w: m.w, l: m.l }] : []))
    .filter((q) => !boxes.some((b) => b.intersectsBox(new THREE.Box2(new THREE.Vector2(q.x - q.w / 2 - 0.5, q.y - q.l / 2 - 0.5), new THREE.Vector2(q.x + q.w / 2 + 0.5, q.y + q.l / 2 + 0.5)))));
  for (const m of mounts) {
    if (edgeGap(pts, m.x, m.y) < m.d / 2 + WALL) continue;
    if (slots.some((h) => edgeGap(h.getPoints(12), m.x, m.y) > -(m.d / 2 + WALL))) continue;
    // duas peças no mesmo furo, uma de cada lado da chapa
    if (done.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < (o.d + m.d) / 2 + 0.4)) continue;
    done.push(m);
  }
  s.holes = s.holes.filter((h) => {
    const o = holeOf(h);
    if (o && windows.some((q) => Math.abs(o.x - q.x) < q.w / 2 + o.d / 2 + WALL && Math.abs(o.y - q.y) < q.l / 2 + o.d / 2 + WALL)) return false;
    return !o || done.every((m) => Math.hypot(o.x - m.x, o.y - m.y) >= (o.d + m.d) / 2 + WALL);
  });
  for (const m of done) s.holes.push(circle(m.x, m.y, m.d));
  for (const q of windows) if ([-1, 1].every((a) => [-1, 1].every((b) => edgeGap(pts, q.x + (a * q.w) / 2, q.y + (b * q.l) / 2) > WALL))) s.holes.push(opening(q.x + 0.0137, q.y + 0.0091, q.w, q.l, 0.6));
  return s;
}

/** contorno e espessura da chapa, com os furos do que está preso nela */
export function plateFlat(def: PartDef, mounts: readonly Mount[] = []): { shape: THREE.Shape; t: number } {
  const own = isCustom(def.id) ? customPlate(def.id) : null;
  return { shape: drill(own ?? catalogPlate(def), mounts), t: def.size[2] };
}

/** eixos e centro da chapa no robô */
export function plateFrame(p: Placed) {
  const axis = (x: number, y: number, z: number) => {
    const v = turnPoint(p.part, { x, y, z });
    return new THREE.Vector3(v.x, v.y, v.z);
  };
  return new THREE.Matrix4().makeBasis(axis(1, 0, 0), axis(0, 1, 0), axis(0, 0, 1)).setPosition(p.center.x, p.center.y, p.center.z);
}

/** maior espaço entre a chapa e uma placa que ainda conta como presa nela */
const REACH = 12;
const isPost = (d: PartDef) => d.group === "estrutura" && (d.look === "standoff" || (isCustom(d.id) && readCustom(d.id)?.kind.id === "espacador"));

/** furos que as outras peças pedem a cada chapa */
export function plateMounts(parts: RobotPart[]): Map<string, Mount[]> {
  const placed = placeParts(parts);
  const plates = placed.filter((p) => isPlate(p.def)).map((p) => ({ p, back: plateFrame(p).invert(), pts: outlineOf(plateFlat(p.def).shape), half: p.def.size[2] / 2, list: [] as Mount[] }));
  const out = new Map(plates.map((x) => [x.p.part.id, x.list]));
  if (!plates.length) return out;
  /** a chapa mais perto que recebe o ponto; `n` é a direção do parafuso */
  const seat = (ends: [THREE.Vector3, THREE.Vector3], reach: number, d: number) => {
    let best: { list: Mount[]; x: number; y: number; face: 1 | -1; gap: number } | null = null;
    for (const s of plates) {
      const [a, b] = ends.map((v) => v.clone().applyMatrix4(s.back));
      // só o que atravessa a chapa em pé
      if (Math.hypot(a.x - b.x, a.y - b.y) > 0.3) continue;
      if (a.z * b.z < 0 && Math.min(Math.abs(a.z), Math.abs(b.z)) > s.half) continue;
      const near = Math.abs(a.z) < Math.abs(b.z) ? a : b;
      const gap = Math.abs(near.z) - s.half;
      if (gap < -1.2 || gap > reach || (best && best.gap <= gap)) continue;
      if (edgeGap(s.pts, near.x, near.y) < d / 2 + WALL) continue;
      best = { list: s.list, x: near.x, y: near.y, face: near.z > 0 ? 1 : -1, gap: Math.max(0, gap) };
    }
    return best;
  };
  const put = (hit: NonNullable<ReturnType<typeof seat>>, q: Pick<Mount, "d" | "kind" | "thick">) => hit.list.push({ x: Math.round(hit.x * 100) / 100, y: Math.round(hit.y * 100) / 100, face: hit.face, gap: hit.gap, ...q });
  for (const p of placed) {
    if (p.def.id === "chave-geral") {
      // de encaixe: o corpo desce pela chapa e a aba fica em cima
      for (const s of plates) {
        const c = new THREE.Vector3(p.center.x, p.center.y, p.center.z).applyMatrix4(s.back);
        if (Math.abs(c.z) > p.def.size[2] / 2 || edgeGap(s.pts, c.x, c.y) < 9) continue;
        const long = new THREE.Vector3(0, 1, 0).applyMatrix4(plateFrame(p)).applyMatrix4(s.back).sub(c);
        const up = Math.abs(long.y) > Math.abs(long.x);
        s.list.push({ x: Math.round(c.x * 100) / 100, y: Math.round(c.y * 100) / 100, d: 19.4, kind: "panel", face: 1, gap: 0, thick: 0, w: up ? 13.4 : 19.4, l: up ? 19.4 : 13.4 });
      }
      continue;
    }
    if (isPost(p.def)) {
      const axis = plateFrame(p);
      const h = p.def.size[2] / 2;
      const [low, high] = [-h, h].map((z) => new THREE.Vector3(0, 0, z).applyMatrix4(axis));
      // cada ponta procura a sua chapa
      for (const [end, other] of [[low, high], [high, low]] as const) {
        const hit = seat([end, end.clone().lerp(other, 0.01)], 1.2, 3.2);
        if (hit) put(hit, { d: 3.2, kind: "post", thick: 0 });
      }
      continue;
    }
    const board = SHEETS[p.def.id]?.solids[0];
    if (!board || board.k !== "sheet" || p.def.id === "microbit") continue;
    const [bx, by, bz] = board.at;
    const t = board.size[2];
    for (const [x, y, d] of board.holes) {
      if (d < 2) continue;
      const hit = seat([onSheet(p, x + bx, y + by, bz - t / 2).at, onSheet(p, x + bx, y + by, bz + t / 2).at], REACH, d);
      if (hit) put(hit, { d: Math.min(3.2, d), kind: "board", thick: t });
    }
  }
  return out;
}

/* ------------------------- robô por medidas ------------------------- */

/** espessura da chapa cortada a laser, mm */
export const SHEET = 3;
export function bodyOutline(w: number, l: number, round: boolean): THREE.Shape {
  const s = new THREE.Shape();
  if (round) return s.absellipse(0, 0, w / 2, l / 2, 0, Math.PI * 2, false, 0) as THREE.Shape;
  const [a, b] = [w / 2, l / 2];
  const c = Math.min(12, w * 0.14, l * 0.14);
  return s.moveTo(-a + c, -b).lineTo(a - c, -b).lineTo(a, -b + c).lineTo(a, b - c).lineTo(a - c, b).lineTo(-a + c, b).lineTo(-a, b - c).lineTo(-a, -b + c).closePath() as THREE.Shape;
}
/** posição dos espaçadores do robô de chapas */
export function bodyPosts(c: RobotSpec["chassis"]): [number, number][] {
  const round = c.shape === "round";
  const k = round ? 0.3 : 0.5;
  return [-1, 1].flatMap((sx) => [-1, 1].map((sy): [number, number] => [sx * (c.width * k - (round ? 0 : 9)), sy * (c.length * k - (round ? 0 : 14))]));
}
/** robô alto ganha um andar a mais, como na montagem de verdade */
export const bodyFloors = (c: RobotSpec["chassis"]) => (c.height > 110 ? 3 : 2);
/** um andar do robô de chapas; todos são iguais */
export function bodyPlate(c: RobotSpec["chassis"]): THREE.Shape {
  const { width: w, length: l } = c;
  const s = bodyOutline(w, l, c.shape === "round");
  const posts = bodyPosts(c);
  // furos entre os espaçadores, longe da borda
  const [nx, ny] = [Math.floor((w * 0.62) / 16), Math.floor((l * 0.62) / 16)];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const [x, y] = [(i - nx / 2) * 16, (j - ny / 2) * 16];
      if (posts.every(([px, py]) => Math.hypot(px - x, py - y) > 8)) s.holes.push(circle(x, y, 3.2));
    }
  for (const [x, y] of posts) s.holes.push(circle(x, y, 3.2));
  return s;
}
