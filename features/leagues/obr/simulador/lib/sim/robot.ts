/**
 * Física do robô: tração diferencial com motores que demoram a responder,
 * peso nas rampas, colisões e garra. Passo fixo; sem relógio nem sorteio aqui.
 * É um modelo simples: não há derrapagem, folga nem bateria.
 */
import type { RobotSensor, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotWheels, topSpeed, toWorld, type RobotPose } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { COLORS } from "../lang/api";
import { DARKNESS } from "./surface";
import { VICTIM_RADIUS, VOID, type Solid, type Surface, type Victim, type World } from "./world";

export type Rng = () => number;
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type StepEvent = { kind: "fell" } | { kind: "seesaw"; id: string } | { kind: "touch"; solid: Solid };

const DEG = Math.PI / 180;

export class Robot {
  pose: RobotPose & { z: number; pitch: number } = { x: 0, y: 0, z: 0, angle: 0, pitch: 0 };
  /** potência pedida, −100 a 100 */
  power: [number, number] = [0, 0];
  /** velocidade das rodas, mm/s */
  speed: [number, number] = [0, 0];
  /** distância rodada, para girar as rodas no desenho */
  rolled = 0;
  /** giro acumulado (não volta a zero em 360°) */
  heading = 0;
  gyroZero = 0;
  claw = { open: true, up: false };
  held: Victim | null = null;
  readonly sensors: { line: RobotSensor[]; color: RobotSensor[]; distance: RobotSensor[]; touch: RobotSensor[]; gyro: boolean };
  /** corpo e rodas, sem garra nem sensores */
  private box: { minX: number; maxX: number; minY: number; maxY: number };
  private height: number;
  private vmax: number;
  private axle: number;
  private reach: number;

  constructor(readonly spec: RobotSpec, private world: World, private noise = 0, private rng: Rng = () => 0.5) {
    const { chassis: c, drive } = spec;
    const by = (k: RobotSensor["kind"]) => spec.sensors.filter((s) => s.kind === k);
    this.sensors = { line: by("line"), color: by("color"), distance: by("distance"), touch: by("touch"), gyro: by("gyro").length > 0 };
    const wheels = robotWheels(spec);
    const hx = Math.max(c.width / 2, ...wheels.map((w) => Math.abs(w.x) + drive.wheelWidth / 2));
    const hy = wheels.map((w) => [w.y - drive.wheelDiameter / 2, w.y + drive.wheelDiameter / 2]).flat();
    this.box = { minX: -hx, maxX: hx, minY: Math.min(-c.length / 2, ...hy), maxY: Math.max(c.length / 2, ...hy) };
    this.height = Math.max(c.clearance + c.height, drive.wheelDiameter);
    this.vmax = topSpeed(spec);
    this.axle = drive.kind === "static" ? 0 : drive.axleY;
    this.reach = drive.kind === "two-wheel" ? Math.max(25, Math.abs((drive.casterY ?? 50) - drive.axleY) / 2) : Math.max(25, drive.wheelBase / 2);
  }

  place(pose: RobotPose & { z: number; pitch?: number }) {
    this.pose = { pitch: 0, ...pose };
    this.power = [0, 0];
    this.speed = [0, 0];
    this.heading = 0;
    this.gyroZero = 0;
    this.claw = { open: true, up: false };
    if (this.held) {
      this.held.held = false;
      this.held = null;
    }
  }

  private point(x: number, y: number) {
    return toWorld(this.pose, { x, y });
  }
  /**
   * Altura do chão a `y` mm do centro, andando pela superfície: acompanha a
   * rampa que começa à frente e para na beira de um ladrilho elevado.
   */
  private ground(y: number, from: RobotPose & { z: number } = this.pose) {
    let z = from.z;
    const n = Math.ceil(Math.abs(y) / 12);
    for (let i = 1; i <= n; i++) {
      const p = toWorld(from, { x: 0, y: (y * i) / n });
      const h = this.world.surface(p.x, p.y, z).z;
      if (h < z - 25) break;
      z = h;
    }
    return z;
  }

  step(dt: number): StepEvent[] {
    const { world, pose, spec } = this;
    const events: StepEvent[] = [];
    const here = world.surface(pose.x, pose.y, pose.z);
    const slope = Math.sin(pose.pitch * DEG);
    const bump = [-1, 1].some((s) => world.onBump(here, ...pair(this.point((s * spec.drive.trackWidth) / 2, this.axle))));
    const k = 1 - Math.exp(-(dt * 1000) / Math.max(1, spec.motors.responseMs));
    for (const i of [0, 1] as const) {
      const p = this.power[i] / 100;
      let want = p * this.vmax;
      // na subida sobra menos força; na descida o peso empurra. Parado, a redução segura o robô.
      if (p !== 0) want -= slope * this.vmax * 0.35;
      if (p > 0) want = Math.max(0, want);
      if (bump) want *= 0.65;
      this.speed[i] += (want - this.speed[i]) * k;
    }
    const v = (this.speed[0] + this.speed[1]) / 2;
    const w = spec.drive.kind === "static" ? 0 : ((this.speed[0] - this.speed[1]) / spec.drive.trackWidth) * dt;
    this.rolled += v * dt;

    // o robô gira em torno do eixo das rodas, não do centro do corpo
    const move = (dist: number, turn: number): RobotPose & { z: number } => {
      const ax = this.point(0, this.axle);
      const a1 = pose.angle + turn / DEG;
      const mid = (pose.angle + turn / DEG / 2) * DEG;
      const flat = dist * Math.cos(pose.pitch * DEG);
      const nx = ax.x - Math.sin(mid) * flat;
      const ny = ax.y + Math.cos(mid) * flat;
      return { x: nx + Math.sin(a1 * DEG) * this.axle, y: ny - Math.cos(a1 * DEG) * this.axle, z: pose.z, angle: a1 };
    };

    let next = move(v * dt, w);
    let solid = this.blocked(next);
    if (solid) {
      if (solid !== true) events.push({ kind: "touch", solid });
      // encostado: ainda pode girar ou deslizar em uma das direções
      const spin = move(0, w);
      const go = move(v * dt, 0);
      if (!this.blocked(spin)) next = spin;
      else if (!this.blocked(go)) next = go;
      else next = move(0, 0);
      const f = Math.hypot(next.x - pose.x, next.y - pose.y) < 1e-6 ? 0.5 : 1;
      this.speed = [this.speed[0] * f, this.speed[1] * f];
      solid = null;
    }
    this.heading += next.angle - pose.angle;
    pose.x = next.x;
    pose.y = next.y;
    pose.angle = ((next.angle % 360) + 360) % 360;

    const s = world.surface(pose.x, pose.y, pose.z);
    if (s.z < pose.z - 25 && !(s.cell && s.cell === here.cell)) events.push({ kind: "fell" });
    if (s.cell?.seesaw && !world.flipped.has(s.cell.id)) this.tip(s, events);
    this.settle();
    this.push();
    if (this.held) {
      const p = this.grip();
      Object.assign(this.held, { x: p.x, y: p.y, z: pose.z + (this.claw.up ? 80 : 8) });
    }
    return events;
  }

  /** a gangorra tomba quando o centro do robô passa do eixo para o lado alto */
  private tip(s: Surface, events: StepEvent[]) {
    const c = s.cell!;
    if (s.z > c.base + c.rise / 2) {
      this.world.flipped.add(c.id);
      events.push({ kind: "seesaw", id: c.id });
    }
  }

  /** altura e inclinação pelo chão sob os dois apoios */
  private settle() {
    const { world, pose } = this;
    const z = world.surface(pose.x, pose.y, pose.z).z;
    const at = (y: number) => {
      const p = this.point(0, y);
      const h = world.surface(p.x, p.y, pose.z, 14 + this.reach * 0.6).z;
      // apoio no vazio: a outra ponta segura
      return Math.abs(h - z) > this.reach * 0.7 ? z : h;
    };
    const a = at(this.axle + this.reach);
    const b = at(this.axle - this.reach);
    pose.z = z;
    pose.pitch = Math.atan2(a - b, 2 * this.reach) / DEG;
  }

  private blocked(p: RobotPose & { z: number }): Solid | true | null {
    const hit = this.world.collide(p, this.box, this.spec.chassis.clearance, this.height);
    if (hit) return hit;
    // quina de uma placa mais alta: o lado de uma rampa ou uma ponte baixa
    const y = this.speed[0] + this.speed[1] >= 0 ? this.box.maxY : this.box.minY;
    const end = toWorld(p, { x: 0, y });
    return this.world.deckBlocks(end.x, end.y, this.ground(y, p), this.height) ? true : null;
  }

  /** empurra as vítimas que o corpo encosta, sem passar das paredes */
  private push() {
    const { world, pose } = this;
    if (!world.inRoom(pose.x, pose.y)) return;
    const a = pose.angle * DEG;
    const r = VICTIM_RADIUS;
    for (const v of world.victims) {
      if (v.held) continue;
      const dx = v.x - pose.x;
      const dy = v.y - pose.y;
      const lx = -dx * Math.cos(a) - dy * Math.sin(a);
      const ly = -dx * Math.sin(a) + dy * Math.cos(a);
      const out = [lx - (this.box.minX - r), this.box.maxX + r - lx, ly - (this.box.minY - r), this.box.maxY + r - ly];
      const m = Math.min(...out);
      if (m <= 0) continue;
      const i = out.indexOf(m);
      const p = this.point(lx + [-m, m, 0, 0][i], ly + [0, 0, -m, m][i]);
      const { x, y, w, d } = world.room;
      v.x = Math.max(x + r, Math.min(x + w - r, p.x));
      v.y = Math.max(y + r, Math.min(y + d - r, p.y));
      // empurrada para fora da área, deixa de contar
      if (v.zone && world.zoneAt(v.x, v.y) !== v.zone) v.zone = null;
    }
  }

  /* ------------------------------ sensores ------------------------------ */

  /** leitura para mostrar na tela, sem ruído e sem mexer no sorteio */
  withoutNoise<T>(f: () => T): T {
    const n = this.noise;
    this.noise = 0;
    const v = f();
    this.noise = n;
    return v;
  }

  private jitter(amount: number) {
    return this.noise ? (this.rng() + this.rng() - 1) * amount * this.noise : 0;
  }

  /** pontos sob a área lida pelo sensor */
  private spot(s: RobotSensor) {
    const r = s.spot / 2;
    const z = this.ground(s.y);
    return [
      [0, 0],
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
      [0.45, 0.45],
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
    ].map(([dx, dy]) => {
      const p = this.point(s.x + dx * r, s.y + dy * r);
      return this.world.color(p.x, p.y, z);
    });
  }

  /** escuridão de 0 a 100; sem chão embaixo, nada reflete */
  line(i: number) {
    const s = this.sensors.line[i];
    const cs = this.spot(s);
    const v = cs.reduce((n, c) => n + (c === VOID ? 100 : DARKNESS[c]), 0) / cs.length;
    return Math.round(Math.max(0, Math.min(100, v + this.jitter(12))));
  }

  color(i: number) {
    const cs = this.spot(this.sensors.color[i]).map((c) => (c === VOID ? COLORS.PRETO : c));
    // com ruído, às vezes lê um ponto só, como na borda de uma marcação
    if (this.noise && this.rng() < 0.03 * this.noise) return cs[Math.floor(this.rng() * cs.length)];
    const count = [0, 0, 0, 0, 0];
    cs.forEach((c) => count[c]++);
    return count.indexOf(Math.max(...count));
  }

  /** cm até o objeto mais próximo dentro do feixe */
  distance(i: number) {
    const s = this.sensors.distance[i];
    const p = this.point(s.x, s.y);
    const z = this.pose.z + s.z;
    let d = s.range as number;
    for (const off of [-s.fov / 2, 0, s.fov / 2]) {
      const a = (this.pose.angle + s.angle + off) * DEG;
      d = Math.min(d, this.world.raycast(p.x, p.y, z, -Math.sin(a), Math.cos(a), s.range));
    }
    return Math.max(0, Math.min(s.range, d + (d < s.range ? this.jitter(8) : 0))) / 10;
  }

  touch(i: number) {
    const s = this.sensors.touch[i];
    const p = this.point(s.x, s.y);
    const a = (this.pose.angle + s.angle) * DEG;
    return this.world.raycast(p.x, p.y, this.pose.z + s.z, -Math.sin(a), Math.cos(a), 25) < 20;
  }

  gyro() {
    return this.heading - this.gyroZero;
  }

  /* -------------------------------- garra ------------------------------- */

  /** onde a garra segura */
  private grip() {
    const g = this.spec.gripper!;
    return this.point(0, g.y + g.reach * 0.7);
  }

  setClaw(open: boolean) {
    const { world } = this;
    const g = this.spec.gripper!;
    if (open && this.held) {
      const v = this.held;
      const p = this.grip();
      const zone = world.zoneAt(p.x, p.y);
      this.held = null;
      v.held = false;
      // no Nível 2 a barreira tem 6 cm: só entra na área quem vem por cima
      const over = this.claw.up || world.project.level === 1;
      const { x, y, w, d } = world.room;
      const r = VICTIM_RADIUS;
      const spot = zone && !over ? this.point(0, g.y) : p;
      v.x = Math.max(x + r, Math.min(x + w - r, spot.x));
      v.y = Math.max(y + r, Math.min(y + d - r, spot.y));
      v.z = world.room.z;
      v.zone = world.zoneAt(v.x, v.y);
    }
    if (!open && this.claw.open && !this.claw.up && !this.held) {
      const near = world.victims
        .filter((v) => !v.held && !v.zone)
        .map((v) => {
          const a = this.pose.angle * DEG;
          const dx = v.x - this.pose.x;
          const dy = v.y - this.pose.y;
          return { v, x: -dx * Math.cos(a) - dy * Math.sin(a), y: -dx * Math.sin(a) + dy * Math.cos(a) };
        })
        .filter((c) => Math.abs(c.x) <= g.opening / 2 && c.y >= g.y && c.y <= g.y + g.reach + 10)
        .sort((a, b) => a.y - b.y)[0];
      if (near) {
        near.v.held = true;
        this.held = near.v;
      }
    }
    this.claw.open = open;
  }
}

const pair = (p: { x: number; y: number }): [number, number] => [p.x, p.y];
