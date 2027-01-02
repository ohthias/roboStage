/**
 * Física do robô: tração diferencial com motores que demoram a responder, força
 * e peso nas rampas, aderência dos pneus, apoio de cada roda (e queda, quando
 * falta apoio), colisões e garra. Passo fixo, sem relógio próprio. É um modelo
 * simples: não há folga, bateria nem deslize lateral.
 */
import type { RobotSensor, RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { partMasses } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { climbForce, robotBalance, robotSupports, robotWheels, topSpeed, toWorld, type RobotPose, type Support } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { COLORS } from "../lang/api";
import { DARKNESS } from "./surface";
import { blank, CAMERA_H, CAMERA_W, SEEN, type CameraImage } from "./camera";
import { GRAVITY, VICTIM_RADIUS, VOID, type Solid, type Victim, type World } from "./world";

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

export type StepEvent = { kind: "fell"; from: "board" | "deck" } | { kind: "shove"; what: "obstacle" | "passage"; distance: number };

export interface Pose3 extends RobotPose {
  z: number;
  /** frente para cima, graus */
  pitch: number;
  /** lado direito para cima, graus */
  roll: number;
}

const DEG = Math.PI / 180;
/** apoio mais baixo que isso em relação ao plano do robô está no ar */
const HANG = 22;
/** quanto do deslocamento do robô passa para a peça que ele empurra */
const SHOVE = 0.6;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/**
 * O peso cai fora dos apoios? Devolve a direção da queda (x à direita, y à
 * frente) ou `null` se o robô está firme.
 */
export function tipDirection(supports: { x: number; y: number }[], com: { x: number; y: number }): { x: number; y: number } | null {
  if (!supports.length) return { x: 0, y: 0 };
  const angles = supports.map((s) => Math.atan2(s.y - com.y, s.x - com.x)).sort((a, b) => a - b);
  let gap = 0;
  let middle = 0;
  angles.forEach((a, i) => {
    const next = angles[(i + 1) % angles.length] + (i === angles.length - 1 ? 2 * Math.PI : 0);
    if (next - a <= gap) return;
    gap = next - a;
    middle = a + gap / 2;
  });
  // mais de meia-volta sem apoio: nada segura daquele lado
  return gap > Math.PI + 0.02 ? { x: Math.cos(middle), y: Math.sin(middle) } : null;
}

export class Robot {
  pose: Pose3 = { x: 0, y: 0, z: 0, angle: 0, pitch: 0, roll: 0 };
  /** potência pedida, −100 a 100 */
  power: [number, number] = [0, 0];
  /** velocidade das rodas, mm/s */
  speed: [number, number] = [0, 0];
  /** velocidade do robô sobre cada roda; menor que a da roda quando ela patina */
  track: [number, number] = [0, 0];
  /** distância rodada, para girar as rodas no desenho */
  rolled = 0;
  /** giro acumulado (não volta a zero em 360°) */
  heading = 0;
  gyroZero = 0;
  /** quanto cada roda girou, mm no contorno; é o que o encoder conta */
  private spun: [number, number] = [0, 0];
  private spunZero: [number, number] = [0, 0];
  /** diferença entre os motores e a bateria (1 = igual à ficha) */
  gain: [number, number] = [1, 1];
  /** luz do lugar: quanto a leitura de linha encolhe e sobe */
  light = { scale: 1, lift: 0 };
  claw = { open: true, up: false };
  /** vítimas que a garra ou a caçamba leva, na ordem em que entraram */
  cargo: Victim[] = [];
  slipping = false;
  /** em queda: velocidades e limite da inclinação */
  private fall: { t: number; vx: number; vy: number; vz: number; pitch: number; roll: number; max: number } | null = null;
  readonly sensors: { line: RobotSensor[]; color: RobotSensor[]; distance: RobotSensor[]; touch: RobotSensor[]; camera: RobotSensor[]; gyro: boolean };
  /** quanto à frente do centro estão os sensores que seguem a linha */
  readonly nose: number;
  /** começo e fim do robô, com sensores e sem garra */
  readonly span: { rear: number; front: number };
  /** corpo e rodas, sem garra nem sensores */
  private box: { minX: number; maxX: number; minY: number; maxY: number };
  private height: number;
  private vmax: number;
  private axle: number;
  private supports: Support[];
  private com: { x: number; y: number; z: number };
  /** parte da velocidade perdida por peso na subida: 1 / força */
  private load: number;
  private grounded: boolean[];

  constructor(readonly spec: RobotSpec, private world: World, private noise = 0, private rng: Rng = () => 0.5) {
    const { chassis: c, drive } = spec;
    const by = (k: RobotSensor["kind"]) => spec.sensors.filter((s) => s.kind === k);
    this.sensors = { line: by("line"), color: by("color"), distance: by("distance"), touch: by("touch"), camera: by("camera"), gyro: by("gyro").length > 0 };
    const wheels = robotWheels(spec);
    const hx = Math.max(c.width / 2, ...wheels.map((w) => Math.abs(w.x) + drive.wheelWidth / 2));
    const hy = wheels.map((w) => [w.y - drive.wheelDiameter / 2, w.y + drive.wheelDiameter / 2]).flat();
    this.box = { minX: -hx, maxX: hx, minY: Math.min(-c.length / 2, ...hy), maxY: Math.max(c.length / 2, ...hy) };
    const eyes = [...this.sensors.line, ...this.sensors.color].map((s) => s.y);
    this.nose = eyes.length ? mean(eyes) : this.box.maxY;
    this.span = { rear: this.box.minY, front: Math.max(this.box.maxY, ...eyes.map((y) => y + 5)) };
    this.height = Math.max(c.clearance + c.height, drive.wheelDiameter);
    this.vmax = topSpeed(spec);
    this.axle = drive.kind === "static" ? 0 : drive.axleY;
    this.supports = robotSupports(spec);
    this.grounded = this.supports.map(() => true);
    this.com = robotBalance(spec, partMasses(spec));
    this.load = 1 / Math.max(0.05, climbForce(spec));
  }

  get falling() {
    return !!this.fall;
  }

  place(pose: RobotPose & { z: number; pitch?: number }) {
    this.pose = { pitch: 0, roll: 0, ...pose };
    this.power = [0, 0];
    this.speed = [0, 0];
    this.track = [0, 0];
    this.fall = null;
    this.slipping = false;
    this.grounded = this.supports.map(() => true);
    this.heading = 0;
    this.gyroZero = 0;
    this.spunZero = [...this.spun];
    this.claw = { open: true, up: false };
  }

  /**
   * Falha com vítima na garra (Manual 2026, p. 45): na sala, ela fica perto do
   * robô; fora dela, volta para um ponto sorteado da sala.
   */
  dropVictim() {
    if (!this.cargo.length) return;
    const { x, y, w, d, z } = this.world.room;
    const m = 2 * VICTIM_RADIUS;
    const at = this.world.inRoom(this.pose.x, this.pose.y) ? this.pose : { x: x + m + this.rng() * (w - 2 * m), y: y + m + this.rng() * (d - 2 * m) };
    this.cargo.forEach((v, i) => {
      Object.assign(v, { x: clamp(at.x + i * m, x + m, x + w - m), y: clamp(at.y, y + m, y + d - m), z, vx: 0, vy: 0, held: false });
      v.zone = this.world.zoneAt(v.x, v.y);
    });
    this.cargo = [];
  }

  private point(x: number, y: number) {
    return toWorld(this.pose, { x, y });
  }
  /**
   * Altura do chão a `y` mm do centro, andando pela superfície: acompanha a
   * rampa que começa à frente e para na beira de um ladrilho elevado.
   */
  private ground(y: number, from: RobotPose & { z: number } = this.pose) {
    // na crista da rampa o centro passa alguns milímetros abaixo do piso: começa pelo piso
    let z = Math.max(from.z, this.world.surface(from.x, from.y, from.z, 30).z);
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
    if (this.fall) {
      this.tumble(this.fall, dt);
      return [];
    }
    const events: StepEvent[] = [];
    this.motors(dt);
    this.advance(dt, events);
    this.seesaw(dt);
    const tip = this.settle();
    this.push();
    this.world.rollVictims(dt);
    // o rolo ligado puxa o que encontrar, até lotar
    if (this.spec.gripper?.style === "roller" && !this.claw.open) this.grab();
    this.cargo.forEach((v, i) => {
      const p = this.grip(i);
      Object.assign(v, { x: p.x, y: p.y, z: this.pose.z + (this.claw.up ? 80 : 8), vx: 0, vy: 0 });
    });
    if (tip) events.push(this.topple(tip));
    return events;
  }

  /** motores, peso na rampa, lombada e aderência */
  private motors(dt: number) {
    const { world, pose, spec } = this;
    const slope = Math.sin(pose.pitch * DEG);
    const k = 1 - Math.exp(-(dt * 1000) / Math.max(1, spec.motors.responseMs));
    const driven = spec.drive.kind === "two-wheel" ? 0.75 : 1;
    const hold = spec.drive.grip * Math.cos(pose.pitch * DEG) * driven;
    this.slipping = false;
    for (const i of [0, 1] as const) {
      const p = this.power[i] / 100;
      let want = p * this.vmax * this.gain[i];
      // na subida sobra menos força; na descida o peso empurra. Parado, a redução segura o robô.
      if (p !== 0) want -= slope * this.load * this.vmax;
      if (p > 0) want = Math.max(0, want);
      if (p < 0) want = Math.min(0, want);
      const w = this.point((i ? 1 : -1) * (spec.drive.trackWidth / 2), this.axle);
      const bump = world.bump(world.surface(w.x, w.y, pose.z), w.x, w.y);
      // roda pequena sente mais a lombada
      if (bump) want *= Math.max(0.2, 1 - (1.13 * bump) / (spec.drive.wheelDiameter / 2));
      this.speed[i] += (want - this.speed[i]) * k;

      this.spun[i] += this.speed[i] * dt;

      const touching = this.supports.some((s, n) => s.side === i && this.grounded[n]);
      if (!touching) {
        this.track[i] *= Math.max(0, 1 - 6 * dt);
        this.slipping ||= Math.abs(this.speed[i]) > 20;
        continue;
      }
      const max = GRAVITY * hold * dt;
      this.track[i] += clamp(this.speed[i] - this.track[i], -max, max);
      // rampa íngreme demais para o pneu: o robô escorrega
      if (Math.abs(slope) > hold) this.track[i] -= Math.sign(slope) * GRAVITY * (Math.abs(slope) - hold) * dt;
      this.slipping ||= Math.abs(this.speed[i] - this.track[i]) > 40;
    }
  }

  /** anda e gira, esbarrando no que houver */
  private advance(dt: number, events: StepEvent[]) {
    const { world, pose, spec } = this;
    const v = (this.track[0] + this.track[1]) / 2;
    const w = spec.drive.kind === "static" ? 0 : ((this.track[0] - this.track[1]) / spec.drive.trackWidth) * dt;
    this.rolled += ((this.speed[0] + this.speed[1]) / 2) * dt;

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
    const solid = this.blocked(next);
    if (solid) {
      const step = { x: (next.x - pose.x) * SHOVE, y: (next.y - pose.y) * SHOVE };
      if (solid !== true && solid.loose && Math.hypot(step.x, step.y) > 1e-6) {
        // peça solta: cede devagar, e a arbitragem mede quanto ela saiu do lugar
        const distance = world.shove(solid.loose, step.x, step.y);
        events.push({ kind: "shove", what: solid.kind === "passage" ? "passage" : "obstacle", distance });
        next = { ...pose, x: pose.x + step.x, y: pose.y + step.y };
        this.track = [this.track[0] * 0.9, this.track[1] * 0.9];
      } else {
        // encostado: ainda pode girar ou deslizar em uma das direções
        const spin = move(0, w);
        const go = move(v * dt, 0);
        next = !this.blocked(spin) ? spin : !this.blocked(go) ? go : move(0, 0);
        const f = Math.hypot(next.x - pose.x, next.y - pose.y) < 1e-6 ? 0.5 : 1;
        this.track = [this.track[0] * f, this.track[1] * f];
      }
    }
    this.heading += next.angle - pose.angle;
    pose.x = next.x;
    pose.y = next.y;
    pose.angle = ((next.angle % 360) + 360) % 360;
  }

  /** a gangorra desce para o lado onde está o peso do robô */
  private seesaw(dt: number) {
    const p = this.point(this.com.x, this.com.y);
    const { cell } = this.world.surface(p.x, p.y, this.pose.z);
    if (!cell?.seesaw) return;
    const arm = this.world.seesawArm(cell, p.x, p.y);
    if (Math.abs(arm) > 0.02) this.world.swing(cell.id, clamp(arm * 4, -1, 1), dt);
  }

  /** altura e inclinação pelos apoios; devolve para onde o robô tomba, se tombar */
  private settle(): { x: number; y: number } | null {
    const { world, pose } = this;
    const tp = Math.tan(pose.pitch * DEG);
    const tr = Math.tan(pose.roll * DEG);
    const contacts = this.supports.map((s, i) => {
      const p = this.point(s.x, s.y);
      const plane = pose.z + s.y * tp + s.x * tr;
      const at = world.surface(p.x, p.y, plane);
      const h = at.z + world.bump(at, p.x, p.y);
      this.grounded[i] = h > plane - HANG;
      return { ...s, h };
    });
    const on = contacts.filter((_, i) => this.grounded[i]);
    const slopeOf = (axis: "x" | "y", old: number) => {
      const mid = mean(this.supports.map((s) => s[axis]));
      const a = on.filter((c) => c[axis] > mid + 1);
      const b = on.filter((c) => c[axis] < mid - 1);
      if (!a.length || !b.length) return old;
      return (mean(a.map((c) => c.h)) - mean(b.map((c) => c.h))) / (mean(a.map((c) => c[axis])) - mean(b.map((c) => c[axis])));
    };
    const np = slopeOf("y", tp);
    const nr = slopeOf("x", tr);
    if (on.length) pose.z = mean(on.map((c) => c.h - c.y * np - c.x * nr));
    pose.pitch = Math.atan(np) / DEG;
    pose.roll = Math.atan(nr) / DEG;
    // inclinado, o peso alto se desloca para o lado de baixo
    return tipDirection(on, { x: this.com.x - this.com.z * nr, y: this.com.y - this.com.z * np });
  }

  private topple(dir: { x: number; y: number }): StepEvent {
    const { pose } = this;
    const a = pose.angle * DEG;
    const v = (this.track[0] + this.track[1]) / 2;
    const out = 160;
    // frente = (−sen, cos); direita = (−cos, −sen)
    const vx = -Math.sin(a) * (v + dir.y * out) - Math.cos(a) * dir.x * out;
    const vy = Math.cos(a) * (v + dir.y * out) - Math.sin(a) * dir.x * out;
    const deck = pose.z > 30;
    this.fall = { t: 0, vx, vy, vz: 0, pitch: -dir.y * 150, roll: -dir.x * 150, max: deck ? 80 : 26 };
    return { kind: "fell", from: deck ? "deck" : "board" };
  }

  /** primeiro vira sobre a borda, depois cai e fica onde parou */
  private tumble(f: NonNullable<Robot["fall"]>, dt: number) {
    const { pose, world } = this;
    f.t += dt;
    if (f.t > 0.15) f.vz -= GRAVITY * dt;
    pose.x += f.vx * dt;
    pose.y += f.vy * dt;
    pose.z += f.vz * dt;
    pose.pitch = clamp(pose.pitch + f.pitch * dt, -f.max, f.max);
    pose.roll = clamp(pose.roll + f.roll * dt, -f.max, f.max);
    // deitado, o centro fica mais alto que o chão
    const lean = Math.abs(Math.sin(pose.pitch * DEG)) * this.box.maxY + Math.abs(Math.sin(pose.roll * DEG)) * this.box.maxX;
    const floor = world.surface(pose.x, pose.y, pose.z).z + lean * 0.8;
    if (pose.z < floor) {
      pose.z = floor;
      f.vz = 0;
      f.vx *= 0.9;
      f.vy *= 0.9;
    }
    this.speed = [this.speed[0] * 0.98, this.speed[1] * 0.98];
    this.rolled += ((this.speed[0] + this.speed[1]) / 2) * dt;
  }

  private blocked(p: RobotPose & { z: number }): Solid | true | null {
    const { world } = this;
    const { clearance, length } = this.spec.chassis;
    const hit = world.collide(p, this.box, clearance, this.height);
    if (hit) return hit;
    const forward = this.track[0] + this.track[1] >= 0;
    // quina de uma placa mais alta: o lado de uma rampa ou uma ponte baixa
    const end = toWorld(p, { x: 0, y: forward ? this.box.maxY : this.box.minY });
    if (world.deckBlocks(end.x, end.y, this.ground(forward ? this.box.maxY : this.box.minY, p), this.height)) return true;
    // carroceria baixa demais raspa na lombada
    const belly = toWorld(p, { x: 0, y: ((forward ? 1 : -1) * length) / 2 });
    return world.bump(world.surface(belly.x, belly.y, p.z), belly.x, belly.y) > clearance ? true : null;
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
      const from = { x: v.x, y: v.y };
      const p = this.point(lx + [-m, m, 0, 0][i], ly + [0, 0, -m, m][i]);
      // a vítima sai com a velocidade do ponto do robô que bateu nela
      const v0 = (this.track[0] + this.track[1]) / 2;
      const spin = (this.track[0] - this.track[1]) / this.spec.drive.trackWidth;
      const along = v0 - spin * lx;
      const across = spin * ly;
      const hit = i < 2 ? across * (i ? 1 : -1) : along * (i === 3 ? 1 : -1);
      if (hit > 0) {
        const d = Math.hypot(p.x - from.x, p.y - from.y) || 1;
        v.vx = ((p.x - from.x) / d) * hit;
        v.vy = ((p.y - from.y) / d) * hit;
      }
      world.moveVictim(v, p.x, p.y);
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
    return Math.round(Math.max(0, Math.min(100, v * this.light.scale + this.light.lift + this.jitter(12))));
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

  /** o que a câmera vê, em cores e coisas conhecidas; 48 × 32 pontos */
  see(i: number): CameraImage {
    const s = this.sensors.camera[i];
    const { world, pose } = this;
    const out = blank();
    const p = this.point(s.x, s.y);
    const floor = this.ground(s.y);
    const high = Math.max(10, s.z);
    const yaw = (pose.angle + s.angle) * DEG;
    const tilt = (s.tilt - pose.pitch) * DEG;
    const [fx, fy] = [-Math.sin(yaw), Math.cos(yaw)];
    const [rx, ry] = [-Math.cos(yaw), -Math.sin(yaw)];
    const half = Math.tan((s.fov / 2) * DEG);
    const balls = world.victims.filter((v) => !v.held).map((v) => ({ dx: v.x - p.x, dy: v.y - p.y, dz: v.z + VICTIM_RADIUS - floor - high, seen: v.kind === "alive" ? SEEN.alive : SEEN.dead }));
    for (let col = 0; col < CAMERA_W; col++) {
      const u = (((col + 0.5) / CAMERA_W) * 2 - 1) * half;
      // parede ou obstáculo nesta coluna, na altura de 3 cm
      const len = Math.hypot(Math.cos(tilt), u);
      const wall = world.raycast(p.x, p.y, floor + 30, (fx * Math.cos(tilt) + rx * u) / len, (fy * Math.cos(tilt) + ry * u) / len, 1500);
      for (let row = 0; row < CAMERA_H; row++) {
        const v = (1 - ((row + 0.5) / CAMERA_H) * 2) * half * (CAMERA_H / CAMERA_W);
        const flat = Math.cos(tilt) + v * Math.sin(tilt);
        const dx = fx * flat + rx * u;
        const dy = fy * flat + ry * u;
        const dz = -Math.sin(tilt) + v * Math.cos(tilt);
        let best = dz < -1e-4 ? high / -dz : Infinity;
        let what: number = SEEN.far;
        const run = Math.hypot(dx, dy);
        if (best * run < 1500) {
          const c = world.color(p.x + dx * best, p.y + dy * best, floor);
          what = c === VOID ? SEEN.off : c;
        }
        if (wall < 1500 && wall / run < best && high + (wall / run) * dz < 100) {
          best = wall / run;
          what = SEEN.wall;
        }
        for (const b of balls) {
          const aa = dx * dx + dy * dy + dz * dz;
          const bb = dx * b.dx + dy * b.dy + dz * b.dz;
          const cc = b.dx * b.dx + b.dy * b.dy + b.dz * b.dz - VICTIM_RADIUS * VICTIM_RADIUS;
          const disc = bb * bb - aa * cc;
          if (disc < 0) continue;
          const t = (bb - Math.sqrt(disc)) / aa;
          if (t > 0 && t < best) {
            best = t;
            what = b.seen;
          }
        }
        out[row * CAMERA_W + col] = what;
      }
    }
    return out;
  }
  /** cm da câmera até a vítima deste tipo que está mais perto dela */
  victimRange(i: number, alive: boolean) {
    const s = this.sensors.camera[i];
    const p = this.point(s.x, s.y);
    const d = this.world.victims.filter((v) => !v.held && (v.kind === "alive") === alive).map((v) => Math.hypot(v.x - p.x, v.y - p.y));
    return d.length ? Math.max(0, Math.min(...d) - VICTIM_RADIUS + this.jitter(15)) / 10 : 0;
  }

  touch(i: number) {
    const s = this.sensors.touch[i];
    const p = this.point(s.x, s.y);
    const a = (this.pose.angle + s.angle) * DEG;
    return this.world.raycast(p.x, p.y, this.pose.z + s.z, -Math.sin(a), Math.cos(a), 25) < 20;
  }

  /** graus que a roda girou desde a última vez que zerou */
  rotation(side: 0 | 1) {
    return ((this.spun[side] - this.spunZero[side]) / (Math.PI * this.spec.drive.wheelDiameter)) * 360;
  }
  zeroRotation() {
    this.spunZero = [...this.spun];
  }

  gyro() {
    return this.heading - this.gyroZero;
  }

  /* -------------------------------- garra ------------------------------- */

  /** onde a garra segura; na caçamba, as vítimas ficam lado a lado */
  private grip(i = 0) {
    const g = this.spec.gripper!;
    return this.point((i - (this.cargo.length - 1) / 2) * 2 * VICTIM_RADIUS, g.y + g.reach * 0.7);
  }

  /** pega o que está no alcance, da mais perto para a mais longe, até lotar */
  private grab() {
    const g = this.spec.gripper!;
    const room = g.capacity - this.cargo.length;
    if (room <= 0 || this.claw.up) return;
    const a = this.pose.angle * DEG;
    const near = this.world.victims
      .filter((v) => !v.held && !v.zone)
      .map((v) => {
        const dx = v.x - this.pose.x;
        const dy = v.y - this.pose.y;
        return { v, x: -dx * Math.cos(a) - dy * Math.sin(a), y: -dx * Math.sin(a) + dy * Math.cos(a) };
      })
      .filter((c) => Math.abs(c.x) <= g.opening / 2 && c.y >= g.y && c.y <= g.y + g.reach + 10)
      .sort((p, q) => p.y - q.y)
      .slice(0, room);
    for (const { v } of near) {
      v.held = true;
      this.cargo.push(v);
    }
  }

  setClaw(open: boolean) {
    const { world } = this;
    const g = this.spec.gripper!;
    if (open && this.cargo.length) {
      const spots = this.cargo.map((_, i) => this.grip(i));
      const { x, y, w, d } = world.room;
      const r = VICTIM_RADIUS;
      this.cargo.forEach((v, i) => {
        const p = spots[i];
        const zone = world.zoneAt(p.x, p.y);
        v.held = false;
        // no Nível 2 a barreira tem 6 cm: só entra na área quem vem por cima
        const over = this.claw.up || world.project.level === 1;
        const spot = zone && !over ? this.point(0, g.y) : p;
        v.x = Math.max(x + r, Math.min(x + w - r, spot.x));
        v.y = Math.max(y + r, Math.min(y + d - r, spot.y));
        v.z = world.room.z;
        v.vx = v.vy = 0;
        v.zone = world.zoneAt(v.x, v.y);
      });
      this.cargo = [];
    }
    if (!open && (this.claw.open || g.capacity > 1)) this.grab();
    this.claw.open = open;
  }
}
