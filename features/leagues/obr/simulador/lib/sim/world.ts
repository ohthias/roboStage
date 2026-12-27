/**
 * Mundo do simulador: a arena com alturas, bordas, paredes, vítimas e o que há
 * no chão. Sai da mesma `arenaToStage` do 3D, então o robô esbarra no que a
 * pessoa vê e cai onde o tablado acaba. Coordenadas e alturas em mm: 0 é a face
 * de cima do tablado e o chão do ginásio fica em −`BOARD_MM`.
 */
import { arenaToStage, BOARD_MM, deckId, SEESAW_RISE_MM, type ArenaStage, type Ride } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { arenaGraph, DECK_MM, isRamp, placedKey, rampSide, STEP_MM, type Placed } from "@/features/quickbrick/arena-builder/lib/elevation";
import { cornerTriangle, doorStrip, roomH, roomW, VICTIM_R } from "@/features/quickbrick/arena-builder/lib/rescue";
import { HAZARD_SPOTS } from "@/features/quickbrick/arena-builder/lib/tiles";
import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import type { Corner, Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotPose } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { COLORS } from "../lang/api";
import { SIDE, tileColor, tileImage } from "./surface";

/** degrau que as rodas vencem (o manual admite desnível de 3 mm; a folga cobre o passo na rampa) */
const CLIMB = 14;
export const VOID = -1;
/** gravidade, mm/s² */
export const GRAVITY = 9810;
/** vítima rolando: perde velocidade no piso, devolve metade na batida */
const ROLL_DRAG = 260;
const BOUNCE = 0.5;
/** abaixo disso a vítima não vence a barreira de 5 mm do Nível 1 */
const HOP_SPEED = 70;

export interface Solid {
  kind: "obstacle" | "wall" | "pillar" | "barrier" | "passage";
  x: number;
  y: number;
  /** meia largura e meia profundidade */
  hw: number;
  hd: number;
  cos: number;
  sin: number;
  z0: number;
  z1: number;
  /** peça solta (obstáculo ou passagem): as partes com o mesmo nome andam juntas */
  loose?: string;
}

export interface Cell {
  at: Placed;
  img: Uint8Array;
  base: number;
  /** lado alto (rampa, ou gangorra antes de tombar) e quanto sobe */
  high: number;
  rise: number;
  id: string;
  seesaw: boolean;
}

export interface Surface {
  z: number;
  cell: Cell | null;
  room: boolean;
  /** falso no chão do ginásio, fora da arena */
  board: boolean;
}

export interface Victim {
  id: string;
  kind: "alive" | "dead";
  x: number;
  y: number;
  z: number;
  /** velocidade rolando, mm/s */
  vx: number;
  vy: number;
  held: boolean;
  /** área onde está */
  zone: "green" | "red" | null;
}

export const VICTIM_RADIUS = VICTIM_R * 10;
const BUMP_MM = SPECS.bump.maxHeightCm * 10;

export class World {
  readonly ride: Ride | null;
  readonly width: number;
  readonly depth: number;
  readonly solids: Solid[];
  readonly hasRoom: boolean;
  readonly room: { x: number; y: number; z: number; w: number; d: number };
  readonly project: Project;
  /** gangorras: 1 = na posição de partida, −1 = tombada */
  tilts = new Map<string, number>();
  /** quanto cada peça solta já saiu do lugar */
  moved = new Map<string, { dx: number; dy: number }>();
  victims: Victim[] = [];
  private platforms: ArenaStage["platforms"];
  private cells = new Map<number, Cell[]>();
  private origin: { col: number; row: number };

  constructor(p: Project) {
    this.project = p;
    const stage = arenaToStage(p);
    const g = arenaGraph(p);
    this.ride = stage.ride;
    this.width = stage.spec.stage.width;
    this.depth = stage.spec.stage.depth;
    this.hasRoom = stage.hasRoom;
    this.room = { ...stage.room, w: roomW(p.rescue) * 10, d: roomH(p.rescue) * 10 };
    this.origin = stage.origin;
    this.platforms = stage.platforms;

    for (const at of g.all) {
      const base = g.base.get(placedKey(at))! * STEP_MM;
      const id = deckId(at);
      const seesaw = at.tile.hazards.includes("seesaw");
      // a gangorra espera com o lado de chegada no chão, como em `arenaToStage`
      const top = seesaw ? stage.decks.find((d) => d.id === id)?.top : undefined;
      const high = top ? [0, 1, 2, 3].find((s) => top[s] > base && top[(s + 1) % 4] > base)! : rampSide(at.tile);
      const cell: Cell = { at, img: tileImage(at.tile), base, high, rise: seesaw ? SEESAW_RISE_MM : isRamp(at.tile) ? STEP_MM : 0, id, seesaw };
      const k = this.key(at.x, at.y);
      this.cells.set(k, [...(this.cells.get(k) ?? []), cell]);
    }

    this.solids = stage.spec.objects.flatMap((o): Solid[] => {
      const a = (o.rot * Math.PI) / 180;
      const box = (kind: Solid["kind"], dx = 0, w = o.w, z0 = o.z, h = o.h): Solid => ({
        kind,
        x: o.x + dx * Math.cos(a),
        y: o.y + dx * Math.sin(a),
        hw: w / 2,
        hd: o.d / 2,
        cos: Math.cos(a),
        sin: Math.sin(a),
        z0,
        z1: z0 + h,
        ...(kind === "obstacle" || kind === "passage" ? { loose: o.id } : {}),
      });
      if (o.name === "Obstáculo") return [box("obstacle")];
      if (o.name === "Pilar") return [box("pillar")];
      if (o.name === "Parede da sala") return [box("wall")];
      if (o.name.startsWith("Barreira")) return [box("barrier")];
      if (o.name === "Passagem") {
        // dois lados e a travessa de cima
        const t = o.thickness;
        const off = (o.w - t) / 2;
        return [box("passage", -off, t), box("passage", off, t), box("passage", 0, o.w, o.z + o.h - t, t)];
      }
      return [];
    });
    this.reset();
  }

  reset() {
    this.restore();
    this.victims = this.hasRoom
      ? this.project.rescue.victims.map((v) => ({ id: v.id, kind: v.kind, x: this.room.x + v.x * 10, y: this.room.y + v.y * 10, z: this.room.z, vx: 0, vy: 0, held: false, zone: null }))
      : [];
  }

  /** depois de uma falha: gangorras e peças soltas voltam ao lugar; as vítimas ficam onde estão */
  restore() {
    this.tilts.clear();
    for (const s of this.solids) {
      const m = s.loose && this.moved.get(s.loose);
      if (m) {
        s.x -= m.dx;
        s.y -= m.dy;
      }
    }
    this.moved.clear();
  }

  /** o robô empurrou uma peça solta; devolve quanto ela já andou */
  shove(id: string, dx: number, dy: number): number {
    for (const s of this.solids)
      if (s.loose === id) {
        s.x += dx;
        s.y += dy;
      }
    const m = this.moved.get(id) ?? { dx: 0, dy: 0 };
    this.moved.set(id, { dx: m.dx + dx, dy: m.dy + dy });
    return Math.hypot(m.dx + dx, m.dy + dy);
  }

  /** gira a gangorra em direção ao lado mais pesado; `push` de −1 a 1 */
  swing(id: string, push: number, dt: number) {
    const t = this.tilts.get(id) ?? 1;
    // tomba em cerca de um terço de segundo
    const next = Math.max(-1, Math.min(1, t - push * 6 * dt));
    this.tilts.set(id, next);
    return { before: t, after: next };
  }

  private key(cx: number, cy: number) {
    return cy * 1000 + cx;
  }

  /** ladrilhos na posição do ponto, do mais baixo ao mais alto */
  private at(x: number, y: number) {
    return this.cells.get(this.key(Math.floor(x / SIDE) + this.origin.col, Math.floor(y / SIDE) + this.origin.row));
  }

  private height(c: Cell, x: number, y: number) {
    if (!c.rise) return c.base;
    const u = (((x % SIDE) + SIDE) % SIDE) / SIDE;
    const v = (((y % SIDE) + SIDE) % SIDE) / SIDE;
    // 0 no lado baixo, 1 no lado alto
    const up = [1 - v, u, v, 1 - u][c.high];
    if (!c.seesaw) return c.base + c.rise * up;
    return c.base + c.rise * (0.5 + (up - 0.5) * (this.tilts.get(c.id) ?? 1));
  }

  /** o ponto está sobre um tablado (ou sobre a sala) que fica no chão? */
  private onBoard(x: number, y: number) {
    return this.platforms.some((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.d);
  }

  /** de que lado do eixo da gangorra o ponto está: −1 (lado baixo) a 1 (lado alto) */
  seesawArm(c: Cell, x: number, y: number) {
    const u = (((x % SIDE) + SIDE) % SIDE) / SIDE;
    const v = (((y % SIDE) + SIDE) % SIDE) / SIDE;
    return 2 * [1 - v, u, v, 1 - u][c.high] - 1;
  }

  inRoom(x: number, y: number) {
    const r = this.room;
    return this.hasRoom && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.d;
  }

  /** piso mais alto que alcança quem está na altura `z` */
  surface(x: number, y: number, z: number, climb = CLIMB): Surface {
    const board = this.onBoard(x, y);
    let best: Surface = { z: board && z + climb >= 0 ? 0 : -BOARD_MM, cell: null, room: false, board };
    if (this.inRoom(x, y) && this.room.z <= z + climb) best = { z: this.room.z, cell: null, room: true, board: true };
    for (const c of this.at(x, y) ?? []) {
      const h = this.height(c, x, y);
      if (h <= z + climb && (h > best.z || (h === best.z && !best.room))) best = { z: h, cell: c, room: false, board: true };
    }
    return best;
  }

  /** a placa de um ladrilho atravessa o espaço de um robô com esta altura? */
  deckBlocks(x: number, y: number, z: number, robotH: number) {
    const hit = (top: number) => top > z + CLIMB && top - DECK_MM < z + robotH;
    return (this.at(x, y) ?? []).some((c) => hit(this.height(c, x, y))) || (this.inRoom(x, y) && hit(this.room.z));
  }

  /** cor no chão sob um sensor preso ao robô; `VOID` = não há chão perto */
  color(x: number, y: number, z: number): number {
    const s = this.surface(x, y, z);
    if (z - s.z > 25) return VOID;
    if (s.cell) return tileColor(s.cell.at.tile, s.cell.img, ((x % SIDE) + SIDE) % SIDE, ((y % SIDE) + SIDE) % SIDE);
    if (s.room) {
      const r = this.project.rescue;
      const cx = (x - this.room.x) / 10;
      const cy = (y - this.room.y) / 10;
      const strip = (d: typeof r.entrance) => {
        const q = doorStrip(r, d);
        return cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.h;
      };
      if (strip(r.entrance)) return COLORS.PRATA;
      if (strip(r.exit)) return COLORS.PRETO;
      const zone = this.zoneAt(x, y);
      if (zone) return zone === "green" ? COLORS.VERDE : COLORS.VERMELHO;
    }
    return COLORS.BRANCO;
  }

  zoneAt(x: number, y: number): "green" | "red" | null {
    if (!this.inRoom(x, y)) return null;
    const r = this.project.rescue;
    const inside = (c: Corner) => {
      const [kx, ky] = cornerTriangle(r, c).corner;
      return Math.abs((x - this.room.x) / 10 - kx) + Math.abs((y - this.room.y) / 10 - ky) <= 30;
    };
    return inside(r.green) ? "green" : inside(r.red) ? "red" : null;
  }

  /** relevo da lombada no ponto, mm: duas faixas com as bordas suavizadas pelo raio da roda */
  bump(s: Surface, x: number, y: number) {
    const t = s.cell?.at.tile;
    if (!t?.hazards.includes("bump")) return 0;
    const b = HAZARD_SPOTS[t.shape]?.bump;
    if (!b) return 0;
    const u = (((x % SIDE) + SIDE) % SIDE) / 10;
    const v = (((y % SIDE) + SIDE) % SIDE) / 10;
    const [px, py] = t.rot === 1 ? [v, 30 - u] : t.rot === 2 ? [30 - u, 30 - v] : t.rot === 3 ? [30 - v, u] : [u, v];
    const a = (b.a * Math.PI) / 180;
    const along = Math.abs((px - b.x) * Math.cos(a) + (py - b.y) * Math.sin(a));
    const across = -(px - b.x) * Math.sin(a) + (py - b.y) * Math.cos(a) - (b.off ?? 0);
    if (Math.abs(across) > b.len / 2) return 0;
    return BUMP_MM * Math.max(0, Math.min(1, (4.6 - along) / 2));
  }

  /* ------------------------------ vítimas ------------------------------ */

  /** esferas rolam, batem nas paredes e umas nas outras */
  rollVictims(dt: number) {
    const free = this.victims.filter((v) => !v.held);
    for (const v of free) {
      const speed = Math.hypot(v.vx, v.vy);
      if (speed < 1) continue;
      const slow = Math.max(0, speed - ROLL_DRAG * dt) / speed;
      v.vx *= slow;
      v.vy *= slow;
      this.moveVictim(v, v.x + v.vx * dt, v.y + v.vy * dt);
    }
    for (let i = 0; i < free.length; i++)
      for (let j = i + 1; j < free.length; j++) {
        const [a, b] = [free[i], free[j]];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d >= 2 * VICTIM_RADIUS || d < 1e-6) continue;
        const [nx, ny] = [(b.x - a.x) / d, (b.y - a.y) / d];
        const gap = (2 * VICTIM_RADIUS - d) / 2;
        this.moveVictim(a, a.x - nx * gap, a.y - ny * gap);
        this.moveVictim(b, b.x + nx * gap, b.y + ny * gap);
        // massas iguais: trocam a velocidade na linha do choque
        const dv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (dv <= 0) continue;
        a.vx -= dv * nx;
        a.vy -= dv * ny;
        b.vx += dv * nx;
        b.vy += dv * ny;
      }
  }

  /** leva a vítima até o ponto, parando nas paredes e nas barreiras das áreas */
  moveVictim(v: Victim, x: number, y: number) {
    const { room } = this;
    const r = VICTIM_RADIUS;
    const nx = Math.max(room.x + r, Math.min(room.x + room.w - r, x));
    const ny = Math.max(room.y + r, Math.min(room.y + room.d - r, y));
    if (nx !== x) v.vx *= -BOUNCE;
    if (ny !== y) v.vy *= -BOUNCE;
    const to = this.zoneAt(nx, ny);
    if (to !== this.zoneAt(v.x, v.y)) {
      // a barreira do Nível 2 tem 6 cm; a do Nível 1, 5 mm, cede a quem chega com velocidade
      if (this.project.level === 2 || Math.hypot(v.vx, v.vy) < HOP_SPEED) {
        v.vx *= -BOUNCE;
        v.vy *= -BOUNCE;
        return;
      }
      v.zone = to;
    }
    v.x = nx;
    v.y = ny;
  }

  /** distância até o primeiro sólido na direção (dx, dy); `max` se não houver */
  raycast(x: number, y: number, z: number, dx: number, dy: number, max: number) {
    let best = max;
    for (const s of this.solids) {
      if (z < s.z0 || z > s.z1) continue;
      const ox = x - s.x;
      const oy = y - s.y;
      if (Math.hypot(ox, oy) - s.hw - s.hd > best) continue;
      // para o eixo da caixa
      const lx = ox * s.cos + oy * s.sin;
      const ly = -ox * s.sin + oy * s.cos;
      const vx = dx * s.cos + dy * s.sin;
      const vy = -dx * s.sin + dy * s.cos;
      let t0 = 0;
      let t1 = best;
      for (const [p, v, h] of [
        [lx, vx, s.hw],
        [ly, vy, s.hd],
      ]) {
        if (Math.abs(v) < 1e-9) {
          if (Math.abs(p) > h) t1 = -1;
          continue;
        }
        const a = (-h - p) / v;
        const b = (h - p) / v;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1) best = Math.min(best, t0);
    }
    for (const v of this.victims) {
      if (v.held || z < v.z || z > v.z + 2 * VICTIM_RADIUS) continue;
      const ox = v.x - x;
      const oy = v.y - y;
      const along = ox * dx + oy * dy;
      const off2 = ox * ox + oy * oy - along * along;
      const r2 = VICTIM_RADIUS ** 2 - (z - v.z - VICTIM_RADIUS) ** 2;
      if (along > 0 && off2 < r2) best = Math.min(best, Math.max(0, along - Math.sqrt(r2 - off2)));
    }
    return best;
  }

  /** primeiro sólido que toca o retângulo do robô */
  collide(pose: RobotPose & { z: number }, box: { minX: number; maxX: number; minY: number; maxY: number }, clearance: number, height: number): Solid | null {
    const a = (pose.angle * Math.PI) / 180;
    // direita e frente do robô no palco
    const rx = -Math.cos(a);
    const ry = -Math.sin(a);
    const fx = -Math.sin(a);
    const fy = Math.cos(a);
    const mx = (box.minX + box.maxX) / 2;
    const my = (box.minY + box.maxY) / 2;
    const cx = pose.x + rx * mx + fx * my;
    const cy = pose.y + ry * mx + fy * my;
    const hw = (box.maxX - box.minX) / 2;
    const hd = (box.maxY - box.minY) / 2;
    const reach = Math.hypot(hw, hd);
    for (const s of this.solids) {
      if (s.z1 <= pose.z + clearance || s.z0 >= pose.z + height) continue;
      const dx = s.x - cx;
      const dy = s.y - cy;
      if (Math.hypot(dx, dy) > reach + Math.hypot(s.hw, s.hd)) continue;
      // eixos separadores: dois do robô e dois do sólido
      const sep = (ax: number, ay: number) =>
        Math.abs(dx * ax + dy * ay) >
        hw * Math.abs(rx * ax + ry * ay) + hd * Math.abs(fx * ax + fy * ay) + s.hw * Math.abs(s.cos * ax + s.sin * ay) + s.hd * Math.abs(-s.sin * ax + s.cos * ay);
      if (sep(rx, ry) || sep(fx, fy) || sep(s.cos, s.sin) || sep(-s.sin, s.cos)) continue;
      // pilar que segura a própria rampa ou ponte em que o robô está
      if (s.kind === "pillar" && this.surface(s.x, s.y, pose.z, CLIMB + 0.5 * Math.hypot(dx, dy)).z >= s.z1 - 1) continue;
      return s;
    }
    return null;
  }
}
