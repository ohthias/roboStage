/**
 * Junta programa, robô e árbitro num relógio só, de passo fixo. O mesmo
 * programa, na mesma arena, dá sempre o mesmo resultado; o ruído opcional usa
 * um sorteio com semente.
 */
import { ridePose } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { API, VICTIMS } from "../lang/api";
import type { Program } from "../lang/compiler";
import { RuntimeError, Vm } from "../lang/vm";
import { Referee, STAGES, type FailureLog, type Score, type Stage } from "./referee";
import { Robot, seeded, type Rng } from "./robot";
import { World } from "./world";

/** passo da física, ms */
export const STEP_MS = 5;
/** encostado no obstáculo por mais que isso, o robô o tirou do lugar */
const PUSH_LIMIT = 1.2;
const MAX_MESSAGES = 200;

export interface SimConfig {
  arena: Project;
  robot: RobotSpec;
  program: Program;
  stage: Stage;
  /** 0 = sem ruído; 1 = ruído de sensores baratos */
  noise: number;
  seed: number;
}

export type EndReason = "finish" | "time" | "error" | "failures";
export interface RunError {
  line: number;
  message: string;
}

export interface Frame {
  t: number;
  pose: { x: number; y: number; z: number; angle: number; pitch: number };
  power: [number, number];
  rolled: number;
  claw: { open: boolean; up: boolean };
  line: number;
  sensors: { line: number[]; color: number[]; distance: number[]; touch: boolean[]; gyro: number | null };
  victims: { id: string; kind: "alive" | "dead"; x: number; y: number; z: number; zone: "green" | "red" | null }[];
  flipped: string[];
  failures: FailureLog[];
  checkpoints: { index: number; status: "open" | "reached" | "skipped" }[];
  score: Score;
  end: { reason: EndReason; error: RunError | null } | null;
  /** mensagens novas desde o último quadro */
  messages: { t: number; text: string }[];
}

/** a arena e o robô servem para simular? Devolve o motivo, se não. */
export function cannotRun(arena: Project, robot: RobotSpec): string | null {
  if (robot.drive.kind === "static") return "Este robô não se move. Escolha um com rodas ou esteira.";
  if (robot.motors.maxRpm <= 0) return "O motor deste robô está com rotação zero.";
  if (!new World(arena).ride) return "A linha desta arena não liga a partida à chegada. Corrija o percurso no Criador de Arenas.";
  return null;
}

export class Simulation {
  /** tempo da rodada, ms */
  time = 0;
  end: Frame["end"] = null;
  readonly world: World;
  readonly robot: Robot;
  readonly referee: Referee;
  private vm!: Vm;
  /** quando o programa começou, na rodada */
  private started = 0;
  private rng: Rng;
  private dice: Rng;
  private pushing = 0;
  private out: { t: number; text: string }[] = [];
  private partial = "";
  private total = 0;

  constructor(private cfg: SimConfig) {
    this.world = new World(cfg.arena);
    if (!this.world.ride) throw new Error("arena sem trajeto");
    this.rng = seeded(cfg.seed);
    this.dice = seeded(cfg.seed + 1);
    this.robot = new Robot(cfg.robot, this.world, cfg.noise, this.rng);
    this.referee = new Referee(this.world, this.world.ride);
    this.startAt(0);
  }

  private get programTime() {
    return this.time - this.started;
  }

  /** põe o robô no trajeto e liga o programa do começo, como a equipe faz na arena */
  private startAt(s: number) {
    const pose = ridePose(this.world.ride!, s, 10);
    if (s === 0) Object.assign(pose, ridePose(this.world.ride!, 20, 10), { x: pose.x, y: pose.y, z: pose.z });
    this.robot.place(pose);
    this.referee.resume(this.time / 1000, s, pose);
    this.pushing = 0;
    this.started = this.time;
    this.vm = new Vm(this.cfg.program, { call: (n, a) => this.call(n, a) });
  }

  private say(text: string) {
    if (this.total++ < MAX_MESSAGES * 50) this.out.push({ t: this.time / 1000, text });
    if (this.out.length > MAX_MESSAGES) this.out.splice(0, this.out.length - MAX_MESSAGES);
  }

  private fail(reason: string) {
    const { x, y, z } = this.robot.pose;
    const t = this.time / 1000;
    this.say(`Falha de Progresso: ${reason}`);
    if (!this.referee.fail(t, reason, { x, y, z })) {
      this.end = { reason: "failures", error: null };
      return;
    }
    this.startAt(this.referee.restartAt());
  }

  /** avança um passo da física; com `single`, para no próximo comando do programa */
  step() {
    if (this.end) return;
    const target = this.programTime + STEP_MS;
    try {
      this.vm.run(target);
    } catch (e) {
      if (!(e instanceof RuntimeError)) throw e;
      this.end = { reason: "error", error: { line: e.line, message: e.message } };
      this.robot.power = [0, 0];
      return;
    }
    const dt = STEP_MS / 1000;
    this.time += STEP_MS;
    let pushed = false;
    for (const ev of this.robot.step(dt)) {
      if (ev.kind === "fell") return this.fail("Caiu do ladrilho elevado.");
      if (ev.kind === "touch" && ev.solid.kind === "obstacle") pushed = true;
    }
    this.pushing = pushed ? this.pushing + dt : 0;
    if (this.pushing > PUSH_LIMIT) return this.fail("Empurrou o obstáculo para fora do lugar.");
    const { x, y, z, angle } = this.robot.pose;
    const t = this.time / 1000;
    const verdict = this.referee.update(t, dt, { x, y, z, angle, moving: Math.max(...this.robot.speed.map(Math.abs)) });
    if (verdict?.kind === "fail") return this.fail(verdict.reason);
    if (verdict?.kind === "finish") this.end = { reason: "finish", error: null };
    else if (t >= STAGES[this.cfg.stage].seconds) this.end = { reason: "time", error: null };
  }

  /** passo a passo: anda até o programa chegar ao próximo comando */
  stepStatement() {
    const vm = this.vm;
    const from = vm.statements;
    try {
      // o programa pode estar adiantado (delay): a física alcança primeiro
      while (!this.end && this.vm === vm && this.vm.time > this.programTime) this.step();
      if (this.end || this.vm !== vm || vm.statements > from) return;
      vm.run(vm.time + 1000, true);
    } catch (e) {
      if (!(e instanceof RuntimeError)) throw e;
      this.end = { reason: "error", error: { line: e.line, message: e.message } };
    }
  }

  private pick<T>(list: T[], i: number, what: string) {
    if (!list.length) throw new Error(`Este robô não tem sensor de ${what}. Adicione um no Criador de Robôs.`);
    if (!(i >= 1 && i <= list.length)) throw new Error(`Este robô tem ${list.length} ${list.length === 1 ? "sensor" : "sensores"} de ${what}; o programa pediu o número ${i}.`);
    return i - 1;
  }

  private call(name: string, a: (number | string)[]): number {
    const r = this.robot;
    const n = a as number[];
    const gripper = () => {
      if (!r.spec.gripper) throw new Error("Este robô não tem garra. Adicione uma no Criador de Robôs.");
    };
    const gyro = () => {
      if (!r.sensors.gyro) throw new Error("Este robô não tem giroscópio. Adicione um no Criador de Robôs.");
    };
    const power = (v: number) => (Number.isFinite(v) ? Math.max(-100, Math.min(100, v)) : 0);
    switch (name) {
      case "robo.motores":
        r.power = [power(n[0]), power(n[1])];
        return 0;
      case "robo.parar":
        r.power = [0, 0];
        return 0;
      case "robo.linha":
        return r.line(this.pick(r.sensors.line, n[0], "linha"));
      case "robo.cor":
        return r.color(this.pick(r.sensors.color, n[0], "cor"));
      case "robo.distancia":
        return r.distance(this.pick(r.sensors.distance, n[0], "distância"));
      case "robo.toque":
        return +r.touch(this.pick(r.sensors.touch, n[0], "toque"));
      case "robo.giro":
        gyro();
        return r.gyro();
      case "robo.zerarGiro":
        gyro();
        r.gyroZero = r.heading;
        return 0;
      case "robo.inclinacao":
        gyro();
        return r.pose.pitch;
      case "robo.abrirGarra":
        gripper();
        r.setClaw(true);
        return 0;
      case "robo.fecharGarra":
        gripper();
        r.setClaw(false);
        return 0;
      case "robo.levantarGarra":
        gripper();
        r.claw.up = true;
        return 0;
      case "robo.baixarGarra":
        gripper();
        r.claw.up = false;
        return 0;
      case "robo.vitima":
        gripper();
        return r.held ? (r.held.kind === "alive" ? VICTIMS.VIVA : VICTIMS.MORTA) : VICTIMS.NENHUMA;
      case "abs":
        return Math.abs(n[0]);
      case "min":
        return Math.min(n[0], n[1]);
      case "max":
        return Math.max(n[0], n[1]);
      case "constrain":
        return Math.max(n[1], Math.min(n[2], n[0]));
      case "map":
        return n[2] === n[1] ? n[3] : Math.trunc(((n[0] - n[1]) * (n[4] - n[3])) / (n[2] - n[1]) + n[3]);
      case "sqrt":
        return Math.sqrt(Math.max(0, n[0]));
      case "random":
        return n[1] > n[0] ? n[0] + Math.floor(this.dice() * (n[1] - n[0])) : n[0];
      case "Serial.print":
        this.partial = (this.partial + show(a[0])).slice(-300);
        return 0;
      case "Serial.println":
        this.say((this.partial + show(a[0])).slice(-300));
        this.partial = "";
        return 0;
      default:
        return 0;
    }
  }

  frame(): Frame {
    const r = this.robot;
    const messages = this.out;
    this.out = [];
    return {
      t: this.time / 1000,
      pose: { ...r.pose },
      power: [...r.power],
      rolled: r.rolled,
      claw: { ...r.claw },
      line: this.vm.line,
      // a leitura mostrada na tela não gasta o sorteio do programa
      sensors: this.quiet(() => ({
        line: r.sensors.line.map((_, i) => r.line(i)),
        color: r.sensors.color.map((_, i) => r.color(i)),
        distance: r.sensors.distance.map((_, i) => r.distance(i)),
        touch: r.sensors.touch.map((_, i) => r.touch(i)),
        gyro: r.sensors.gyro ? r.gyro() : null,
      })),
      victims: this.world.victims.map(({ id, kind, x, y, z, zone }) => ({ id, kind, x, y, z, zone })),
      flipped: [...this.world.flipped],
      failures: [...this.referee.failures],
      checkpoints: this.referee.checkpoints.map((index, i) => ({ index, status: this.referee.timeline.segments[i].status })),
      score: this.referee.score(this.cfg.stage, this.time / 1000),
      end: this.end,
      messages,
    };
  }

  private quiet<T>(f: () => T): T {
    return this.robot.withoutNoise(f);
  }
}

const show = (v: number | string | undefined) => (v === undefined ? "" : typeof v === "string" ? v : Number.isInteger(v) ? String(v) : v.toFixed(2));

/** roda até o fim, sem tela (testes e "resultado imediato") */
export function runToEnd(cfg: SimConfig): Frame {
  const sim = new Simulation(cfg);
  while (!sim.end) sim.step();
  return sim.frame();
}

export const API_GROUPS = [...new Set(API.map((a) => a.group))];
