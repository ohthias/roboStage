/**
 * Árbitro do simulador: acompanha o robô no trajeto, marca Falhas de Progresso
 * e soma os pontos com os módulos de regras que o site já tem. O relógio é o
 * da simulação.
 */
import { newTimeline, reachCheckpoint, registerFailure, type Timeline } from "@/features/leagues/obr/bug/desafios/lib/checkpoints";
import { HAZARD_POINTS, SPECS, START_POINTS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import { roundScore } from "@/features/leagues/obr/bug/desafios/lib/score";
import { breakdown, emptyRound, ROUND_MAX_SECONDS } from "@/features/leagues/obr/score/lib/scoring";
import type { Ride, RideTile } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { checkpointIndexes, type TileRef } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import { isRamp, STEP_MM } from "@/features/quickbrick/arena-builder/lib/elevation";
import { junctionCount } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Tile } from "@/features/quickbrick/arena-builder/lib/types";
import type { FailureKind } from "./failures";
import { SIDE } from "./surface";
import type { World } from "./world";

const fail = (kind: FailureKind, reason: string) => ({ failure: { kind, reason } });

export type Stage = "regional" | "nacional";
export const STAGES: Record<Stage, { label: string; seconds: number; note: string }> = {
  regional: { label: "Regional e Estadual", seconds: ROUND_MAX_SECONDS, note: "Rodada de 5 minutos, com a conta do Pontuador." },
  nacional: { label: "Nacional", seconds: SPECS.routine.seconds, note: "Rodada de 8 minutos, com as regras da etapa nacional." },
};

export const IDLE_SECONDS = SPECS.routine.idleFailSeconds;
const FINISH_STOP = SPECS.finish.stopSeconds;
/** até aqui o robô ainda está "na linha", mm: o meio da largura de um robô comum */
const ON_LINE = 75;
/** no desvio do obstáculo ele pode se afastar mais, mas precisa voltar */
const DETOUR = 420;
/** em círculos com marcação verde, o lado errado fica a poucos centímetros do certo */
const RING_LINE = 45;
/** uma leitura fora do lugar não basta: o erro precisa durar, s */
const CONFIRM = 0.25;
/** passada a 3ª tentativa, a equipe avança ao próximo checkpoint (p. 45) */
const MAX_ATTEMPTS = 3;

export interface FailureLog {
  t: number;
  kind: FailureKind;
  /** o que aconteceu, em uma frase */
  reason: string;
  tile: TileRef | null;
  /** onde o robô estava, mm */
  x: number;
  y: number;
  z: number;
}
export interface Score {
  total: number;
  lines: { label: string; points: number }[];
  multiplier: number;
}

type HazardKey = "intersecoes" | "gangorras" | "obstaculos" | "gaps" | "rampas" | "lombadas" | "passagens";
const hazardCounts = (t: Tile): Partial<Record<HazardKey, number>> => ({
  intersecoes: junctionCount(t.shape),
  gangorras: +t.hazards.includes("seesaw"),
  obstaculos: +t.hazards.includes("obstacle"),
  gaps: +t.hazards.includes("gap"),
  rampas: +isRamp(t),
  lombadas: +t.hazards.includes("bump"),
  passagens: +t.hazards.includes("passage"),
});

export type Failure = { kind: FailureKind; reason: string };
type Verdict = { failure: Failure } | "finish" | null;

/** o que o árbitro vê do robô a cada passo */
export interface Seen {
  x: number;
  y: number;
  z: number;
  angle: number;
  /** maior velocidade entre as rodas, mm/s */
  moving: number;
  /** distância do centro aos sensores de linha e às pontas do robô, mm */
  nose: number;
  front: number;
  rear: number;
}

/**
 * Acompanha o robô ladrilho a ladrilho. Um ladrilho está superado quando mais
 * da metade do robô (o centro) entra no seguinte, sobre a linha (p. 61).
 */
export class Referee {
  timeline: Timeline;
  readonly checkpoints: number[];
  /** ladrilho atual, índice em `ride.tiles` */
  index = 0;
  room = false;
  finished = false;
  failures: FailureLog[] = [];
  private counts: Record<HazardKey, number> = { intersecoes: 0, gangorras: 0, obstaculos: 0, gaps: 0, rampas: 0, lombadas: 0, passagens: 0 };
  private passed = new Set<number>();
  /** há quanto tempo cada suspeita dura, s */
  private doubt: Partial<Record<"lost" | "ramp" | "ring" | "back", number>> = {};
  private stoppedFor = 0;
  private idle = { t: 0, x: 0, y: 0, a: 0 };
  private roomIndex: number;

  constructor(private world: World, private ride: Ride) {
    this.checkpoints = checkpointIndexes(world.project, ride);
    const marks = [0, ...this.checkpoints];
    // o trecho final, até a chegada, vale pelo bônus de chegada
    this.timeline = newTimeline([...marks.slice(1).map((m, i) => m - marks[i]), 0]);
    this.roomIndex = ride.room ? ride.tiles.findIndex((t) => t.at.tile.shape === "black") : -1;
  }

  tileRef(): TileRef | null {
    if (this.room) return null;
    const { boardId, idx, layer } = this.ride.tiles[this.index].at;
    return { boardId, idx, layer };
  }

  private tile(i: number): RideTile | undefined {
    // a sala separa a fita prata da preta: um não é vizinho do outro
    if (this.roomIndex > 0 && i >= this.roomIndex !== this.index >= this.roomIndex) return undefined;
    return this.ride.tiles[i];
  }

  /** o ponto está dentro do ladrilho, no andar certo? */
  private inside(t: RideTile | undefined, r: { x: number; y: number; z: number }) {
    return !!t && r.x >= t.x && r.x < t.x + SIDE && r.y >= t.y && r.y < t.y + SIDE && r.z > t.z - 40 && r.z < t.z + STEP_MM + 40;
  }

  /** distância até a linha do ladrilho, e o sentido dela ali */
  private lineAt(t: RideTile, x: number, y: number) {
    const pts = this.ride.points;
    let best = { d: Infinity, dx: 0, dy: 0 };
    for (let i = t.p0 + 1; i <= t.p1; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const n = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / n));
      const d = Math.hypot(a.x + dx * u - x, a.y + dy * u - y);
      if (d < best.d) best = { d, dx: dx / Math.sqrt(n), dy: dy / Math.sqrt(n) };
    }
    return best;
  }

  private lasting(what: keyof Referee["doubt"], on: boolean, dt: number, limit = CONFIRM) {
    this.doubt[what] = on ? (this.doubt[what] ?? 0) + dt : 0;
    return this.doubt[what]! > limit;
  }

  /** onde o robô recomeça depois de uma falha: o ladrilho do último checkpoint */
  restartAt(): number {
    const c = this.timeline.current;
    return c === 0 ? 0 : this.checkpoints[c - 1];
  }

  update(t: number, dt: number, r: Seen): Verdict {
    const turned = Math.abs(((r.angle - this.idle.a + 540) % 360) - 180);
    if (Math.hypot(r.x - this.idle.x, r.y - this.idle.y) > 15 || turned > 12) this.idle = { t, x: r.x, y: r.y, a: r.angle };
    const verdict = this.inRoom(r) ?? (this.room ? null : this.onPath(r, dt));
    if (verdict) return verdict;
    if (t - this.idle.t <= IDLE_SECONDS) return null;
    const last = !this.room && this.index === this.ride.tiles.length - 1;
    return fail("parado", last ? "Parou no ladrilho de chegada, mas não sobre a faixa vermelha." : `Ficou ${IDLE_SECONDS} segundos sem sair do lugar.`);
  }

  private inRoom(r: Seen): Verdict {
    const { world } = this;
    if (this.roomIndex < 0) return null;
    if (world.inRoom(r.x, r.y) && Math.abs(r.z - world.room.z) < 40) {
      if (!this.room) {
        this.room = true;
        if (this.index < this.roomIndex) this.pass(this.index);
      }
      return null;
    }
    if (!this.room) return null;
    // saiu da sala: só vale pela fita preta
    if (!this.inside(this.ride.tiles[this.roomIndex], r)) return fail("sala", "Saiu da sala de resgate sem passar pela saída da fita preta.");
    this.room = false;
    this.enter(this.roomIndex);
    return null;
  }

  private onPath(r: Seen, dt: number): Verdict {
    const a = (r.angle * Math.PI) / 180;
    const [fx, fy] = [-Math.sin(a), Math.cos(a)];
    const eye = { x: r.x + fx * r.nose, y: r.y + fy * r.nose };
    const [prev, here, next] = [this.tile(this.index - 1), this.tile(this.index)!, this.tile(this.index + 1)];
    const { tile } = here.at;
    const obstacle = tile.hazards.includes("obstacle");
    /** a linha está sob o robô ou sob os sensores dele */
    const off = (t: RideTile) => Math.min(this.lineAt(t, r.x, r.y).d, this.lineAt(t, eye.x, eye.y).d);

    if (next && this.inside(next, r)) {
      const line = this.lineAt(next, r.x, r.y);
      // num beco, o seguinte é o mesmo ladrilho de onde ele veio: conta quando ele se vira
      const returning = !!prev && next.x === prev.x && next.y === prev.y && next.at.layer === prev.at.layer;
      const aligned = line.dx * fx + line.dy * fy > 0.2;
      if ((!returning || aligned) && off(next) < (obstacle ? ON_LINE : SIDE / 2)) {
        this.pass(this.index);
        this.enter(this.index + 1);
        return null;
      }
    }

    // quem começa a desviar cedo só volta à linha no ladrilho depois do obstáculo
    const beyond = next?.at.tile.hazards.includes("obstacle") ? this.tile(this.index + 2) : undefined;
    if (beyond && this.inside(beyond, r) && off(beyond) < ON_LINE) {
      this.pass(this.index);
      this.pass(this.index + 1);
      this.enter(this.index + 2);
      return null;
    }

    const distance = Math.min(...[prev, here, next].filter((t): t is RideTile => !!t).map(off));
    const nearby = [prev, here, next].some((t) => this.inside(t, r));
    const detour = obstacle || !!next?.at.tile.hazards.includes("obstacle");
    if (detour) {
      if (distance > DETOUR) return fail("linha", "Desviou do obstáculo e não retomou a linha.");
    } else if (this.lasting("lost", !nearby && distance > ON_LINE, dt)) return this.lostAt(here);

    // só o centro no ladrilho de trás e de frente para lá: está voltando
    const back = !!prev && this.inside(prev, r) && !this.inside(here, r) && !(next && this.inside(next, r));
    const facing = prev ? this.lineAt(prev, r.x, r.y) : null;
    if (this.lasting("back", back && !!facing && facing.dx * fx + facing.dy * fy < -0.3, dt)) return fail("contramao", "Voltou pelo trajeto em vez de seguir em frente.");

    if (this.lasting("ramp", tile.hazards.includes("ramp") && this.inside(here, r) && off(here) > ON_LINE, dt)) return fail("rampa", "Subiu ou desceu a rampa sem seguir a linha.");
    if (this.lasting("ring", !!here.sign && tile.shape.startsWith("ring") && this.inside(here, r) && this.lineAt(here, eye.x, eye.y).d > RING_LINE, dt))
      return fail("ramificacao", `Contornou o círculo pelo lado errado: a marcação verde mandava ir pela ${here.sign === "left" ? "esquerda" : "direita"}.`);

    return this.index === this.ride.tiles.length - 1 ? this.atFinish(r, dt, fx, fy) : null;
  }

  /** por que ele se perdeu, pelo ladrilho em que estava */
  private lostAt(t: RideTile): Verdict {
    const { tile } = t.at;
    if (tile.hazards.includes("passage")) return fail("passagem", "Não atravessou a passagem.");
    if (junctionCount(tile.shape) === 0) return fail("linha", "Perdeu a linha e não a reencontrou no ladrilho seguinte.");
    const order = { left: "virar à esquerda", right: "virar à direita", back: "voltar (duas marcações: beco sem saída)" };
    return fail("ramificacao", t.sign ? `Seguiu a ramificação errada: a marcação verde mandava ${order[t.sign]}.` : "Seguiu a ramificação errada: sem marcação verde, o caminho é em frente.");
  }

  /** parar sobre a faixa vermelha, imóvel por 5 s; passar dela é falha (p. 37) */
  private atFinish(r: Seen, dt: number, fx: number, fy: number): Verdict {
    const pts = this.ride.points;
    const end = pts[pts.length - 1];
    const line = this.lineAt(this.ride.tiles[this.index], end.x, end.y);
    const along = (r.x - end.x) * line.dx + (r.y - end.y) * line.dy;
    const facing = Math.max(0.3, Math.abs(fx * line.dx + fy * line.dy));
    const stripe = (SPECS.finish.stripeWidthMm / 2) * 1.2;
    if (along + r.rear * facing > stripe) return fail("chegada", "Passou direto pela faixa vermelha.");
    const over = along + r.front * facing >= -stripe;
    this.stoppedFor = over && r.moving < 5 ? this.stoppedFor + dt : 0;
    if (this.stoppedFor < FINISH_STOP) return null;
    this.finished = true;
    this.pass(this.index);
    return "finish";
  }

  /** ladrilho superado: conta os perigos dele, uma vez só */
  private pass(i: number) {
    if (this.passed.has(i)) return;
    this.passed.add(i);
    for (const [k, n] of Object.entries(hazardCounts(this.ride.tiles[i].at.tile))) this.counts[k as HazardKey] += n;
  }

  private enter(i: number) {
    this.index = i;
    this.doubt = {};
    if (this.checkpoints[this.timeline.current] === i) this.timeline = reachCheckpoint(this.timeline);
  }

  /** registra a falha; devolve `false` quando não há mais de onde continuar */
  fail(t: number, { kind, reason }: Failure, at: { x: number; y: number; z: number }): boolean {
    this.failures.push({ t, kind, reason, tile: this.tileRef(), x: at.x, y: at.y, z: at.z });
    const before = this.timeline.current;
    this.timeline = registerFailure(this.timeline);
    if (this.timeline.segments[before].attempt <= MAX_ATTEMPTS) return true;
    if (before >= this.checkpoints.length) return false;
    // avança ao próximo checkpoint, sem os pontos do trecho
    this.timeline = {
      ...this.timeline,
      current: before + 1,
      segments: this.timeline.segments.map((x, i) => (i === before ? { ...x, status: "skipped" as const } : x)),
    };
    return true;
  }

  /** o robô foi recolocado no ladrilho `index` */
  resume(t: number, index: number, at: { x: number; y: number; angle: number }) {
    this.index = index;
    this.room = false;
    this.doubt = {};
    this.stoppedFor = 0;
    this.idle = { t, x: at.x, y: at.y, a: at.angle };
  }

  rescued() {
    const alive = this.world.victims.filter((v) => v.kind === "alive" && v.zone === "green").length;
    const dead = this.world.victims.filter((v) => v.kind === "dead" && v.zone === "red").length;
    return { alive, dead };
  }

  score(stage: Stage, time: number): Score {
    const { alive, dead } = this.rescued();
    const c = this.counts;
    const segments = this.timeline.segments.filter((x) => x.status === "reached");
    const P = HAZARD_POINTS;
    const items: [string, number][] = [
      ["Partida", START_POINTS],
      ["Checkpoints", segments.reduce((n, x) => n + x.points, 0)],
      ["Interseções e becos", c.intersecoes * P["intersection-marked"].points],
      ["Gangorra", c.gangorras * P.seesaw.points],
      ["Obstáculo", c.obstaculos * P.obstacle.points],
      ["Gap", c.gaps * P.gap.points],
      ["Rampa", c.rampas * P.ramp.points],
      ["Lombada", c.lombadas * P.bump.points],
    ];
    const lines = items.filter(([, p]) => p > 0).map(([label, points]) => ({ label, points }));
    const failures = this.failures.length;
    if (stage === "nacional") {
      const r = roundScore({ path: lines.reduce((n, l) => n + l.points, 0), failures, finishValid: this.finished, livesValid: alive, deadValid: dead > 0, surpriseValid: false });
      if (r.finish) lines.push({ label: "Chegada", points: r.finish });
      return { total: r.total, lines, multiplier: r.multiplier };
    }
    const b = breakdown({
      ...emptyRound(),
      hazards: { ...c },
      checkpoints: segments.map((x) => ({ tiles: x.tiles, attempt: x.attempt })),
      falhas: failures,
      chegada: this.finished,
      vivasVerde: alive,
      mortasVermelha: dead,
      tempo: time,
      desistiu: !this.finished,
    });
    if (b.chegada) lines.push({ label: "Chegada", points: b.chegada });
    return { total: b.total, lines, multiplier: b.multiplier };
  }
}
