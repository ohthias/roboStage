/**
 * Reprodução ilustrativa: os robôs andam pelas trajetórias por interpolação
 * linear ao longo do comprimento do caminho. Não há física nem cinemática —
 * só tempo estimado × posição, para conversar sobre a jogada.
 */
import { FIELD_INCHES } from "@/features/leagues/ftc/lib/arena";
import type { StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import type { Alliance, PathEl, Pose, RobotEl, Scenario, Vec } from "../types";
import { phaseInfo, poseOf } from "./model";

export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

export function pathLength(points: Vec[]) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += dist(points[i - 1], points[i]);
  return len;
}

/** Ponto e direção a uma fração `f` (0–1) do comprimento. */
export function pointAt(points: Vec[], f: number): { p: Vec; theta: number | null } {
  if (points.length === 0) return { p: { x: 0.5, y: 0.5 }, theta: null };
  if (points.length === 1) return { p: points[0], theta: null };
  const total = pathLength(points);
  if (total === 0) return { p: points[0], theta: null };
  let target = Math.min(1, Math.max(0, f)) * total;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const seg = dist(a, b);
    if (target <= seg || i === points.length - 1) {
      const t = seg === 0 ? 0 : Math.min(1, target / seg);
      return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, theta: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
    }
    target -= seg;
  }
  return { p: points[points.length - 1], theta: null };
}

/** Ramer–Douglas–Peucker: deixa o traço à mão com poucos pontos editáveis. */
export function simplify(points: Vec[], epsilon = 0.008): Vec[] {
  if (points.length < 3) return points.slice();
  const perp = (p: Vec, a: Vec, b: Vec) => {
    const len = dist(a, b);
    if (len === 0) return dist(p, a);
    return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len;
  };
  let maxD = 0;
  let idx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perp(points[i], points[0], points[points.length - 1]);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= epsilon) return [points[0], points[points.length - 1]];
  const left = simplify(points.slice(0, idx + 1), epsilon);
  const right = simplify(points.slice(idx), epsilon);
  return [...left.slice(0, -1), ...right];
}

/** Velocidade de referência para sugerir a duração (fração do campo por segundo). */
const SUGGESTED_SPEED = 0.35;
export const suggestDuration = (points: Vec[]) => Math.max(1, Math.round((pathLength(points) / SUGGESTED_SPEED) * 2) / 2);

/** Pose do robô no instante `t` (segundos desde o início da fase). */
export function poseAt(s: Scenario, phase: StrategyPhaseKey, robot: RobotEl, alliance: Alliance, t: number): Pose {
  const base = poseOf(s, phase, robot.id, alliance);
  const path = s.phases[phase].paths.find((p) => p.robotId === robot.id);
  if (!path || path.points.length < 2) return base;
  const f = path.duration > 0 ? t / path.duration : 1;
  const { p, theta } = pointAt(path.points, f);
  return { x: p.x, y: p.y, theta: theta ?? base.theta };
}

/** Duração da fase na reprodução: a maior entre o relógio da fase e as trajetórias. */
export function phaseDuration(s: Scenario, phase: StrategyPhaseKey) {
  const longest = s.phases[phase].paths.reduce((m, p) => Math.max(m, p.duration), 0);
  return Math.max(phaseInfo(phase).seconds, longest);
}

/* ----------------------------------------------------- cruzamentos */

function segIntersect(p1: Vec, p2: Vec, p3: Vec, p4: Vec): Vec | null {
  const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
  if (Math.abs(d) < 1e-12) return null;
  const u = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
  const v = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return { x: p1.x + u * (p2.x - p1.x), y: p1.y + u * (p2.y - p1.y) };
}

export type Crossing = { at: Vec; robots: [string, string] };

/** Trajetórias de robôs diferentes que se cruzam no desenho (sem olhar o tempo). */
export function findCrossings(paths: PathEl[]): Crossing[] {
  const out: Crossing[] = [];
  for (let i = 0; i < paths.length; i++) {
    for (let j = i + 1; j < paths.length; j++) {
      const a = paths[i];
      const b = paths[j];
      if (a.robotId === b.robotId) continue;
      for (let s = 1; s < a.points.length; s++) {
        for (let k = 1; k < b.points.length; k++) {
          const hit = segIntersect(a.points[s - 1], a.points[s], b.points[k - 1], b.points[k]);
          if (hit && !out.some((c) => dist(c.at, hit) < 0.02)) out.push({ at: hit, robots: [a.robotId, b.robotId] });
        }
      }
    }
  }
  return out;
}

/* ------------------------------------------------------- conflitos */

export type Conflict = {
  robots: [string, string];
  /** início e fim do intervalo de sobreposição (s) */
  from: number;
  to: number;
  /** onde a sobreposição começa */
  at: Vec;
};

/** raio do círculo que envolve o robô, em fração do campo */
export const robotRadius = (r: RobotEl) => Math.hypot(r.w, r.h) / 2 / FIELD_INCHES;

/**
 * Possíveis conflitos: dois robôs ocupando a mesma área no mesmo instante da
 * reprodução. Usa círculos um pouco menores que a diagonal (os robôs são
 * quadrados), para só avisar quando a sobreposição é provável.
 */
export function findConflicts(s: Scenario, phase: StrategyPhaseKey, alliance: Alliance, step = 0.1): Conflict[] {
  const duration = phaseDuration(s, phase);
  const robots = s.robots;
  const out: Conflict[] = [];
  for (let i = 0; i < robots.length; i++) {
    for (let j = i + 1; j < robots.length; j++) {
      const a = robots[i];
      const b = robots[j];
      const limit = (robotRadius(a) + robotRadius(b)) * 0.82;
      let open: Conflict | null = null;
      for (let t = 0; t <= duration + 1e-9; t += step) {
        const pa = poseAt(s, phase, a, alliance, t);
        const pb = poseAt(s, phase, b, alliance, t);
        const hit = dist(pa, pb) < limit;
        if (hit && !open) open = { robots: [a.id, b.id], from: t, to: t, at: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } };
        else if (hit && open) open.to = t;
        else if (!hit && open) {
          out.push(open);
          open = null;
        }
      }
      if (open) out.push(open);
    }
  }
  return out;
}

/** Conflitos ativos no instante `t`. */
export const conflictsAt = (conflicts: Conflict[], t: number) => conflicts.filter((c) => t >= c.from - 0.05 && t <= c.to + 0.05);
