/**
 * .BUG — utilidades numéricas e geometria 2D dos laboratórios do seguidor de linha.
 *
 * Convenções (valem para todo o motor em `features/leagues/obr/bug`):
 * - Unidades em centímetros e segundos; ângulos em radianos.
 * - Mundo com y para cima; ângulo 0 aponta para +x e cresce no sentido anti-horário.
 * - O canvas/SVG tem y para baixo: a conversão fica na UI (`toScreen`).
 * - "Direita do robô" = vetor (sin θ, −cos θ).
 */

export type Vec = { x: number; y: number };

export function clamp(v: number, min: number, max: number) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Normaliza um ângulo para (−π, π]. */
export function wrapAngle(a: number) {
  let r = a % (2 * Math.PI);
  if (r <= -Math.PI) r += 2 * Math.PI;
  if (r > Math.PI) r -= 2 * Math.PI;
  return r;
}

/** Gerador pseudoaleatório determinístico (mulberry32): mesma seed, mesmo ruído. */
export function createRng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Normal padrão (Box-Muller). */
  const gaussian = () => {
    const u = Math.max(next(), 1e-12);
    const v = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return { next, gaussian };
}

export type Rng = ReturnType<typeof createRng>;

/** Polilinha com comprimento acumulado (para progresso no percurso). */
export type Polyline = { points: Vec[]; cumulative: number[]; length: number };

export function makePolyline(points: Vec[]): Polyline {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    cumulative.push(cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { points, cumulative, length: cumulative[cumulative.length - 1] ?? 0 };
}

export type Closest = {
  /** Distância (sempre ≥ 0) do ponto à linha. */
  distance: number;
  /** Distância percorrida ao longo da linha até o ponto mais próximo. */
  along: number;
  /** Direção da linha no ponto mais próximo (rad). */
  heading: number;
  point: Vec;
};

/** Ponto mais próximo de `p` na polilinha. */
export function closestOnPolyline(line: Polyline, p: Vec): Closest {
  const pts = line.points;
  let best: Closest = { distance: Infinity, along: 0, heading: 0, point: pts[0] };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1);
    const qx = a.x + dx * t;
    const qy = a.y + dy * t;
    const d = Math.hypot(p.x - qx, p.y - qy);
    if (d < best.distance) {
      best = {
        distance: d,
        along: line.cumulative[i - 1] + Math.sqrt(len2) * t,
        heading: Math.atan2(dy, dx),
        point: { x: qx, y: qy },
      };
    }
  }
  return best;
}

/** Ponto do robô num referencial local (frente, direita) → mundo. */
export function localToWorld(pose: { x: number; y: number; theta: number }, forward: number, right: number): Vec {
  const c = Math.cos(pose.theta);
  const s = Math.sin(pose.theta);
  return { x: pose.x + forward * c + right * s, y: pose.y + forward * s - right * c };
}
