/**
 * Junta programa, robô e árbitro num relógio só, de passo fixo. O mesmo
 * programa, na mesma arena, dá sempre o mesmo resultado; o ruído opcional usa
 * um sorteio com semente.
 */
import { ridePose } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { darkToAdc, PinBoard, sharpToAdc, type PinUse } from "@/features/quickbrick/shared/lib/robot-core/pins";
import { hasEncoder } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { API, PIN_MODES, VICTIMS } from "../lang/api";
import type { Program } from "../lang/compiler";
import { RuntimeError, Vm, type TaskState } from "../lang/vm";
import { CAMERA_MS, lineAt, share, victimIn, type CameraImage } from "./camera";
import { Referee, STAGES, type Failure, type FailureLog, type Score, type Stage } from "./referee";
import { VICTIM_RADIUS } from "./world";
import { Robot, seeded, type Pose3, type Rng } from "./robot";
import { World } from "./world";

/** passo da física, ms */
export const STEP_MS = 5;
/** peça solta que andou mais que isso saiu da posição inicial, mm */
const SHOVE_LIMIT = 10;
/** depois da falha, o robô segue assim até alguém pegá-lo, ms: dá para ver o que houve */
const PICK_UP = 700;
const PICK_UP_FALL = 1300;
const MAX_MESSAGES = 200;

export interface SimConfig {
  arena: Project;
  robot: RobotSpec;
  program: Program;
  /** programa da segunda placa, se houver */
  program2?: Program | null;
  stage: Stage;
  /** 0 = sem ruído; 1 = ruído de sensores baratos */
  noise: number;
  seed: number;
  /** largada torta, motores e luz um pouco diferentes e vítimas sorteadas, como num evento */
  real?: boolean;
}

export type EndReason = "finish" | "time" | "error" | "failures";
export interface RunError {
  line: number;
  message: string;
  /** o erro está no programa da segunda placa */
  second?: true;
}

export interface Frame {
  t: number;
  pose: Pose3;
  power: [number, number];
  rolled: number;
  claw: { open: boolean; up: boolean };
  line: number;
  /** o que roda ao mesmo tempo: o programa principal de cada placa (sem nome) e as tarefas */
  tasks: (TaskState & { board: 0 | 1 })[];
  /** duas tarefas mandando nos motores ao mesmo tempo; nome vazio = programa principal */
  clash: [string, string] | null;
  /** quantas vítimas o robô leva */
  cargo: number;
  camera: CameraImage | null;
  sensors: { line: number[]; color: number[]; distance: number[]; touch: boolean[]; gyro: number | null; rotation: [number, number] | null };
  victims: { id: string; kind: "alive" | "dead"; x: number; y: number; z: number; zone: "green" | "red" | null }[];
  /** gangorras fora da posição de partida */
  tilts: Record<string, number>;
  /** obstáculos e passagens empurrados, mm */
  moved: Record<string, { dx: number; dy: number }>;
  slipping: boolean;
  /** falha marcada, com o robô ainda no lugar */
  failing: boolean;
  /** ladrilho atual do trajeto */
  tile: number;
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

/** uma placa rodando o programa dela */
interface Unit {
  vm: Vm;
  pins: PinBoard;
  modes: Map<string, number>;
  /** o TRIG mandou um pulso e o eco ainda não foi lido */
  pinged: Set<string>;
  inbox: { at: number; value: number }[];
  last: number;
  partial: string;
}
/** tempo que uma mensagem leva entre as placas, ms */
const MESSAGE_MS = 15;
/** ordens aos motores de tarefas diferentes, mais perto que isso, são disputa, ms */
const CLASH_MS = 60;
/** uma passando a vez à outra é normal; só conta quando se repete */
const CLASH_TIMES = 6;

export class Simulation {
  /** tempo da rodada, ms */
  time = 0;
  end: Frame["end"] = null;
  readonly world: World;
  readonly robot: Robot;
  readonly referee: Referee;
  private units: Unit[] = [];
  /** a placa cujo programa está rodando agora */
  private cur!: Unit;
  private photo: { at: number; image: CameraImage } | null = null;
  /** última ordem aos motores, para achar duas tarefas brigando por eles */
  private order = { task: "", at: -Infinity, swaps: 0 };
  private clash: Frame["clash"] = null;
  /** quando o programa começou, na rodada */
  private started = 0;
  private rng: Rng;
  private dice: Rng;
  /** hora em que o robô é recolocado depois de uma falha, ms */
  private pickUp: number | null = null;
  /** a falha marcada foi a última possível: a rodada acaba em vez de recomeçar */
  private last = false;
  private out: { t: number; text: string }[] = [];
  private total = 0;
  private readonly boards: PinBoard[];
  private readonly encoder: boolean;
  /** sorteio só da Arena real: ligá-la não muda as outras rodadas */
  private chance: Rng;

  constructor(private cfg: SimConfig) {
    this.world = new World(cfg.arena);
    if (!this.world.ride) throw new Error("arena sem trajeto");
    this.rng = seeded(cfg.seed);
    this.dice = seeded(cfg.seed + 1);
    this.robot = new Robot(cfg.robot, this.world, cfg.noise, this.rng);
    this.referee = new Referee(this.world, this.world.ride);
    this.boards = [new PinBoard(cfg.robot), new PinBoard(cfg.robot, 1)];
    this.encoder = hasEncoder(cfg.robot);
    this.chance = seeded(cfg.seed + 2);
    if (cfg.real) this.shuffle();
    this.startAt(0);
  }

  /** de −1 a 1, com o meio mais provável */
  private vary = () => this.chance() + this.chance() - 1;

  /** o que muda de uma rodada para outra num evento */
  private shuffle() {
    const { robot, world } = this;
    const battery = 0.93 + 0.07 * this.chance();
    robot.gain = [battery * (1 + 0.04 * this.vary()), battery * (1 + 0.04 * this.vary())];
    robot.light = { scale: 0.86 + 0.14 * this.chance(), lift: 7 * this.chance() };
    const { x, y, w, d } = world.room;
    const far = 4 * VICTIM_RADIUS;
    const done: { x: number; y: number }[] = [];
    for (const v of world.victims) {
      for (let n = 0; n < 60; n++) {
        const at = { x: x + far + this.chance() * (w - 2 * far), y: y + far + this.chance() * (d - 2 * far) };
        if (world.zoneAt(at.x, at.y) || done.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < far)) continue;
        Object.assign(v, at);
        break;
      }
      done.push(v);
    }
  }

  private get programTime() {
    return this.time - this.started;
  }

  /** põe o robô no ladrilho e liga o programa do começo, como a equipe faz na arena */
  private startAt(index: number) {
    const ride = this.world.ride!;
    const s = index === 0 ? 0 : ride.tiles[index].mid;
    const pose = ridePose(ride, s, 10);
    if (s === 0) Object.assign(pose, ridePose(ride, 20, 10), { x: pose.x, y: pose.y, z: pose.z });
    if (this.cfg.real) {
      // quem põe o robô na pista erra um pouco a posição e o ângulo
      const a = (pose.angle * Math.PI) / 180;
      const off = 8 * this.vary();
      Object.assign(pose, { x: pose.x + Math.cos(a) * off, y: pose.y + Math.sin(a) * off, angle: pose.angle + 4 * this.vary() });
    }
    this.robot.place(pose);
    this.referee.resume(this.time / 1000, index, pose);
    this.pickUp = null;
    this.started = this.time;
    this.photo = null;
    this.order = { task: "", at: -Infinity, swaps: 0 };
    this.units = [this.cfg.program, this.cfg.program2].flatMap((p, i) => {
      if (!p) return [];
      this.boards[i].clear();
      const unit: Unit = { vm: null!, pins: this.boards[i], modes: new Map(), pinged: new Set(), inbox: [], last: 0, partial: "" };
      unit.vm = new Vm(p, {
        call: (n, a) => {
          this.cur = unit;
          return this.call(n, a);
        },
      });
      return [unit];
    });
  }

  private say(text: string) {
    if (this.total++ < MAX_MESSAGES * 50) this.out.push({ t: this.time / 1000, text });
    if (this.out.length > MAX_MESSAGES) this.out.splice(0, this.out.length - MAX_MESSAGES);
  }

  /** toda ordem aos motores passa aqui */
  private motors(left: number, right: number) {
    const task = this.cur.vm.current;
    const last = this.order;
    const close = this.time - last.at < CLASH_MS;
    const swaps = !close ? 0 : last.task === task ? last.swaps : last.swaps + 1;
    if (swaps === CLASH_TIMES && !this.clash && this.units.length === 1) {
      this.clash = [last.task, task];
      const name = (t: string) => (t ? `a tarefa ${t}` : "o programa principal");
      this.say(`Atenção: ${name(last.task)} e ${name(task)} mandam nos motores ao mesmo tempo. O robô obedece à última ordem. Pare uma antes de a outra dirigir.`);
    }
    this.order = { task, at: this.time, swaps };
    this.robot.power = [left, right];
  }

  /** marca a falha; o robô continua em cena até ser recolocado */
  private fail(failure: Failure) {
    if (this.pickUp !== null || this.end) return;
    const { x, y, z } = this.robot.pose;
    this.say(`Falha de Progresso: ${failure.reason}`);
    this.last = !this.referee.fail(this.time / 1000, failure, { x, y, z });
    this.pickUp = this.time + (this.robot.falling ? PICK_UP_FALL : PICK_UP);
  }

  /** o capitão pode declarar a falha quando quiser (p. 44) */
  declareFailure() {
    this.fail({ kind: "capitao", reason: "A equipe declarou a falha." });
  }

  private pickUpRobot() {
    if (this.last) {
      this.end = { reason: "failures", error: null };
      return;
    }
    this.robot.dropVictim();
    this.world.restore();
    this.startAt(this.referee.restartAt());
  }

  /** avança um passo da física; com `single`, para no próximo comando do programa */
  step() {
    if (this.end) return;
    const target = this.programTime + STEP_MS;
    for (const [i, unit] of this.units.entries())
      try {
        unit.vm.run(target);
      } catch (e) {
        if (!(e instanceof RuntimeError)) throw e;
        this.end = { reason: "error", error: { line: e.line, message: e.message, ...(i ? { second: true as const } : {}) } };
        this.robot.power = [0, 0];
        return;
      }
    const dt = STEP_MS / 1000;
    this.time += STEP_MS;
    for (const ev of this.robot.step(dt)) {
      if (ev.kind === "fell") this.fail({ kind: "queda", reason: ev.from === "deck" ? "Caiu do ladrilho elevado." : "Caiu para fora do tablado." });
      else if (ev.distance > SHOVE_LIMIT)
        this.fail(ev.what === "obstacle" ? { kind: "obstaculo", reason: "Tirou o obstáculo da posição inicial." } : { kind: "passagem", reason: "Derrubou a passagem." });
    }
    const t = this.time / 1000;
    if (this.pickUp !== null) {
      if (this.time >= this.pickUp) this.pickUpRobot();
    } else if (!this.end) {
      const { pose, speed, nose, span } = this.robot;
      const verdict = this.referee.update(t, dt, { ...pose, moving: Math.max(...speed.map(Math.abs)), nose, ...span });
      if (verdict === "finish") this.end = { reason: "finish", error: null };
      else if (verdict) this.fail(verdict.failure);
    }
    if (!this.end && t >= STAGES[this.cfg.stage].seconds) this.end = { reason: "time", error: null };
  }

  /** passo a passo: anda até o programa chegar ao próximo comando */
  stepStatement() {
    const { vm } = this.units[0];
    const from = vm.statements;
    try {
      // o programa pode estar adiantado (delay): a física alcança primeiro
      while (!this.end && this.units[0].vm === vm && vm.time > this.programTime) this.step();
      if (this.end || this.units[0].vm !== vm || vm.statements > from) return;
      vm.run(vm.time + 1000, true);
    } catch (e) {
      if (!(e instanceof RuntimeError)) throw e;
      this.end = { reason: "error", error: { line: e.line, message: e.message } };
    }
  }

  /** a foto mais nova da câmera, a 30 por segundo */
  private image(): CameraImage {
    if (!this.robot.sensors.camera.length) throw new Error("Este robô não tem câmera. Adicione uma no Criador de Robôs.");
    if (!this.photo || this.time - this.photo.at >= CAMERA_MS) this.photo = { at: this.time, image: this.robot.see(0) };
    return this.photo.image;
  }

  private needEncoder() {
    if (!this.encoder) throw new Error("Os motores deste robô não têm encoder. Troque por um motor com encoder no Criador de Robôs.");
  }

  private pick<T>(list: T[], i: number, what: string) {
    if (!list.length) throw new Error(`Este robô não tem sensor de ${what}. Adicione um no Criador de Robôs.`);
    if (!(i >= 1 && i <= list.length)) throw new Error(`Este robô tem ${list.length} ${list.length === 1 ? "sensor" : "sensores"} de ${what}; o programa pediu o número ${i}.`);
    return i - 1;
  }

  /* ------------------------------ pinos ------------------------------ */

  private pin(n: number): string {
    const { board } = this.cur.pins;
    if (!board || board.ports) throw new Error("Este robô não tem uma placa com pinos. Use as funções robo., ou monte um robô com Arduino, ESP32 ou Pico no Criador de Robôs.");
    const p = this.cur.pins.name(n);
    if (p) return p;
    throw new Error(n >= 1000 ? `Esta placa não tem o pino A${n - 1000}.` : `A placa deste robô não tem o pino ${n} livre para usar.`);
  }
  private mode(p: string, what: string) {
    const m = this.cur.modes.get(p);
    if (m === undefined) throw new Error(`Falta pinMode(${p}, ${what}) no setup.`);
    return m;
  }
  private wired(p: string): PinUse {
    const u = this.cur.pins.uses.get(p);
    if (!u) throw new Error(`Não há nada ligado no pino ${p}. Confira em “Ligar os fios”, no Criador de Robôs.`);
    return u;
  }
  private drive(p: string, level: number) {
    const was = this.cur.pins.read(p);
    if (this.cur.pins.write(p, level)) {
      const [e, d] = this.cur.pins.sides();
      this.motors(e * 100, d * 100);
    }
    const u = this.cur.pins.uses.get(p);
    if (u?.terminal.id === "TRIG" && was > 0 && level === 0) this.cur.pinged.add(u.part.id);
  }
  /** número do sensor daquela peça, na lista do tipo dele */
  private sensorAt(u: PinUse, kind: "line" | "distance" | "touch") {
    return kind === "line" ? this.cur.pins.lineSensor(u) : this.robot.sensors[kind].findIndex((s) => s.id === u.part.id);
  }
  private pinCall(name: string, n: number[]): number {
    const p = this.pin(n[0]);
    const board = this.cur.pins.board!;
    const info = board.pins.find((x) => x.id === p)!;
    const r = this.robot;
    switch (name) {
      case "pinMode":
        if (n[1] === PIN_MODES.OUTPUT && info.inputOnly) throw new Error(`O pino ${p} desta placa só lê: não pode ser OUTPUT.`);
        this.cur.modes.set(p, n[1]);
        return 0;
      case "digitalWrite":
        if (this.mode(p, "OUTPUT") === PIN_MODES.OUTPUT) this.drive(p, n[1] ? 1 : 0);
        return 0;
      case "analogWrite":
        if (info.inputOnly || (!info.pwm && n[1] > 0 && n[1] < 255)) throw new Error(`O pino ${p} desta placa não tem PWM. Os que têm: ${board.pins.filter((x) => x.pwm).map((x) => x.id).join(", ")}.`);
        this.drive(p, n[1] / 255);
        return 0;
      case "analogRead": {
        if (!info.analog) throw new Error(`O pino ${p} desta placa não é analógico. Os que são: ${board.pins.filter((x) => x.analog).map((x) => x.id).join(", ")}.`);
        const u = this.wired(p);
        const line = this.sensorAt(u, "line");
        if (line >= 0) return darkToAdc(r.line(line), board.adc);
        if (u.def.id === "sharp-2y0a21") return sharpToAdc(r.distance(this.sensorAt(u, "distance")), board.volts, board.adc);
        throw new Error(`${u.def.name}, no pino ${p}, não se lê com analogRead.`);
      }
      case "digitalRead": {
        const mode = this.mode(p, "INPUT");
        if (mode === PIN_MODES.OUTPUT) return this.cur.pins.read(p) > 0 ? 1 : 0;
        const u = this.wired(p);
        const line = this.sensorAt(u, "line");
        if (line >= 0) return r.line(line) >= 50 ? 1 : 0;
        const touch = this.sensorAt(u, "touch");
        if (touch >= 0) {
          if (mode !== PIN_MODES.INPUT_PULLUP) throw new Error(`Use pinMode(${p}, INPUT_PULLUP): a chave só liga o pino ao GND, e solta ele fica sem valor certo.`);
          return r.touch(touch) ? 0 : 1;
        }
        throw new Error(u.def.motor ? "No simulador, leia o encoder com robo.rotacao(ESQUERDA) ou robo.rotacao(DIREITA)." : `${u.def.name}, no pino ${p}, não se lê com digitalRead no simulador.`);
      }
      case "pulseIn": {
        const u = this.wired(p);
        if (u.terminal.id !== "ECHO") throw new Error(`pulseIn mede o ECHO do HC-SR04, e o pino ${p} está em ${u.def.name} (${u.terminal.id}).`);
        // sem pulso no TRIG não há eco, como no sensor de verdade
        if (!this.cur.pinged.delete(u.part.id)) return 0;
        const i = this.sensorAt(u, "distance");
        const cm = r.distance(i);
        const us = Math.round(cm * 58);
        return cm * 10 >= r.sensors.distance[i].range || us > (n[2] ?? Infinity) ? 0 : us;
      }
    }
    return 0;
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
        this.motors(power(n[0]), power(n[1]));
        return 0;
      case "robo.parar":
        this.motors(0, 0);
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
      case "robo.rotacao":
        this.needEncoder();
        if (n[0] !== 1 && n[0] !== 2) throw new Error("Use robo.rotacao(ESQUERDA) ou robo.rotacao(DIREITA).");
        return r.rotation(n[0] === 1 ? 0 : 1);
      case "robo.zerarRotacao":
        this.needEncoder();
        r.zeroRotation();
        return 0;
      case "pinMode":
      case "digitalWrite":
      case "analogWrite":
      case "digitalRead":
      case "analogRead":
      case "pulseIn":
        return this.pinCall(name, n);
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
        return r.cargo.length ? (r.cargo[r.cargo.length - 1].kind === "alive" ? VICTIMS.VIVA : VICTIMS.MORTA) : VICTIMS.NENHUMA;
      case "robo.carga":
        gripper();
        return r.cargo.length;
      case "robo.cameraLinha":
        return lineAt(this.image());
      case "robo.cameraCor":
        return share(this.image(), n[0]);
      case "robo.cameraVitima":
        return victimIn(this.image()).kind;
      case "robo.cameraVitimaX":
        return victimIn(this.image()).x;
      case "robo.cameraVitimaDistancia": {
        const { kind } = victimIn(this.image());
        return kind === VICTIMS.NENHUMA ? 0 : r.victimRange(0, kind === VICTIMS.VIVA);
      }
      case "robo.enviar": {
        const other = this.units.find((u) => u !== this.cur);
        if (!other) throw new Error("Só há um programa rodando. Escreva o da segunda placa para trocar mensagens.");
        other.inbox.push({ at: this.time + MESSAGE_MS, value: Number.isFinite(n[0]) ? n[0] : 0 });
        if (other.inbox.length > 100) other.inbox.shift();
        return 0;
      }
      case "robo.recebeu":
        return this.cur.inbox.length && this.cur.inbox[0].at <= this.time ? 1 : 0;
      case "robo.receber":
        if (this.cur.inbox.length && this.cur.inbox[0].at <= this.time) this.cur.last = this.cur.inbox.shift()!.value;
        return this.cur.last;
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
        this.cur.partial = (this.cur.partial + show(a[0])).slice(-300);
        return 0;
      case "Serial.println":
        this.say((this.cur.partial + show(a[0])).slice(-300));
        this.cur.partial = "";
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
      line: this.units[0].vm.line,
      tasks: this.units.flatMap((u, i) => u.vm.tasks.map((t) => ({ ...t, board: i as 0 | 1 }))),
      clash: this.clash,
      cargo: r.cargo.length,
      camera: r.sensors.camera.length ? this.image() : null,
      // a leitura mostrada na tela não gasta o sorteio do programa
      sensors: this.quiet(() => ({
        line: r.sensors.line.map((_, i) => r.line(i)),
        color: r.sensors.color.map((_, i) => r.color(i)),
        distance: r.sensors.distance.map((_, i) => r.distance(i)),
        touch: r.sensors.touch.map((_, i) => r.touch(i)),
        gyro: r.sensors.gyro ? r.gyro() : null,
        rotation: this.encoder ? [r.rotation(0), r.rotation(1)] : null,
      })),
      victims: this.world.victims.map(({ id, kind, x, y, z, zone }) => ({ id, kind, x, y, z, zone })),
      tilts: Object.fromEntries(this.world.tilts),
      moved: Object.fromEntries(this.world.moved),
      slipping: r.slipping,
      failing: this.pickUp !== null,
      tile: this.referee.index,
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

/** o que importa comparar entre rodadas */
export interface RunSummary {
  seed: number;
  points: number;
  failures: number;
  t: number;
  finished: boolean;
  /** onde e por que a primeira falha, ou o erro do programa */
  why: string | null;
  error: RunError | null;
}
export const summarize = (seed: number, f: Frame): RunSummary => ({
  seed,
  points: f.score.total,
  failures: f.failures.length,
  t: f.t,
  finished: f.end?.reason === "finish",
  why: f.end?.error?.message ?? f.failures[0]?.reason ?? (f.end?.reason === "time" ? "O tempo acabou." : null),
  error: f.end?.error ?? null,
});

export const API_GROUPS = [...new Set(API.map((a) => a.group))];
