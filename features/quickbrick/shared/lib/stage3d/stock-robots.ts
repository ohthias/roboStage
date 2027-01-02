/**
 * Robôs prontos do elenco, montados como os de uma equipe: placas de compensado
 * cortadas a laser, espaçadores, motores, rodas e placas eletrônicas do catálogo.
 * As peças ficam no tamanho real; a medida do robô muda quantas placas e quais
 * componentes cabem.
 *
 * mm, x para a direita da tela, y para a frente, z para cima (como em `pieces`).
 */
import * as THREE from "three";
import type { MaterialKind } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { RAW_PLY, type P2, type P3, type PiecePart, type PieceTexture } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { partMeshes } from "@/features/quickbrick/shared/lib/stage3d/pieces3d";
import { drawPart, partSize } from "@/features/quickbrick/shared/lib/stage3d/parts";
import { mat, MM, pivot, type ParticipantVisual, type RigParts } from "@/features/quickbrick/shared/lib/stage3d/procedural";

const HALF = Math.PI / 2;
const T = 4; // chapa de 4 mm
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Look = { color: string; material: MaterialKind; texture: PieceTexture; ply?: boolean };
const RAW: Look = { color: RAW_PLY, material: "wood", texture: "ply", ply: true };
const BRASS: Look = { color: "#b8954a", material: "metal", texture: "brushed" };
const ALU: Look = { color: "#b4b8bd", material: "metal", texture: "brushed" };
const DARK: Look = { color: "#26282c", material: "plastic", texture: "none" };

const circle = (r: number, n = 14, x = 0, y = 0): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * r, y + Math.sin((i / n) * 2 * Math.PI) * r]);
/** contorno com cantos chanfrados e bocas para as rodas nos lados */
function deckOutline(w: number, d: number, notches: { y: number; len: number; depth: number }[] = []): P2[] {
  const c = Math.min(w, d) * 0.13;
  const right: P2[] = [[w / 2, -d / 2 + c]];
  for (const n of [...notches].sort((a, b) => a.y - b.y)) right.push([w / 2, n.y - n.len / 2], [w / 2 - n.depth, n.y - n.len / 2], [w / 2 - n.depth, n.y + n.len / 2], [w / 2, n.y + n.len / 2]);
  right.push([w / 2, d / 2 - c], [w / 2 - c, d / 2]);
  const left = [...right].reverse().map(([x, y]) => [-x, y] as P2);
  return [[w / 2 - c, -d / 2], ...right, ...left, [-w / 2 + c, -d / 2]];
}

class Kit {
  readonly parts: PiecePart[] = [];
  readonly group = new THREE.Group();
  constructor(readonly rig: RigParts) {}
  add(shape: PiecePart["shape"], size: P3, at: P3, look: Look, more: Partial<PiecePart> = {}) {
    this.parts.push({ name: "", shape, size, at, ...look, ...more });
  }
  poly(face: "plan" | "front" | "side", points: P2[], depth: number, at: P3, look: Look, holes?: P2[][]) {
    this.add("poly", [depth, depth, depth], at, look, { face, points, holes });
  }
  bar(a: P3, b: P3, dia: number, look: Look) {
    this.add("bar", [dia, dia, 1], [0, 0, 0], look, { ends: [a, b] });
  }
  /** componente do catálogo, com o centro em (x, y, z) */
  put(id: string, x: number, y: number, z: number, turn: { yaw?: number; pitch?: number; roll?: number; scale?: number } = {}, color?: string) {
    const g = drawPart(id, this.rig, color);
    g.position.set(x * MM, z * MM, y * MM);
    g.rotation.set(turn.pitch ?? 0, turn.yaw ?? 0, turn.roll ?? 0, "YXZ");
    if (turn.scale) g.scale.setScalar(turn.scale);
    this.group.add(g);
    return g;
  }
  /** placa eletrônica deitada sobre uma chapa, se couber */
  board(ids: string[], x: number, y: number, z: number, maxW: number, maxL: number) {
    const id = ids.find((i) => partSize(i)[0] <= maxW && partSize(i)[1] <= maxL);
    if (id) this.put(id, x, y, z + partSize(id)[2] / 2 + 3);
    return id;
  }
  build() {
    for (const p of partMeshes(this.parts)) {
      const m = new THREE.Mesh(p.geometry, mat(p.color, p.material, p.texture, 1, p.double));
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    return this.group;
  }
}

/** grade de furos M3, longe das bordas */
function drill(w: number, d: number, skip = 0): P2[][] {
  const out: P2[][] = [];
  const [nx, ny] = [Math.floor((w * 0.72) / 16), Math.floor((d * 0.72) / 16)];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const [x, y] = [(i - nx / 2) * 16, (j - ny / 2) * 16];
    if (Math.abs(x) > skip) out.push(circle(1.7, 8, x, y));
  }
  return out;
}

/** cabeça: caixa aberta de compensado com o ultrassom no lugar dos olhos */
function headBox(k: Kit, z: number, hh: number, hs: number, paint: Look) {
  for (const zz of [z, z + hh]) k.poly("plan", deckOutline(hs, hs * 0.72), T, [0, 0, zz], paint);
  for (const x of [-1, 1]) k.poly("side", [[-hs * 0.3, 0], [hs * 0.3, 0], [hs * 0.3, hh], [-hs * 0.3, hh]], T, [x * (hs / 2 - 5), 0, z], RAW, [circle(hh * 0.2, 18, 0, hh / 2)]);
  k.put("hc-sr04", 0, hs * 0.28, z + hh / 2 + 2, { scale: Math.min((hs * 0.86) / 45, (hh * 0.9) / 20) });
}

function led(rig: RigParts, parent: THREE.Object3D, x: number, y: number, z: number) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(2.6 * MM, 16, 12), mat("#e8f3f6", "emissive"));
  o.position.set(x * MM, z * MM, y * MM);
  rig.led = o;
  rig.ledColor = "#e8f3f6";
  parent.add(o);
}

/** garra de compensado: servo, dois dedos recortados e engrenagens que os fecham juntos */
function claw(rig: RigParts, parent: THREE.Object3D, paint: Look, reach: number) {
  const k = new Kit(rig);
  k.put("sg90", 0, 6, -14, { yaw: HALF });
  k.poly("plan", [[-24, -12], [24, -12], [24, 14], [14, 24], [-14, 24], [-24, 14]], T, [0, 6, 2], RAW, [circle(3, 12, -13, 8), circle(3, 12, 13, 8)]);
  parent.add(k.build());
  for (const s of [-1, 1] as const) {
    const finger = pivot(s * 13 * MM, 8 * MM, 14 * MM);
    const f = new Kit(rig);
    const teeth = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; const q = i % 2 ? 12.6 : 10; return [Math.cos(a) * q, Math.sin(a) * q] as P2; });
    f.poly("plan", teeth, T, [0, 0, 0], paint, [circle(2, 10)]);
    const r = reach;
    f.poly("plan", ([[-5, 4], [5, 4], [s * 20 + 5, r * 0.42], [s * 14 + 4, r * 0.72], [s * -5 + 3, r], [s * -9 + 1, r * 0.97], [s * 8 - 4, r * 0.66], [s * 12 - 4, r * 0.42]] as P2[]), T * 2, [0, 0, T], paint);
    f.add("cyl", [5, 5, 11], [0, 0, -1], BRASS, { sides: 6 });
    finger.add(f.build());
    if (s < 0) rig.clawL = finger;
    else rig.clawR = finger;
    parent.add(finger);
  }
}

export function buildStockRobot(v: ParticipantVisual): RigParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const rig: RigParts = { root, body, wheels: [] };
  const { w, d } = v;
  const h = Math.max(v.h, 40);
  const paint: Look = { color: v.color, material: "matte", texture: "paint", ply: true };
  const k = new Kit(rig);
  const model = v.robotModel;

  if (model === "humanoid") return humanoid(v, rig, paint);
  if (model === "arm") return armRobot(v, rig, paint);

  const round = model === "omni";
  const fixed = model === "static";
  const line = model === "line";
  const wheelId = round ? "roda-omni" : Math.min(w, d) < 170 ? "roda-n20" : "roda-tt";
  const real = partSize(wheelId);
  const big = clamp(Math.min(d * 0.42, h * 0.62) / real[1], 0.6, 1.9);
  const D = real[1] * big;
  const W = real[0] * big;
  const axle = D / 2;
  const four = model === "four-wheel" || model === "claw";
  const xw = w / 2 - W / 2;
  const yw = four ? d / 2 - D * 0.62 : round ? 0 : -d * 0.08;
  const z0 = fixed ? 8 : Math.max(axle * 0.92, 20);

  // placas: a de baixo com boca para as rodas, as outras cobrem tudo
  const n = clamp(Math.round((h - z0) / (fixed ? 95 : 74)) + 1, 2, 7);
  const headH = fixed ? clamp(h * 0.22, 26, 110) : 0;
  const top = h - (line ? 10 : fixed ? headH + 34 : 24);
  const inner = fixed || round ? w * 0.94 : w - 2;
  const notch = { len: D + 12, depth: W + 5 };
  const ys = four ? [-yw, yw] : [yw];
  const levels = Array.from({ length: n }, (_, i) => z0 + ((top - z0) * i) / (n - 1));
  const [dw, dd] = [inner, round ? d * 0.94 : d * (model === "claw" ? 0.82 : 0.96)];
  const yc = model === "claw" ? -d * 0.07 : 0;
  levels.forEach((z, i) => {
    const under = !fixed && z < D + 6;
    const narrow = four && under;
    const shape = round ? circle(dw / 2, 48) : narrow ? deckOutline((xw - W / 2 - 5) * 2, dd) : deckOutline(dw, dd, under ? ys.map((y) => ({ ...notch, y: y - yc })) : []);
    const last = i === n - 1;
    const slot = last ? [] : [circle(Math.min(12, dw * 0.08), 20)];
    k.poly("plan", shape, T, [0, yc, z], last || i === 0 ? paint : RAW, [...drill(narrow ? (xw - W / 2) * 1.7 : dw * (under ? 0.62 : 0.84), dd * 0.84, last ? 0 : Math.min(14, dw * 0.1)), ...slot]);
  });
  const px = round ? dw * 0.3 : Math.min(dw / 2 - 9, fixed ? dw : xw - W / 2 - 12);
  const py = round ? dd * 0.3 : dd * 0.38;
  for (const x of [-px, px]) for (const y of [-py, py]) {
    for (let i = 0; i < n - 1; i++) k.add("cyl", [6.4, 6.4, levels[i + 1] - levels[i] - T], [x, y + yc, levels[i] + T], BRASS, { sides: 6 });
    k.add("cyl", [5.6, 5.6, 2.6], [x, y + yc, levels[n - 1] + T], ALU, { sides: 12 });
  }

  // tração
  if (!fixed) {
    if (round) for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * HALF;
      const r = Math.min(w, d) / 2 - W / 2 - 2;
      k.put(wheelId, Math.cos(a) * r, Math.sin(a) * r, axle, { yaw: -a, scale: big });
      const m = partSize("motor-25d");
      k.put("motor-25d", Math.cos(a) * (r - W / 2 - m[0] / 2), Math.sin(a) * (r - W / 2 - m[0] / 2), axle, { yaw: -a, scale: Math.min(1, (w / 250) * 0.95) });
    } else for (const y of ys) for (const s of [-1, 1]) {
      k.put(wheelId, s * xw, y, axle, { scale: big });
      const id = wheelId === "roda-tt" ? "tt-motor" : "motor-n20";
      const m = partSize(id);
      const room = xw - W / 2;
      if (id === "tt-motor") k.put(id, s * (room - m[0] / 2 - 3), y + (four ? -Math.sign(y) * 20 : 20), axle, { yaw: four && y < 0 ? 0 : Math.PI });
      else k.put(id, s * (room - m[0] / 2), y, axle, { yaw: s > 0 ? 0 : Math.PI });
    }
    if (!four && !round) k.put("roda-boba", 0, line ? -dd * 0.36 : dd * 0.34, 10, { scale: clamp(z0 / 30, 0.6, 1.4) });
  } else for (const x of [-px, px]) for (const y of [-py, py]) k.add("cyl", [16, 16, z0], [x, y, 0], DARK, { sides: 20 });

  // eletrônica: potência embaixo, controle no meio
  const freeW = px * 2 - 10;
  const freeL = dd * 0.82;
  const seat = (i: number) => levels[Math.min(i, n - 1)] + T;
  k.board(["bateria-18650", "lipo-3s"], 0, yc - dd * 0.1, seat(0) - 3, freeW, freeL);
  if (n > 2) {
    k.board(["l298n", "tb6612"], 0, yc - dd * 0.2, seat(1), freeW, freeL);
    k.board(["buzzer"], freeW * 0.32, yc + dd * 0.22, seat(1), freeW, freeL);
  }
  k.board(["arduino-uno", "esp32-devkit", "arduino-nano"], 0, yc - dd * 0.06, seat(Math.max(1, n - 2)), freeW, freeL);

  // frente
  const front = yc + dd / 2;
  if (line) {
    k.put("tcrt-5x", 0, front - 20, 10, { scale: Math.min(1.2, (w * 0.8) / 80) });
    for (const x of [-22, 22]) k.add("cyl", [5, 5, Math.max(4, z0 - 13)], [x, front - 20, 13], BRASS, { sides: 6 });
  }
  const eyeZ = Math.min(levels[n - 1] - 12, levels[n - 2] + T + 16);
  if (!line && !fixed && eyeZ > z0) {
    const s = clamp(w / 200, 1, 1.5);
    k.put("hc-sr04", 0, front - 2, eyeZ, { scale: s });
  }
  if (fixed) {
    // cabeça que olha em volta, sobre um servo
    rig.turret = pivot(0, (levels[n - 1] + T) * MM, 0);
    const head = new Kit(rig);
    head.put("sg90", 0, 0, 4);
    head.add("cyl", [14, 14, 8], [0, 0, 14], ALU, { sides: 20 });
    headBox(head, 20, headH, clamp(w * 0.42, 60, 170), paint);
    rig.turret.add(head.build());
    body.add(rig.turret);
    k.put("oled", 0, front - 3, levels[n - 1] - 20, { scale: 1.2 });
    // carenagem lateral recortada
    for (const x of [-1, 1]) k.poly("side", [[-dd * 0.32, 0], [dd * 0.32, 0], [dd * 0.24, top - z0], [-dd * 0.24, top - z0]], T, [x * (dw / 2 - 8), yc, z0 + T], RAW, [circle(Math.min(dd * 0.13, (top - z0) * 0.2), 24, 0, (top - z0) * 0.3), circle(Math.min(dd * 0.09, (top - z0) * 0.14), 24, 0, (top - z0) * 0.68)]);
  } else if (model === "claw") {
    const arm = pivot(0, (levels[0] + T + 24) * MM, (front - 26) * MM);
    claw(rig, arm, { ...paint, color: "#e3a32b" }, clamp(d * 0.36, 40, 150));
    rig.arm = arm;
    body.add(arm);
  }
  led(rig, body, px * 0.7, yc - py, levels[n - 1] + T + 3);
  body.add(k.build());
  return rig;
}

function armRobot(v: ParticipantVisual, rig: RigParts, paint: Look): RigParts {
  const { w, d } = v;
  const h = Math.max(v.h, 60);
  const base = new Kit(rig);
  const r = Math.min(w, d) / 2;
  base.poly("plan", circle(r, 56), 6, [0, 0, 0], RAW, drill(r * 1.5, r * 1.5, 20));
  base.poly("plan", circle(r * 0.8, 56), 6, [0, 0, 40], paint, drill(r * 1.1, r * 1.1, 20));
  for (let i = 0; i < 6; i++) base.add("cyl", [7, 7, 34], [Math.cos((i / 6) * 2 * Math.PI) * r * 0.7, Math.sin((i / 6) * 2 * Math.PI) * r * 0.7, 6], BRASS, { sides: 6 });
  base.put("mg996r", 0, 0, 25);
  base.board(["arduino-nano"], 0, -r * 0.45, 6, 60, 60);
  rig.body.add(base.build());

  rig.turret = pivot(0, 47 * MM, 0);
  rig.body.add(rig.turret);
  const yoke = new Kit(rig);
  yoke.poly("plan", circle(r * 0.5, 40), 5, [0, 0, 0], RAW);
  const gap = 27;
  for (const s of [-1, 1]) yoke.poly("side", [[-26, 0], [26, 0], [15, 46], [-15, 46]], T, [s * gap, 0, 5], paint, [circle(5, 14, 0, 34)]);
  yoke.put("mg996r", 0, 0, 34, { yaw: HALF });
  rig.turret.add(yoke.build());

  /** elo com duas bochechas recortadas e travessas */
  const link = (len: number, wide: number, gapX: number, look: Look) => {
    const q = new Kit(rig);
    const end = wide * 0.72;
    const outline: P2[] = [[-wide / 2, 0], [-wide * 0.42, -wide * 0.42], [0, -wide / 2], [wide * 0.42, -wide * 0.42], [wide / 2, 0], [end / 2, len], [end * 0.36, len + end * 0.36], [0, len + end / 2], [-end * 0.36, len + end * 0.36], [-end / 2, len]];
    const window: P2[] = [[-wide * 0.2, len * 0.24], [wide * 0.2, len * 0.24], [end * 0.18, len * 0.74], [-end * 0.18, len * 0.74]];
    for (const s of [-1, 1]) {
      q.poly("side", outline, T, [s * gapX, 0, 0], look, [window]);
      for (const z of [0, len]) q.add("rod", [5, 13, 13], [s * (gapX + 4), 0, z - 6.5], ALU, { sides: 18 });
    }
    for (const f of [0.18, 0.8]) q.add("rod", [gapX * 2 - T, 6, 6], [0, 0, len * f], BRASS);
    return q;
  };
  const L1 = (h - 81) * 0.5;
  const L2 = (h - 81) * 0.32;
  const wide = clamp(w * 0.17, 22, 46);
  rig.arm = pivot(0, 39 * MM, 0);
  rig.turret.add(rig.arm);
  const upper = link(L1, wide, gap - 6, paint);
  upper.put("mg996r", 0, 0, L1 - 4, { yaw: HALF });
  rig.arm.add(upper.build());
  rig.arm2 = pivot(0, L1 * MM, 0);
  rig.arm.add(rig.arm2);
  const fore = link(L2, wide * 0.82, gap, RAW);
  rig.arm2.add(fore.build());
  const wrist = pivot(0, L2 * MM, 0);
  wrist.rotation.x = -HALF;
  rig.arm2.add(wrist);
  claw(rig, wrist, paint, clamp((h - 81) * 0.18, 34, 110));
  led(rig, rig.body, r * 0.55, r * 0.3, 49);
  return rig;
}

function humanoid(v: ParticipantVisual, rig: RigParts, paint: Look): RigParts {
  const h = Math.max(v.h, 120);
  // servos no tamanho real num robô de 40 cm; daí em diante acompanham
  const s = clamp(h / 400, 0.55, 1.8);
  const w = v.w;
  const hip = h * 0.44;
  const hx = clamp(w * 0.17, 16, 80);
  const leg = (side: number) => {
    const L = pivot(side * hx * MM, hip * MM, 0);
    const q = new Kit(rig);
    const at = [-0.14, -0.5, -0.84].map((f) => hip * f);
    for (const z of at) {
      q.put("mg996r", 0, 0, z, { yaw: HALF, scale: s });
      q.add("rod", [38 * s, 15 * s, 15 * s], [0, 0, z - 4 * s], { ...ALU, color: "#d9dce0" }, { sides: 20 });
    }
    for (let i = 0; i < 2; i++) for (const k of [-1, 1]) q.poly("side", [[-11 * s, at[i + 1]], [11 * s, at[i + 1]], [9 * s, at[i]], [-9 * s, at[i]]], 3 * s, [k * 18 * s, 0, 0], i ? RAW : paint, [[[-4 * s, at[i + 1] + 20 * s], [4 * s, at[i + 1] + 20 * s], [4 * s, at[i] - 18 * s], [-4 * s, at[i] - 18 * s]]]);
    const fd = Math.min(v.d, 120 * s) * 0.95;
    q.poly("plan", deckOutline(Math.min(hx * 1.7, 62 * s), fd), 5 * s, [0, fd * 0.07, -hip], paint, drill(40 * s, fd * 0.9));
    L.add(q.build());
    return L;
  };
  rig.legL = leg(-1);
  rig.legR = leg(1);
  rig.body.add(rig.legL, rig.legR);

  const torso = new Kit(rig);
  const tw = w * 0.56;
  const td = Math.min(v.d * 0.6, 96 * s);
  const t0 = hip + 4;
  const t1 = h * 0.8;
  torso.poly("plan", deckOutline(tw, td), T, [0, 0, t0], RAW);
  torso.poly("plan", deckOutline(tw * 1.1, td), T, [0, 0, t1 - T], paint);
  torso.poly("front", [[-tw * 0.4, 0], [tw * 0.4, 0], [tw * 0.55, (t1 - t0) * 0.82], [tw * 0.42, t1 - t0 - T], [-tw * 0.42, t1 - t0 - T], [-tw * 0.55, (t1 - t0) * 0.82]], T, [0, -td / 2 + T, t0], paint, drill(tw * 0.7, 10).map((c) => c.map(([x, y]) => [x, y + (t1 - t0) * 0.5] as P2)));
  for (const x of [-1, 1]) torso.add("cyl", [6.4, 6.4, t1 - t0 - T * 2], [x * tw * 0.38, td * 0.32, t0 + T], BRASS, { sides: 6 });
  // a placa controladora fica à mostra no peito
  const chest = ["arduino-uno", "esp32-devkit", "arduino-nano"].find((i) => partSize(i)[0] <= tw * 0.8 && partSize(i)[1] <= t1 - t0 - 10) ?? "arduino-nano";
  torso.put(chest, 0, td * 0.12, (t0 + t1) / 2, { pitch: HALF });
  torso.put("lipo-3s", 0, -td * 0.14, (t0 + t1) / 2, { pitch: HALF, scale: Math.min(1, (t1 - t0 - 12) / 72, (tw * 0.8) / 35) });
  // cabeça: ultrassom como olhos, numa caixa aberta de compensado
  const hs = clamp(tw * 0.62, 50 * Math.min(1, s), 130);
  torso.add("cyl", [13 * s, 13 * s, h * 0.05], [0, 0, t1], ALU, { sides: 20 });
  const hz = t1 + h * 0.04;
  const hh = h - hz - 8;
  headBox(torso, hz, hh, hs, paint);
  rig.body.add(torso.build());
  led(rig, rig.body, hs * 0.3, 0, hz + hh + T + 2);

  const arm = (side: number) => {
    const A = pivot(side * (tw * 0.55 + 15 * s) * MM, (t1 - 16 * s) * MM, 0);
    const q = new Kit(rig);
    const len = h * 0.3;
    q.put("mg996r", 0, 0, -6 * s, { scale: s * 0.92 });
    q.put("sg90", 0, 0, -len * 0.52, { yaw: HALF, scale: s * 1.1 });
    for (const k of [-1, 1]) q.poly("side", [[-10 * s, -len * 0.52], [10 * s, -len * 0.52], [8 * s, 0], [-8 * s, 0]], 3 * s, [k * 12 * s, 0, 0], paint, [circle(4 * s, 12, 0, -len * 0.27)]);
    q.poly("side", [[-8 * s, -len * 0.5], [8 * s, -len * 0.5], [6 * s, -len * 0.84], [13 * s, -len], [5 * s, -len * 0.97], [0, -len * 0.89], [-5 * s, -len * 0.97], [-13 * s, -len], [-6 * s, -len * 0.84]], 4 * s, [0, 0, 0], RAW);
    A.add(q.build());
    return A;
  };
  rig.armL = arm(-1);
  rig.armR = arm(1);
  rig.body.add(rig.armL, rig.armR);
  return rig;
}
