/**
 * Árbitro do simulador: acompanha o robô no trajeto, marca Falhas de Progresso
 * e soma os pontos com os módulos de regras que o site já tem. O relógio é o
 * da simulação.
 */
import { newTimeline, reachCheckpoint, registerFailure, type Timeline } from "@/features/leagues/obr/bug/desafios/lib/checkpoints";
import { HAZARD_POINTS, SPECS, START_POINTS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import { roundScore } from "@/features/leagues/obr/bug/desafios/lib/score";
import { breakdown, emptyRound, ROUND_MAX_SECONDS } from "@/features/leagues/obr/score/lib/scoring";
import type { Ride } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { isRamp } from "@/features/quickbrick/arena-builder/lib/elevation";
import { junctionCount } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Tile } from "@/features/quickbrick/arena-builder/lib/types";
import type { World } from "./world";

export type Stage = "regional" | "nacional";
export const STAGES: Record<Stage, { label: string; seconds: number; note: string }> = {
  regional: { label: "Regional e Estadual", seconds: ROUND_MAX_SECONDS, note: "Rodada de 5 minutos, com a conta do Pontuador." },
  nacional: { label: "Nacional", seconds: SPECS.routine.seconds, note: "Rodada de 8 minutos, com as regras da etapa nacional." },
};

export const IDLE_SECONDS = SPECS.routine.idleFailSeconds;
const FINISH_STOP = SPECS.finish.stopSeconds;
/** quanto o centro do robô pode se afastar da linha; ao lado de um obstáculo ele pode contornar */
const OFF_LINE = 190;
const OFF_LINE_DETOUR = 520;
/** depois da 3ª falha no mesmo trecho, a equipe avança sem os pontos dele */
const MAX_ATTEMPTS = 3;

export interface TileRef {
  boardId: number;
  idx: number;
  layer: 0 | 1;
}
export interface FailureLog {
  t: number;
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
const plain = (t: Tile) => !t.hazards.length && junctionCount(t.shape) === 0 && t.shape !== "start" && t.shape !== "finish";

/**
 * Checkpoints do treino: um ladrilho sem elemento pontuável a cada quatro
 * (o manual não os permite em ladrilho que pontua) e o último antes da chegada.
 * Devolve índices em `ride.tiles`.
 */
export function pickCheckpoints(ride: Ride): number[] {
  const out: number[] = [];
  let last = 0;
  const end = ride.tiles.length - 1;
  for (let i = 1; i < end; i++) {
    if (!plain(ride.tiles[i].at.tile) || i - last < 4) continue;
    out.push(i);
    last = i;
  }
  for (let i = end - 1; i > last; i--)
    if (plain(ride.tiles[i].at.tile)) {
      out.push(i);
      break;
    }
  return out;
}

type Verdict = { kind: "fail"; reason: string } | { kind: "finish" } | null;

export class Referee {
  timeline: Timeline;
  readonly checkpoints: number[];
  /** posição no trajeto, mm desde a partida */
  s = 0;
  best = 0;
  room = false;
  finished = false;
  failures: FailureLog[] = [];
  private counts: Record<HazardKey, number> = { intersecoes: 0, gangorras: 0, obstaculos: 0, gaps: 0, rampas: 0, lombadas: 0, passagens: 0 };
  private passed = new Set<number>();
  private offFor = 0;
  private stoppedFor = 0;
  private idle = { t: 0, x: 0, y: 0, a: 0 };

  constructor(private world: World, private ride: Ride) {
    this.checkpoints = pickCheckpoints(ride);
    const marks = [0, ...this.checkpoints];
    // o trecho final, até a chegada, vale pelo bônus de chegada
    this.timeline = newTimeline([...marks.slice(1).map((m, i) => m - marks[i]), 0]);
  }

  /** ladrilho do trajeto na posição atual */
  tileIndex(s = this.s) {
    const i = this.ride.tiles.findIndex((t) => s <= t.s1);
    return i < 0 ? this.ride.tiles.length - 1 : i;
  }
  tileRef(): TileRef | null {
    if (this.room) return null;
    const { at } = this.ride.tiles[this.tileIndex()];
    return { boardId: at.boardId, idx: at.idx, layer: at.layer };
  }

  /** distância e posição do ponto mais próximo no trajeto, perto de onde o robô estava */
  private nearest(x: number, y: number, z: number) {
    const pts = this.ride.points;
    let best = { d: Infinity, s: this.s };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (b.s < this.s - 250) continue;
      if (a.s > this.s + 450) break;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.abs(a.z + (b.z - a.z) * u - z) > 90) continue;
      const d = Math.hypot(a.x + dx * u - x, a.y + dy * u - y);
      if (d < best.d - 0.01) best = { d, s: a.s + (b.s - a.s) * u };
    }
    return best;
  }

  /** onde o robô recomeça depois de uma falha: centro do último checkpoint */
  restartAt(): number {
    const c = this.timeline.current;
    return c === 0 ? 0 : this.ride.tiles[this.checkpoints[c - 1]].mid;
  }

  update(t: number, dt: number, robot: { x: number; y: number; z: number; angle: number; moving: number }): Verdict {
    const { ride, world } = this;
    // parado demais (o manual fala em 10 s sem se mover)
    const turned = Math.abs(((robot.angle - this.idle.a + 540) % 360) - 180);
    if (Math.hypot(robot.x - this.idle.x, robot.y - this.idle.y) > 15 || turned > 12) this.idle = { t, x: robot.x, y: robot.y, a: robot.angle };

    if (ride.room && world.inRoom(robot.x, robot.y) && Math.abs(robot.z - world.room.z) < 40) {
      if (!this.room) {
        this.room = true;
        this.pass(ride.room.s0);
      }
      this.s = Math.max(this.s, ride.room.s0);
    } else if (this.room && ride.room) {
      // saiu da sala: pela saída o trajeto continua; pela entrada é falha
      this.s = ride.room.s1;
      const out = this.nearest(robot.x, robot.y, robot.z);
      if (out.d > 130 || out.s < ride.room.s1) {
        this.s = ride.room.s0;
        return { kind: "fail", reason: "Saiu da sala de resgate sem passar pela fita preta da saída." };
      }
      this.room = false;
    }

    if (!this.room) {
      const near = this.nearest(robot.x, robot.y, robot.z);
      const i = this.tileIndex(near.d < Infinity ? near.s : this.s);
      const detour = [i - 1, i, i + 1].some((k) => ride.tiles[k]?.at.tile.hazards.includes("obstacle"));
      if (near.d > (detour ? OFF_LINE_DETOUR : OFF_LINE)) {
        this.offFor += dt;
        if (this.offFor > 0.25) return { kind: "fail", reason: detour ? "Contornou o obstáculo longe demais e perdeu a linha." : "Saiu do trajeto." };
      } else {
        this.offFor = 0;
        this.s = near.s;
        if (this.s < this.best - 700) return { kind: "fail", reason: "Voltou pelo trajeto em vez de seguir em frente." };
        this.pass(this.s);
      }
      const last = ride.tiles[ride.tiles.length - 1];
      if (this.s > last.s0 && near.d < 150) {
        this.stoppedFor = Math.abs(robot.moving) < 5 ? this.stoppedFor + dt : 0;
        if (this.stoppedFor >= FINISH_STOP) {
          this.finished = true;
          this.pass(ride.length);
          return { kind: "finish" };
        }
        return null;
      }
      this.stoppedFor = 0;
    }
    if (t - this.idle.t > IDLE_SECONDS) return { kind: "fail", reason: `Ficou ${IDLE_SECONDS} segundos sem sair do lugar.` };
    return null;
  }

  /** conta os elementos vencidos e os checkpoints alcançados até `s` */
  private pass(s: number) {
    this.best = Math.max(this.best, s);
    this.ride.tiles.forEach((t, i) => {
      if (t.s1 > s + 1 || this.passed.has(i)) return;
      this.passed.add(i);
      if (i < this.skippedTo) return;
      for (const [k, n] of Object.entries(hazardCounts(t.at.tile))) this.counts[k as HazardKey] += n;
    });
    const c = this.checkpoints[this.timeline.current];
    if (c !== undefined && s >= this.ride.tiles[c].mid) this.timeline = reachCheckpoint(this.timeline);
  }
  private skippedTo = 0;

  /** registra a falha; devolve `false` quando não há mais de onde continuar */
  fail(t: number, reason: string, at: { x: number; y: number; z: number }): boolean {
    this.failures.push({ t, reason, tile: this.tileRef(), x: at.x, y: at.y, z: at.z });
    const before = this.timeline.current;
    this.timeline = registerFailure(this.timeline);
    if (this.timeline.segments[before].attempt > MAX_ATTEMPTS) {
      if (before >= this.checkpoints.length) return false;
      // avança ao próximo checkpoint, sem os pontos do trecho
      this.skippedTo = this.checkpoints[before];
      this.timeline = {
        ...this.timeline,
        current: before + 1,
        segments: this.timeline.segments.map((x, i) => (i === before ? { ...x, status: "skipped" as const } : x)),
      };
    }
    return true;
  }

  /** o robô foi recolocado em `s` */
  resume(t: number, s: number, at: { x: number; y: number; angle: number }) {
    this.s = s;
    this.best = Math.max(s, Math.min(this.best, s + 100));
    this.room = false;
    this.offFor = 0;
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
