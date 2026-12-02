/**
 * Geometria 2D pura (sem DOM), usada pelos editores, pelo verificador do StageMap,
 * pela detecção de colisões do StageMotion e pelo renderizador 3D.
 * Todas as medidas em mm.
 */
import { connections, sideGroups } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { TRACK_CELL_MM, type StageObject, type Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { objectSize } from "@/features/quickbrick/shared/lib/stage-core/spec";

export const deg2rad = (d: number) => (d * Math.PI) / 180;
export const rad2deg = (r: number) => (r * 180) / Math.PI;
export const normAngle = (a: number) => ((a % 360) + 360) % 360;
/** menor diferença angular de a para b, em graus (−180..180) */
export const angleDelta = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;
/** vetor "frente" de um ângulo (0° = +y, sentido horário) */
export const facing = (a: number): Vec2 => ({ x: -Math.sin(deg2rad(a)), y: Math.cos(deg2rad(a)) });
/** ângulo cuja frente aponta na direção (dx, dy) */
export const headingOf = (dx: number, dy: number) => normAngle(rad2deg(Math.atan2(-dx, dy)));

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const lerpPt = (a: Vec2, b: Vec2, u: number): Vec2 => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });

export function rotatePt(p: Vec2, c: Vec2, angleDeg: number): Vec2 {
  const r = deg2rad(angleDeg);
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

/* ------------------------------------------------------------------ */
/*                                formas                              */
/* ------------------------------------------------------------------ */

export type Shape2D = { type: "circle"; c: Vec2; r: number } | { type: "poly"; pts: Vec2[] };

/** retângulo orientado (centro, meia-largura, meia-profundidade, giro em graus) */
export function obb(cx: number, cy: number, w: number, d: number, rot: number): Vec2[] {
  const hw = w / 2;
  const hd = d / 2;
  const c = { x: cx, y: cy };
  return [
    { x: cx - hw, y: cy - hd },
    { x: cx + hw, y: cy - hd },
    { x: cx + hw, y: cy + hd },
    { x: cx - hw, y: cy + hd },
  ].map((p) => (rot ? rotatePt(p, c, rot) : p));
}

export function inflate(s: Shape2D, m: number): Shape2D {
  if (!m) return s;
  if (s.type === "circle") return { ...s, r: s.r + m };
  // aproximação: afasta cada vértice do centróide
  const c = centroid(s.pts);
  return {
    type: "poly",
    pts: s.pts.map((p) => {
      const L = dist(p, c) || 1;
      return { x: p.x + ((p.x - c.x) / L) * m * Math.SQRT2, y: p.y + ((p.y - c.y) / L) * m * Math.SQRT2 };
    }),
  };
}

export const centroid = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
});

export function shapeCenter(s: Shape2D): Vec2 {
  return s.type === "circle" ? s.c : centroid(s.pts);
}

export function shapeBounds(s: Shape2D) {
  if (s.type === "circle") return { minX: s.c.x - s.r, minY: s.c.y - s.r, maxX: s.c.x + s.r, maxY: s.c.y + s.r };
  return {
    minX: Math.min(...s.pts.map((p) => p.x)),
    minY: Math.min(...s.pts.map((p) => p.y)),
    maxX: Math.max(...s.pts.map((p) => p.x)),
    maxY: Math.max(...s.pts.map((p) => p.y)),
  };
}

/** pegada (planta) de um objeto do palco, usada nas colisões */
export function objectFootprint(o: StageObject): Shape2D {
  const { w, d } = objectSize(o);
  if (o.collision === "cylinder") return { type: "circle", c: { x: o.x, y: o.y }, r: Math.max(w, d) / 2 };
  return { type: "poly", pts: obb(o.x, o.y, w, d, o.rot) };
}

export function pointInPoly(p: Vec2, pts: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function pointInShape(p: Vec2, s: Shape2D) {
  return s.type === "circle" ? dist(p, s.c) <= s.r : pointInPoly(p, s.pts);
}

/** distância de um ponto a um segmento, e o parâmetro u do ponto mais próximo */
export function pointSegment(p: Vec2, a: Vec2, b: Vec2): { d: number; u: number; q: Vec2 } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L = dx * dx + dy * dy;
  let u = L ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L : 0;
  u = Math.max(0, Math.min(1, u));
  const q = { x: a.x + u * dx, y: a.y + u * dy };
  return { d: dist(p, q), u, q };
}

function segSeg(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(pointSegment(a, c, d).d, pointSegment(b, c, d).d, pointSegment(c, a, b).d, pointSegment(d, a, b).d);
}

export function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const o = (p: Vec2, q: Vec2, r: Vec2) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const o1 = o(a, b, c);
  const o2 = o(a, b, d);
  const o3 = o(c, d, a);
  const o4 = o(c, d, b);
  return o1 !== o2 && o3 !== o4;
}

/** penetração mínima por eixos separadores (SAT); ≤ 0 indica que não há sobreposição */
function satPenetration(A: Vec2[], B: Vec2[]): number {
  let min = Infinity;
  for (const P of [A, B]) {
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const q = P[(i + 1) % P.length];
      const nx = -(q.y - p.y);
      const ny = q.x - p.x;
      const L = Math.hypot(nx, ny) || 1;
      const ax = nx / L;
      const ay = ny / L;
      const proj = (pts: Vec2[]) => {
        let lo = Infinity;
        let hi = -Infinity;
        for (const v of pts) {
          const s = v.x * ax + v.y * ay;
          if (s < lo) lo = s;
          if (s > hi) hi = s;
        }
        return [lo, hi];
      };
      const [a0, a1] = proj(A);
      const [b0, b1] = proj(B);
      const overlap = Math.min(a1, b1) - Math.max(a0, b0);
      if (overlap <= 0) return 0;
      if (overlap < min) min = overlap;
    }
  }
  return min;
}

function polyDistance(A: Vec2[], B: Vec2[]): number {
  let m = Infinity;
  for (let i = 0; i < A.length; i++)
    for (let j = 0; j < B.length; j++) m = Math.min(m, segSeg(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length]));
  return m;
}

/**
 * Folga entre duas formas, em mm. Positiva = distância livre; negativa = sobreposição
 * (o valor absoluto estima a penetração).
 */
export function shapeGap(a: Shape2D, b: Shape2D): number {
  if (a.type === "circle" && b.type === "circle") return dist(a.c, b.c) - a.r - b.r;
  if (a.type === "poly" && b.type === "poly") {
    const pen = satPenetration(a.pts, b.pts);
    return pen > 0 ? -pen : polyDistance(a.pts, b.pts);
  }
  const c = (a.type === "circle" ? a : b) as Extract<Shape2D, { type: "circle" }>;
  const p = (a.type === "poly" ? a : b) as Extract<Shape2D, { type: "poly" }>;
  let m = Infinity;
  for (let i = 0; i < p.pts.length; i++) m = Math.min(m, pointSegment(c.c, p.pts[i], p.pts[(i + 1) % p.pts.length]).d);
  if (pointInPoly(c.c, p.pts)) return -(m + c.r);
  return m - c.r;
}

/** quanto da forma fica fora do retângulo [0,W]×[0,D] (0 = totalmente dentro) */
export function outsideAmount(s: Shape2D, W: number, D: number): number {
  const b = shapeBounds(s);
  return Math.max(0, -b.minX, -b.minY, b.maxX - W, b.maxY - D);
}

/* ------------------------------------------------------------------ */
/*                              polilinhas                            */
/* ------------------------------------------------------------------ */

export function polylineLength(pts: Vec2[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
  return L;
}

/** ponto e direção a uma distância `s` ao longo da polilinha */
export function pointAtLength(pts: Vec2[], s: number): { p: Vec2; dir: Vec2 } {
  if (pts.length === 1) return { p: pts[0], dir: { x: 0, y: 1 } };
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = dist(pts[i - 1], pts[i]);
    if (acc + L >= s || i === pts.length - 1) {
      const u = L ? Math.max(0, Math.min(1, (s - acc) / L)) : 0;
      return { p: lerpPt(pts[i - 1], pts[i], u), dir: L ? { x: (pts[i].x - pts[i - 1].x) / L, y: (pts[i].y - pts[i - 1].y) / L } : { x: 0, y: 1 } };
    }
    acc += L;
  }
  return { p: pts[pts.length - 1], dir: { x: 0, y: 1 } };
}

export function nearestOnPolyline(p: Vec2, pts: Vec2[]): { d: number; q: Vec2; s: number } {
  let best = { d: Infinity, q: pts[0], s: 0 };
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const r = pointSegment(p, pts[i - 1], pts[i]);
    const L = dist(pts[i - 1], pts[i]);
    if (r.d < best.d) best = { d: r.d, q: r.q, s: acc + r.u * L };
    acc += L;
  }
  return best;
}

/** espelha pontos em torno do eixo vertical x = cx */
export const mirrorX = (pts: Vec2[], cx: number) => pts.map((p) => ({ x: 2 * cx - p.x, y: p.y }));

/* ------------------------------------------------------------------ */
/*                    pista de seguidor de linha                      */
/* ------------------------------------------------------------------ */

const H = TRACK_CELL_MM / 2;
const SIDE: Vec2[] = [
  { x: 0, y: -H },
  { x: H, y: 0 },
  { x: 0, y: H },
  { x: -H, y: 0 },
];

/**
 * Linhas centrais aproximadas da pista (polilinhas em mm, origem no canto do palco).
 * Retas para lados opostos, quartos de círculo para lados vizinhos e raios ao centro
 * em cruzamentos e pontas. Os desenhos decorativos dos ladrilhos (zigue-zague, ondas)
 * são aproximados pela ligação principal entre as entradas.
 */
export function trackCenterlines(track: Project): Vec2[][] {
  const out: Vec2[][] = [];
  for (const b of track.boards) {
    b.tiles.forEach((t, i) => {
      if (t.shape === "empty" || !connections(t).length) return;
      const c = { x: (b.col + (i % 3)) * TRACK_CELL_MM + H, y: (b.row + Math.floor(i / 3)) * TRACK_CELL_MM + H };
      for (const g of sideGroups(t)) {
        const ends = g.map((s) => ({ x: c.x + SIDE[s].x, y: c.y + SIDE[s].y }));
        if (g.length === 1) out.push([ends[0], c]);
        else if (g.length === 2 && (g[0] + 2) % 4 === g[1]) out.push(ends);
        else if (g.length === 2) {
          // canto entre os dois lados vizinhos
          const corner = { x: c.x + SIDE[g[0]].x + SIDE[g[1]].x, y: c.y + SIDE[g[0]].y + SIDE[g[1]].y };
          const a0 = Math.atan2(ends[0].y - corner.y, ends[0].x - corner.x);
          let a1 = Math.atan2(ends[1].y - corner.y, ends[1].x - corner.x);
          let da = a1 - a0;
          while (da > Math.PI) da -= 2 * Math.PI;
          while (da < -Math.PI) da += 2 * Math.PI;
          a1 = a0 + da;
          const pts: Vec2[] = [];
          for (let k = 0; k <= 8; k++) {
            const a = a0 + (da * k) / 8;
            pts.push({ x: corner.x + Math.cos(a) * H, y: corner.y + Math.sin(a) * H });
          }
          out.push(pts);
        } else for (const e of ends) out.push([c, e]);
      }
    });
  }
  return out;
}

const key = (p: Vec2) => `${Math.round(p.x)}:${Math.round(p.y)}`;

export interface TrackSnap {
  line: number;
  q: Vec2;
  d: number;
}

export function nearestOnTrack(p: Vec2, lines: Vec2[][]): TrackSnap | null {
  let best: TrackSnap | null = null;
  lines.forEach((pts, line) => {
    const r = nearestOnPolyline(p, pts);
    if (!best || r.d < best.d) best = { line, q: r.q, d: r.d };
  });
  return best;
}

/**
 * Caminho mais curto sobre a pista entre os pontos da pista mais próximos de `a` e `b`
 * (Dijkstra sobre o grafo das linhas centrais). Retorna null se não houver ligação.
 */
export function routeOnTrack(a: Vec2, b: Vec2, lines: Vec2[][]): Vec2[] | null {
  if (!lines.length) return null;
  // divide cada linha em arestas entre vértices consecutivos
  const nodes = new Map<string, Vec2>();
  const adj = new Map<string, { to: string; w: number }[]>();
  const addEdge = (p: Vec2, q: Vec2) => {
    const kp = key(p);
    const kq = key(q);
    if (kp === kq) return;
    nodes.set(kp, p);
    nodes.set(kq, q);
    const w = dist(p, q);
    (adj.get(kp) ?? adj.set(kp, []).get(kp)!).push({ to: kq, w });
    (adj.get(kq) ?? adj.set(kq, []).get(kq)!).push({ to: kp, w });
  };
  const insertProjection = (p: Vec2) => {
    let best = { d: Infinity, li: -1, si: -1, q: p };
    lines.forEach((pts, li) => {
      for (let i = 1; i < pts.length; i++) {
        const r = pointSegment(p, pts[i - 1], pts[i]);
        if (r.d < best.d) best = { d: r.d, li, si: i, q: r.q };
      }
    });
    return best;
  };
  const pa = insertProjection(a);
  const pb = insertProjection(b);
  lines.forEach((pts, li) => {
    for (let i = 1; i < pts.length; i++) {
      const splits = [pa, pb].filter((s) => s.li === li && s.si === i).map((s) => s.q);
      const seq = [pts[i - 1], ...splits.sort((u, v) => dist(pts[i - 1], u) - dist(pts[i - 1], v)), pts[i]];
      for (let k = 1; k < seq.length; k++) addEdge(seq[k - 1], seq[k]);
    }
  });
  const start = key(pa.q);
  const goal = key(pb.q);
  if (start === goal) return [pa.q];
  const distTo = new Map<string, number>([[start, 0]]);
  const prev = new Map<string, string>();
  const done = new Set<string>();
  while (true) {
    let cur: string | null = null;
    let cd = Infinity;
    for (const [k, v] of distTo) if (!done.has(k) && v < cd) [cur, cd] = [k, v];
    if (cur === null) return null;
    if (cur === goal) break;
    done.add(cur);
    for (const e of adj.get(cur) ?? []) {
      const nd = cd + e.w;
      if (nd < (distTo.get(e.to) ?? Infinity)) {
        distTo.set(e.to, nd);
        prev.set(e.to, cur);
      }
    }
  }
  const path: Vec2[] = [];
  for (let k: string | undefined = goal; k; k = prev.get(k)) path.unshift(nodes.get(k)!);
  return path;
}

/** pontas soltas da pista (linhas que terminam sem ligação, fora de ladrilhos de início/fim) */
export function trackLooseEnds(lines: Vec2[][]): Vec2[] {
  const count = new Map<string, { p: Vec2; n: number }>();
  for (const pts of lines)
    for (const p of [pts[0], pts[pts.length - 1]]) {
      const k = key(p);
      const c = count.get(k);
      if (c) c.n++;
      else count.set(k, { p, n: 1 });
    }
  // um ponto no centro do ladrilho (raio de cruzamento) aparece várias vezes; ponta solta = aparece uma vez
  // e fica na borda de um ladrilho (múltiplo de 150 mm em uma coordenada, mas não o centro)
  return [...count.values()]
    .filter((c) => c.n === 1)
    .map((c) => c.p)
    .filter((p) => Math.round(p.x) % TRACK_CELL_MM === 0 || Math.round(p.y) % TRACK_CELL_MM === 0);
}
