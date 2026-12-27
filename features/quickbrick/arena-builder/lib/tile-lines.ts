import type { Rot, Shape, Tile } from "./types";

/** largura da linha, cm */
export const LINE_W = 1.5;

/**
 * Ladrilhos de "Sugestões de Ladrilhos" (OBR, v1.0), em cm e na orientação
 * das pranchas: a linha entra pela borda de baixo (centro em x = 15).
 */
export const TILE_PATHS: Partial<Record<Shape, string>> = {
  straight: "M15 0V30",
  silver: "M15 0V30",
  black: "M15 0V30",
  curve: "M15 0C15 9 21 15 30 15",
  tee: "M0 15H30M15 15V30",
  cross: "M0 15H30M15 0V30",
  start: "M15 15V0",
  finish: "M15 30V15",

  // atravessam (baixo → cima)
  deadEnd: "M15 30V15M7.5 15H22.5",
  dashed: "M15 0V2.5M15 12.5V17.5M15 27.5V30",
  spike: "M15 30V20L10 15L15 10V0",
  wave: "M15 30V26.5C15 23 19 22.5 19 19C19 16.5 17 15 15 15C13 15 11 13.5 11 11C11 7.5 15 7 15 3.5V0",
  zigzag: "M15 0V1L17.2 3.2L12.8 7.6L17.2 12L12.8 16.4L17.2 20.8L12.8 25.2L15 27.4V30",
  chevron: "M15 30L22.5 22.5L8.5 8.5L15 2V0",
  steps: "M15 30V26H19V15H11V4H15V0",
  stairs: "M15 30V26H21V20H27V10H21V4H15V0",
  meander: "M15 30V28.5H8.25V19.5H15V10.5H8.25V1.5H15V0",
  vee: "M15 30L29 15L15 0",
  uturn: "M15 0.75H29.25V29.25H15",
  // viram (baixo → direita)
  corner: "M15 30V15H30",
  diagonal: "M15 30L30 15",
  chamfer: "M15 30V21.5L21.5 15H30",
  jog: "M15 30V20H20V15H30",
  hook: "M15 30V19H11V11H21V15H30",
  edgeCorner: "M15 29.25H29.25V15",
  // laços
  loop: "M15 30V24A9 9 0 1 1 24 15H30",
  frame: "M15 30V22H6V6H24V15H30",
  ring: "M15 30V24M24 15H30M15 24A9 9 0 1 1 15 6A9 9 0 1 1 15 24",
  ringCut: "M15 30V24M24 15H30M15 6A9 9 0 1 1 6 15M6 15H15V6",
  // duas linhas independentes
  doubleDiag: "M15 0L0 15M15 30L30 15",
  curveDiag: "M15 0A15 15 0 0 1 0 15M15 30L30 15",
};

type P = [number, number];

/** caminho SVG (M L H V C A) → polilinhas em cm, para calcular distância até a linha */
export function flattenPath(d: string): P[][] {
  const out: P[][] = [];
  let cur: P[] = [];
  let x = 0;
  let y = 0;
  const to = (nx: number, ny: number) => {
    x = nx;
    y = ny;
    cur.push([x, y]);
  };
  for (const [, cmd, args] of d.matchAll(/([MLHVCA])([^MLHVCA]*)/g)) {
    const n = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (cmd === "M") {
      if (cur.length > 1) out.push(cur);
      cur = [];
      to(n[0], n[1]);
    } else if (cmd === "L") for (let i = 0; i < n.length; i += 2) to(n[i], n[i + 1]);
    else if (cmd === "H") n.forEach((v) => to(v, y));
    else if (cmd === "V") n.forEach((v) => to(x, v));
    else if (cmd === "C")
      for (let i = 0; i < n.length; i += 6) {
        const [x0, y0] = [x, y];
        const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const u = 1 - t;
          to(u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3, u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3);
        }
      }
    else
      // os arcos das pranchas são circulares: raio, raio, 0, arco maior, sentido, fim
      for (let i = 0; i < n.length; i += 7) {
        const [r, , , large, sweep, ex, ey] = n.slice(i, i + 7);
        const [x0, y0] = [x, y];
        const dx = (ex - x0) / 2;
        const dy = (ey - y0) / 2;
        const half = Math.hypot(dx, dy);
        const h = Math.sqrt(Math.max(0, r * r - half * half));
        const s = large === sweep ? -1 : 1;
        const cx = x0 + dx - (s * h * dy) / half;
        const cy = y0 + dy + (s * h * dx) / half;
        const a0 = Math.atan2(y0 - cy, x0 - cx);
        let da = Math.atan2(ey - cy, ex - cx) - a0;
        if (sweep && da < 0) da += 2 * Math.PI;
        if (!sweep && da > 0) da -= 2 * Math.PI;
        const steps = Math.max(4, Math.ceil(Math.abs(da) / 0.15));
        for (let k = 1; k <= steps; k++) to(cx + r * Math.cos(a0 + (da * k) / steps), cy + r * Math.sin(a0 + (da * k) / steps));
      }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** ponto do ladrilho (cm, sem giro) depois de girar `rot` quartos no sentido horário */
export function rotateInTile(x: number, y: number, rot: Rot): { x: number; y: number } {
  switch (rot) {
    case 1:
      return { x: 30 - y, y: x };
    case 2:
      return { x: 30 - x, y: 30 - y };
    case 3:
      return { x: y, y: 30 - x };
    default:
      return { x, y };
  }
}

/* ------------------------------------------------------------------ */
/*                     caminho do robô no ladrilho                    */
/* ------------------------------------------------------------------ */

/** meio de cada borda: 0 = N, 1 = L, 2 = S, 3 = O */
const SIDE_MID: P[] = [
  [15, 0],
  [30, 15],
  [15, 30],
  [0, 15],
];
const CENTER: P = [15, 15];
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

interface LineGraph {
  points: P[];
  links: number[][];
}

/** a linha do ladrilho como grafo: os trechos se ligam onde se tocam ou se cruzam */
function lineGraph(shape: Shape): LineGraph {
  const points: P[] = [];
  const links: number[][] = [];
  const node = (p: P) => {
    let i = points.findIndex((q) => dist(p, q) < 0.05);
    if (i < 0) {
      i = points.push(p) - 1;
      links.push([]);
    }
    return i;
  };
  const segments = flattenPath(TILE_PATHS[shape] ?? "").flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as [P, P]));
  segments.forEach(([a, b], i) => {
    const cuts = new Set([0, 1]);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    segments.forEach(([c, d], j) => {
      if (i === j) return;
      const ex = d[0] - c[0];
      const ey = d[1] - c[1];
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9) return;
      const u = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / det;
      const v = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / det;
      // folga: a ponta que encosta num arco fica a frações de milímetro da corda
      if (u > 0 && u < 1 && v > -0.02 && v < 1.02) cuts.add(u);
    });
    const at = [...cuts].sort((x, y) => x - y).map((u) => node([a[0] + dx * u, a[1] + dy * u]));
    at.slice(1).forEach((n, k) => {
      if (n === at[k]) return;
      links[n].push(at[k]);
      links[at[k]].push(n);
    });
  });
  return { points, links };
}

function shortest(g: LineGraph, from: number, to: number, ban = -1): P[] | null {
  const cost = g.points.map(() => Infinity);
  const prev = g.points.map(() => -1);
  const open = new Set([from]);
  cost[from] = 0;
  while (open.size) {
    const n = [...open].reduce((a, b) => (cost[b] < cost[a] ? b : a));
    open.delete(n);
    if (n === to) {
      const out: P[] = [];
      for (let i = n; i >= 0; i = prev[i]) out.unshift(g.points[i]);
      return out;
    }
    for (const m of g.links[n]) {
      const c = cost[n] + dist(g.points[n], g.points[m]);
      if (m === ban || c >= cost[m]) continue;
      cost[m] = c;
      prev[m] = n;
      open.add(m);
    }
  }
  return null;
}

export type Sign = "left" | "right" | "back";

/**
 * Por onde o robô passa de uma borda à outra, em cm no ladrilho já girado.
 * `null` é o centro (partida, chegada). Em círculos, `sign` escolhe o lado.
 * Voltar pela mesma borda (beco) vai até o centro e retorna.
 */
export function linePath(t: Tile, from: number | null, to: number | null, sign: Sign | null = null): { x: number; y: number }[] {
  const g = lineGraph(t.shape);
  const local = (side: number | null) => (side === null ? CENTER : SIDE_MID[(side - t.rot + 4) % 4]);
  const near = (p: P) => g.points.reduce((best, q, i) => (dist(p, q) < dist(p, g.points[best]) ? i : best), 0);
  const a = local(from);
  const b = local(to);
  let path: P[] | null;
  if (from !== null && from === to) {
    const go = shortest(g, near(a), near(CENTER)) ?? [CENTER];
    path = [...go, ...[...go].reverse().slice(1)];
  } else {
    path = shortest(g, near(a), near(b));
    if (path && (sign === "left" || sign === "right")) path = bySide(g, near(a), near(b), sign) ?? path;
  }
  // linha interrompida (tracejada): segue reto
  const full = path && path.length > 1 ? [a, ...path, b] : [a, b];
  return full.filter((p, i) => i === 0 || dist(p, full[i - 1]) > 0.01).map(([x, y]) => rotateInTile(x, y, t.rot));
}

/** no primeiro encontro de linhas, toma o ramo da esquerda ou da direita */
function bySide(g: LineGraph, from: number, to: number, sign: "left" | "right"): P[] | null {
  let prev = -1;
  let n = from;
  const lead: P[] = [g.points[from]];
  while (g.links[n].length <= 2) {
    const next = g.links[n].find((m) => m !== prev);
    if (next === undefined) return null;
    [prev, n] = [n, next];
    lead.push(g.points[n]);
  }
  const [hx, hy] = [g.points[n][0] - g.points[prev][0], g.points[n][1] - g.points[prev][1]];
  // positivo = à direita do sentido de marcha (y para baixo)
  const turn = (m: number) => hx * (g.points[m][1] - g.points[n][1]) - hy * (g.points[m][0] - g.points[n][0]);
  const branches = g.links[n].filter((m) => m !== prev).sort((x, y) => turn(x) - turn(y));
  const rest = shortest(g, sign === "left" ? branches[0] : branches[branches.length - 1], to, n);
  return rest && [...lead, ...rest];
}

/** pontos a cada `step` cm ao longo do caminho, com as pontas */
export function resample(path: { x: number; y: number }[], step: number) {
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}
