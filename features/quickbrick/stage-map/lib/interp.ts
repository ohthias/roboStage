/**
 * Motor de animação: interpolação de keyframes ao longo das trajetórias.
 * Funções puras, sem DOM. Unidades: mm, segundos, graus.
 *
 * - A forma do trecho entre dois keyframes é dada por `curve` (reta, Bézier, arco, livre).
 * - O ritmo ao longo do trecho é dado por `interp` (linear, suave, ease, constante, trajetória).
 * - O progresso é medido pelo comprimento do caminho (velocidade coerente com a distância).
 */
import type { Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { angleDelta, dist, headingOf, normAngle } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import type { Interp, Keyframe, LightKey, Scene } from "@/features/quickbrick/stage-map/lib/show-types";

/* ------------------------------------------------------------------ */
/*                               easing                               */
/* ------------------------------------------------------------------ */

export function ease(kind: Interp, u: number): number {
  const x = Math.max(0, Math.min(1, u));
  switch (kind) {
    case "linear":
    case "path":
      return x;
    case "smooth":
      return x * x * (3 - 2 * x);
    case "easeIn":
      return x * x * x;
    case "easeOut":
      return 1 - (1 - x) ** 3;
    case "easeInOut":
      return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    case "constant":
      return x >= 1 ? 1 : 0;
  }
}

/* ------------------------------------------------------------------ */
/*                       geometria dos trechos                        */
/* ------------------------------------------------------------------ */

function catmull(p0: number, p1: number, p2: number, p3: number, u: number) {
  const u2 = u * u;
  const u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

function bezier(a: Vec2, c1: Vec2, c2: Vec2, b: Vec2, u: number): Vec2 {
  const v = 1 - u;
  return {
    x: v * v * v * a.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * b.x,
    y: v * v * v * a.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * b.y,
  };
}

/** arco passando por a, b e pelo ponto médio deslocado `bulge` mm para a direita do sentido a→b */
export function arcPoints(a: Vec2, b: Vec2, bulge: number, steps = 24): Vec2[] {
  const L = dist(a, b);
  if (L < 1e-6 || Math.abs(bulge) < 1e-3) return [a, b];
  // normal à direita (y para baixo na planta): (−dy, dx)
  const nx = -(b.y - a.y) / L;
  const ny = (b.x - a.x) / L;
  const m = { x: (a.x + b.x) / 2 + nx * bulge, y: (a.y + b.y) / 2 + ny * bulge };
  // circunferência por 3 pontos
  const ax = a.x, ay = a.y, bx = m.x, by = m.y, cx = b.x, cy = b.y;
  const dd = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(dd) < 1e-9) return [a, b];
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / dd;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / dd;
  const r = Math.hypot(ax - ux, ay - uy);
  const t0 = Math.atan2(ay - uy, ax - ux);
  const tm = Math.atan2(by - uy, bx - ux);
  let t1 = Math.atan2(cy - uy, cx - ux);
  // escolhe o sentido que passa pelo ponto médio
  const norm = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ccw = norm(tm - t0) < norm(t1 - t0);
  let span = ccw ? norm(t1 - t0) : -norm(t0 - t1);
  if (!ccw && span === 0) span = -2 * Math.PI;
  t1 = t0 + span;
  const pts: Vec2[] = [];
  for (let k = 0; k <= steps; k++) {
    const t = t0 + (span * k) / steps;
    pts.push({ x: ux + Math.cos(t) * r, y: uy + Math.sin(t) * r });
  }
  pts[0] = a;
  pts[pts.length - 1] = b;
  return pts;
}

/** polilinha do trecho entre o keyframe i e o seguinte */
export function segmentPolyline(kfs: Keyframe[], i: number, steps = 24): Vec2[] {
  const a = kfs[i];
  const b = kfs[i + 1];
  if (!b) return [{ x: a.x, y: a.y }];
  const A = { x: a.x, y: a.y };
  const B = { x: b.x, y: b.y };
  const c = a.curve;
  if (c.kind === "bezier") return Array.from({ length: steps + 1 }, (_, k) => bezier(A, c.c1, c.c2, B, k / steps));
  if (c.kind === "arc") return arcPoints(A, B, c.bulge, steps);
  if (c.kind === "free") return [A, ...c.points, B];
  if (a.interp === "smooth" && kfs.length > 2) {
    const p0 = kfs[i - 1] ?? a;
    const p3 = kfs[i + 2] ?? b;
    return Array.from({ length: steps + 1 }, (_, k) => ({
      x: catmull(p0.x, a.x, b.x, p3.x, k / steps),
      y: catmull(p0.y, a.y, b.y, p3.y, k / steps),
    }));
  }
  return [A, B];
}

interface SegCache {
  pts: Vec2[];
  cum: number[];
  len: number;
}
const cache = new WeakMap<Keyframe, { next: Keyframe; prev: Keyframe | undefined; after: Keyframe | undefined; seg: SegCache }>();

function segment(kfs: Keyframe[], i: number): SegCache {
  const a = kfs[i];
  const hit = cache.get(a);
  if (hit && hit.next === kfs[i + 1] && hit.prev === kfs[i - 1] && hit.after === kfs[i + 2]) return hit.seg;
  const pts = segmentPolyline(kfs, i);
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + dist(pts[k - 1], pts[k]));
  const seg = { pts, cum, len: cum[cum.length - 1] };
  cache.set(a, { next: kfs[i + 1], prev: kfs[i - 1], after: kfs[i + 2], seg });
  return seg;
}

export function segmentLength(kfs: Keyframe[], i: number) {
  return kfs[i + 1] ? segment(kfs, i).len : 0;
}

function along(seg: SegCache, s: number): { p: Vec2; dir: Vec2 } {
  const { pts, cum, len } = seg;
  if (pts.length < 2 || len < 1e-9) return { p: pts[0], dir: { x: 0, y: 0 } };
  const target = Math.max(0, Math.min(len, s));
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const L = cum[hi] - cum[lo];
  const u = L > 0 ? (target - cum[lo]) / L : 0;
  const a = pts[lo];
  const b = pts[hi];
  return { p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, dir: L > 0 ? { x: (b.x - a.x) / L, y: (b.y - a.y) / L } : { x: 0, y: 0 } };
}

/* ------------------------------------------------------------------ */
/*                              amostragem                            */
/* ------------------------------------------------------------------ */

export interface PoseState {
  x: number;
  y: number;
  z: number;
  angle: number;
  scale: number;
  /** 0..1 (entradas e saídas de cena fazem fade) */
  opacity: number;
  visible: boolean;
  state: string;
  /** velocidade instantânea estimada (mm/s) */
  speed: number;
  /** índice do keyframe anterior e progresso no trecho */
  seg: number;
  u: number;
}

/** estado de uma faixa no instante t (segundos da cena). Sem keyframes → null (fora da cena). */
export function sampleTrack(kfs: Keyframe[] | undefined, t: number): PoseState | null {
  if (!kfs || !kfs.length) return null;
  const first = kfs[0];
  const last = kfs[kfs.length - 1];
  const hold = (k: Keyframe, seg: number): PoseState => ({
    x: k.x,
    y: k.y,
    z: k.z,
    angle: normAngle(k.angle),
    scale: k.scale,
    opacity: k.visible ? 1 : 0,
    visible: k.visible,
    state: k.state,
    speed: 0,
    seg,
    u: 0,
  });
  if (t <= first.t || kfs.length === 1) return hold(first, 0);
  if (t >= last.t) return hold(last, kfs.length - 1);
  let i = 0;
  // busca binária pelo trecho
  let lo = 0;
  let hi = kfs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (kfs[mid].t <= t) lo = mid;
    else hi = mid;
  }
  i = lo;
  const a = kfs[i];
  const b = kfs[i + 1];
  const span = b.t - a.t;
  const raw = span > 0 ? (t - a.t) / span : 1;
  const e = ease(a.interp, raw);
  const seg = segment(kfs, i);
  const { p, dir } = along(seg, seg.len * e);
  let angle: number;
  const moving = dir.x !== 0 || dir.y !== 0;
  if ((a.facing === "path" || a.interp === "path") && moving) angle = headingOf(dir.x, dir.y);
  else angle = normAngle(a.angle + angleDelta(a.angle, b.angle) * e);
  // velocidade pela derivada numérica do progresso
  const h = Math.min(0.01, span / 4);
  const e2 = ease(a.interp, Math.min(1, raw + h / Math.max(span, 1e-6)));
  const speed = span > 0 ? (seg.len * Math.abs(e2 - e)) / h : 0;
  const visA = a.visible ? 1 : 0;
  const visB = b.visible ? 1 : 0;
  const opacity = visA === visB ? visA : visA + (visB - visA) * raw;
  return {
    x: p.x,
    y: p.y,
    z: a.z + (b.z - a.z) * e,
    angle,
    scale: a.scale + (b.scale - a.scale) * e,
    opacity,
    visible: opacity > 0.01,
    state: raw < 0.5 ? a.state : b.state,
    speed: a.interp === "constant" ? 0 : speed,
    seg: i,
    u: raw,
  };
}

/** caminho completo de uma faixa (para desenhar a trajetória) */
export function trackPath(kfs: Keyframe[] | undefined): Vec2[] {
  if (!kfs || !kfs.length) return [];
  const out: Vec2[] = [{ x: kfs[0].x, y: kfs[0].y }];
  for (let i = 0; i < kfs.length - 1; i++) out.push(...segment(kfs, i).pts.slice(1));
  return out;
}

export interface TrackStats {
  length: number;
  duration: number;
  avgSpeed: number;
  maxSpeed: number;
  moves: number;
}

/** comprimento total, duração, velocidades média e máxima planejadas */
export function trackStats(kfs: Keyframe[] | undefined): TrackStats {
  if (!kfs || kfs.length < 2) return { length: 0, duration: 0, avgSpeed: 0, maxSpeed: 0, moves: 0 };
  let length = 0;
  let maxSpeed = 0;
  let moves = 0;
  let movingTime = 0;
  for (let i = 0; i < kfs.length - 1; i++) {
    const L = segment(kfs, i).len;
    const span = kfs[i + 1].t - kfs[i].t;
    length += L;
    if (L > 1) {
      moves++;
      movingTime += span;
      // pico de velocidade: depende do easing (amostra)
      for (let k = 0; k < 20; k++) {
        const s = sampleTrack(kfs, kfs[i].t + (span * (k + 0.5)) / 20);
        if (s && s.speed > maxSpeed) maxSpeed = s.speed;
      }
    }
  }
  const duration = kfs[kfs.length - 1].t - kfs[0].t;
  return { length, duration, avgSpeed: movingTime > 0 ? length / movingTime : 0, maxSpeed, moves };
}

/* ------------------------------------------------------------------ */
/*                       luzes e operações em faixas                  */
/* ------------------------------------------------------------------ */

function hexToRgb(h: string) {
  const s = h.replace("#", "");
  const f = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6);
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbToHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

export function mixColor(a: string, b: string, u: number) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u);
}

/** intensidade e cor de uma luz no instante t, ou null se a cena não anima essa luz */
export function sampleLight(keys: LightKey[], lightId: string, t: number): { intensity: number; color: string } | null {
  const ks = keys.filter((k) => k.lightId === lightId).sort((a, b) => a.t - b.t);
  if (!ks.length) return null;
  if (t <= ks[0].t) return { intensity: ks[0].intensity, color: ks[0].color };
  const last = ks[ks.length - 1];
  if (t >= last.t) return { intensity: last.intensity, color: last.color };
  const i = ks.findIndex((k, j) => ks[j + 1] && t < ks[j + 1].t);
  const a = ks[i];
  const b = ks[i + 1];
  const u = ease(a.interp, (t - a.t) / Math.max(1e-6, b.t - a.t));
  return { intensity: a.intensity + (b.intensity - a.intensity) * u, color: mixColor(a.color, b.color, u) };
}

/** inverte o sentido de um movimento: mesmos tempos, posições em ordem contrária */
export function reverseKeyframes(kfs: Keyframe[]): Keyframe[] {
  if (kfs.length < 2) return kfs;
  const t0 = kfs[0].t;
  const t1 = kfs[kfs.length - 1].t;
  const rev = [...kfs].reverse();
  return rev.map((k, i) => {
    const prev = rev[i + 1];
    const curve = !prev
      ? ({ kind: "line" } as const)
      : prev.curve.kind === "free"
        ? { ...prev.curve, points: [...prev.curve.points].reverse() }
        : prev.curve.kind === "bezier"
          ? { kind: "bezier" as const, c1: prev.curve.c2, c2: prev.curve.c1 }
          : prev.curve.kind === "arc"
            ? { kind: "arc" as const, bulge: -prev.curve.bulge }
            : prev.curve;
    return { ...k, t: t0 + t1 - k.t, curve, interp: prev?.interp ?? k.interp };
  });
}

/** espelha na planta em torno do eixo central do palco (x = cx) */
export function mirrorKeyframes(kfs: Keyframe[], cx: number): Keyframe[] {
  const m = (p: Vec2) => ({ x: 2 * cx - p.x, y: p.y });
  return kfs.map((k) => ({
    ...k,
    x: 2 * cx - k.x,
    angle: normAngle(-k.angle),
    curve:
      k.curve.kind === "bezier"
        ? { kind: "bezier", c1: m(k.curve.c1), c2: m(k.curve.c2) }
        : k.curve.kind === "arc"
          ? { kind: "arc", bulge: -k.curve.bulge }
          : k.curve.kind === "free"
            ? { ...k.curve, points: k.curve.points.map(m) }
            : k.curve,
  }));
}

/** desloca/escala os tempos de uma faixa */
export function retimeKeyframes(kfs: Keyframe[], fn: (t: number) => number): Keyframe[] {
  return kfs.map((k) => ({ ...k, t: Math.max(0, fn(k.t)) })).sort((a, b) => a.t - b.t);
}

/** tempos ocupados por todos os participantes de uma cena (para sincronizar) */
export function sceneKeyTimes(scene: Scene): number[] {
  const s = new Set<number>();
  for (const tr of Object.values(scene.tracks)) for (const k of tr.keyframes) s.add(Math.round(k.t * 1000) / 1000);
  return [...s].sort((a, b) => a - b);
}

/**
 * Ajusta o tempo de chegada de cada trecho para que a velocidade não passe de `maxSpeed`
 * (mantém o instante do primeiro keyframe). Útil para "tempo insuficiente".
 */
export function fitToSpeed(kfs: Keyframe[], maxSpeed: number): Keyframe[] {
  if (kfs.length < 2 || maxSpeed <= 0) return kfs;
  const out = kfs.map((k) => ({ ...k }));
  for (let i = 0; i < out.length - 1; i++) {
    const L = segment(kfs, i).len;
    const need = L / maxSpeed;
    const span = out[i + 1].t - out[i].t;
    if (span < need) {
      const shift = need - span;
      for (let j = i + 1; j < out.length; j++) out[j].t += shift;
    }
  }
  return out;
}
