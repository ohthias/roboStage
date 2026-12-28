import type { Box, Item, LineItem, Point, ShapeItem, ShapeKind, Side } from "@/features/thinklab/types";

const r = (n: number) => Math.round(n * 100) / 100;

export const center = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** Contorno de cada forma. "card" é o canto recortado da Stage UI. */
export function shapePath(kind: ShapeKind, b: Box): string {
  const { x, y, w, h } = b;
  const R = x + w;
  const B = y + h;
  switch (kind) {
    case "card": {
      const c = r(Math.min(16, w / 3, h / 3));
      const s = Math.min(3, c);
      return `M${r(x + c)} ${r(y)}H${r(R - s)}Q${r(R)} ${r(y)} ${r(R)} ${r(y + s)}V${r(B - c)}Q${r(R)} ${r(B)} ${r(R - c)} ${r(B)}H${r(x + s)}Q${r(x)} ${r(B)} ${r(x)} ${r(B - s)}V${r(y + c)}Q${r(x)} ${r(y)} ${r(x + c)} ${r(y)}Z`;
    }
    case "rect":
      return `M${r(x)} ${r(y)}H${r(R)}V${r(B)}H${r(x)}Z`;
    case "pill": {
      const c = r(Math.min(w, h) / 2);
      return `M${r(x + c)} ${r(y)}H${r(R - c)}A${c} ${c} 0 0 1 ${r(R - c)} ${r(B)}H${r(x + c)}A${c} ${c} 0 0 1 ${r(x + c)} ${r(y)}Z`;
    }
    case "diamond":
      return `M${r(x + w / 2)} ${r(y)}L${r(R)} ${r(y + h / 2)}L${r(x + w / 2)} ${r(B)}L${r(x)} ${r(y + h / 2)}Z`;
    case "ellipse":
      return `M${r(x)} ${r(y + h / 2)}A${r(w / 2)} ${r(h / 2)} 0 0 1 ${r(R)} ${r(y + h / 2)}A${r(w / 2)} ${r(h / 2)} 0 0 1 ${r(x)} ${r(y + h / 2)}Z`;
    case "input": {
      const s = r(Math.min(26, w * 0.2));
      return `M${r(x + s)} ${r(y)}H${r(R)}L${r(R - s)} ${r(B)}H${r(x)}Z`;
    }
    case "data": {
      const e = r(Math.min(14, h / 5));
      return `M${r(x)} ${r(y + e)}A${r(w / 2)} ${e} 0 0 1 ${r(R)} ${r(y + e)}V${r(B - e)}A${r(w / 2)} ${e} 0 0 1 ${r(x)} ${r(B - e)}Z`;
    }
    case "doc": {
      const v = r(Math.min(14, h * 0.18));
      return `M${r(x)} ${r(y)}H${r(R)}V${r(B - v)}Q${r(x + w * 0.75)} ${r(B - v * 2.4)} ${r(x + w / 2)} ${r(B - v)}T${r(x)} ${r(B - v)}Z`;
    }
    case "note": {
      const f = r(Math.min(20, w / 4, h / 4));
      return `M${r(x)} ${r(y)}H${r(R)}V${r(B - f)}L${r(R - f)} ${r(B)}H${r(x)}Z`;
    }
    case "cloud": {
      const p = (fx: number, fy: number) => `${r(x + w * fx)} ${r(y + h * fy)}`;
      return `M${p(0.22, 0.95)}C${p(-0.03, 0.97)} ${p(-0.05, 0.52)} ${p(0.16, 0.5)}C${p(0.1, 0.16)} ${p(0.4, 0.08)} ${p(0.47, 0.24)}C${p(0.55, -0.1)} ${p(0.88, 0.02)} ${p(0.83, 0.38)}C${p(1.05, 0.42)} ${p(1.04, 0.95)} ${p(0.8, 0.95)}Z`;
    }
    case "hexagon": {
      const s = r(Math.min(26, w * 0.18));
      return `M${r(x + s)} ${r(y)}H${r(R - s)}L${r(R)} ${r(y + h / 2)}L${r(R - s)} ${r(B)}H${r(x + s)}L${r(x)} ${r(y + h / 2)}Z`;
    }
    case "triangle":
      return `M${r(x + w / 2)} ${r(y)}L${r(R)} ${r(B)}H${r(x)}Z`;
    case "ticket": {
      const c = r(Math.min(9, h / 5));
      const m = y + h / 2;
      return `M${r(x)} ${r(y)}H${r(R)}V${r(m - c)}A${c} ${c} 0 0 0 ${r(R)} ${r(m + c)}V${r(B)}H${r(x)}V${r(m + c)}A${c} ${c} 0 0 0 ${r(x)} ${r(m - c)}Z`;
    }
    case "folder": {
      const t = tabHeight(b);
      const m = Math.min(w * 0.42, 90);
      return `M${r(x)} ${r(y)}H${r(x + m)}L${r(x + m + t)} ${r(y + t)}H${r(R)}V${r(B - 10)}Q${r(R)} ${r(B)} ${r(R - 10)} ${r(B)}H${r(x)}Z`;
    }
    case "bubble": {
      const t = tailHeight(b);
      const c = r(Math.min(14, w / 4, (h - t) / 3));
      const f = B - t;
      const at = x + Math.min(24, w * 0.18);
      return `M${r(x + c)} ${r(y)}H${r(R - c)}Q${r(R)} ${r(y)} ${r(R)} ${r(y + c)}V${r(f - c)}Q${r(R)} ${r(f)} ${r(R - c)} ${r(f)}H${r(at + t * 1.3)}L${r(at)} ${r(B)}V${r(f)}H${r(x + c)}Q${r(x)} ${r(f)} ${r(x)} ${r(f - c)}V${r(y + c)}Q${r(x)} ${r(y)} ${r(x + c)} ${r(y)}Z`;
    }
    case "chevron": {
      const s = notch(b);
      return `M${r(x)} ${r(y)}H${r(R - s)}L${r(R)} ${r(y + h / 2)}L${r(R - s)} ${r(B)}H${r(x)}L${r(x + s)} ${r(y + h / 2)}Z`;
    }
    case "arrow": {
      const s = Math.min(w * 0.4, h * 0.6);
      const q = h * 0.2;
      return `M${r(x)} ${r(y + q)}H${r(R - s)}V${r(y)}L${r(R)} ${r(y + h / 2)}L${r(R - s)} ${r(B)}V${r(B - q)}H${r(x)}Z`;
    }
    case "burst": {
      const pts = Array.from({ length: 28 }, (_, i) => {
        const a = (Math.PI / 14) * i - Math.PI / 2;
        const k = i % 2 ? 0.41 : 0.5;
        return `${r(x + w / 2 + Math.cos(a) * w * k)} ${r(y + h / 2 + Math.sin(a) * h * k)}`;
      });
      return `M${pts.join("L")}Z`;
    }
    case "octagon": {
      const s = Math.min(w, h) * 0.29;
      return `M${r(x + s)} ${r(y)}H${r(R - s)}L${r(R)} ${r(y + s)}V${r(B - s)}L${r(R - s)} ${r(B)}H${r(x + s)}L${r(x)} ${r(B - s)}V${r(y + s)}Z`;
    }
    case "delay": {
      const c = r(Math.min(h / 2, w / 2));
      return `M${r(x)} ${r(y)}H${r(R - c)}A${c} ${r(h / 2)} 0 0 1 ${r(R - c)} ${r(B)}H${r(x)}Z`;
    }
    case "gear": {
      const pts = Array.from({ length: 40 }, (_, i) => {
        const a = (Math.PI / 20) * (i + 0.5) - Math.PI / 2;
        const k = i % 4 < 2 ? 0.5 : 0.41;
        return `${r(x + w / 2 + Math.cos(a) * w * k)} ${r(y + h / 2 + Math.sin(a) * h * k)}`;
      });
      return `M${pts.join("L")}Z`;
    }
    case "brick": {
      const t = studHeight(b);
      const count = Math.max(2, Math.round(w / 40));
      const step = w / count;
      const top = Array.from({ length: count }, (_, i) => `H${r(x + step * (i + 0.24))}V${r(y)}H${r(x + step * (i + 0.76))}V${r(y + t)}`).join("");
      return `M${r(x)} ${r(y + t)}${top}H${r(R)}V${r(B)}H${r(x)}Z`;
    }
    case "flag": {
      const s = notch(b);
      return `M${r(x)} ${r(y)}H${r(R)}L${r(R - s)} ${r(y + h / 2)}L${r(R)} ${r(B)}H${r(x)}Z`;
    }
    case "frame":
      return shapePath("card", b);
  }
}

const tabHeight = (b: Box) => Math.min(12, b.h * 0.2);
const tailHeight = (b: Box) => Math.min(16, b.h * 0.24);
const studHeight = (b: Box) => Math.min(8, b.h * 0.16);
const notch = (b: Box) => Math.min(22, b.w * 0.16);
/** Faixa do nome no alto da moldura. */
export const FRAME_HEAD = 30;

/** Traços internos (tampa do cilindro, dobra da nota). */
export function shapeDetail(kind: ShapeKind, b: Box): string | null {
  const { x, y, w, h } = b;
  if (kind === "data") {
    const e = r(Math.min(14, h / 5));
    return `M${r(x)} ${r(y + e)}A${r(w / 2)} ${e} 0 0 0 ${r(x + w)} ${r(y + e)}`;
  }
  if (kind === "note") {
    const f = r(Math.min(20, w / 4, h / 4));
    return `M${r(x + w)} ${r(y + h - f)}H${r(x + w - f)}V${r(y + h)}`;
  }
  return null;
}

/** Área útil do texto. */
export function textBox(kind: ShapeKind, b: Box): Box {
  const inset = (l: number, t: number, right = l, bottom = t): Box => ({ x: b.x + l, y: b.y + t, w: Math.max(10, b.w - l - right), h: Math.max(10, b.h - t - bottom) });
  switch (kind) {
    case "diamond":
      return inset(b.w * 0.2, b.h * 0.2);
    case "ellipse":
      return inset(b.w * 0.13, b.h * 0.13);
    case "input":
      return inset(Math.min(26, b.w * 0.2) + 4, 8);
    case "data":
      return inset(12, Math.min(14, b.h / 5) * 2, 12, 8);
    case "doc":
      return inset(14, 8, 14, Math.min(14, b.h * 0.18) * 1.6);
    case "cloud":
      return inset(b.w * 0.16, b.h * 0.24, b.w * 0.16, b.h * 0.1);
    case "hexagon":
      return inset(Math.min(26, b.w * 0.18) + 2, 8);
    case "folder":
      return inset(14, tabHeight(b) + 8, 14, 8);
    case "bubble":
      return inset(14, 8, 14, tailHeight(b) + 8);
    case "chevron":
      return inset(notch(b) + 6, 8);
    case "arrow":
      return inset(12, b.h * 0.2 + 4, Math.min(b.w * 0.4, b.h * 0.6) * 0.6, b.h * 0.2 + 4);
    case "burst":
      return inset(b.w * 0.2, b.h * 0.2);
    case "gear":
      return inset(b.w * 0.2, b.h * 0.2);
    case "octagon":
      return inset(b.w * 0.12, b.h * 0.12);
    case "delay":
      return inset(14, 8, Math.min(b.h / 2, b.w / 2) * 0.6 + 6);
    case "brick":
      return inset(12, studHeight(b) + 8, 12, 8);
    case "flag":
      return inset(14, 8, notch(b) + 6);
    case "frame":
      return { x: b.x + 14, y: b.y, w: Math.max(10, b.w - 28), h: FRAME_HEAD };
    case "triangle":
      return inset(b.w * 0.24, b.h * 0.42, b.w * 0.24, 8);
    default:
      return inset(14, 10);
  }
}

const NORMAL: Record<Side, Point> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
export const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };

export function port(item: Item, side: Side): Point {
  const c = center(item);
  const kind = item.type === "shape" ? (item as ShapeItem).shape : "rect";
  let dx = 0;
  if (kind === "input") dx = Math.min(26, item.w * 0.2) / 2;
  if (kind === "triangle") dx = item.w / 4;
  if (item.type === "text") dx = -6;
  if (kind === "chevron" && side === "left") dx = notch(item);
  if (kind === "flag" && side === "right") dx = notch(item);
  if (side === "top") return { x: c.x, y: item.y };
  if (side === "bottom") return { x: c.x, y: item.y + item.h - (kind === "doc" ? Math.min(14, item.h * 0.18) : kind === "bubble" ? tailHeight(item) : 0) };
  if (side === "left") return { x: item.x + dx, y: c.y };
  return { x: item.x + item.w - dx, y: c.y };
}

/** Onde a reta que vem de `from` encontra a borda. */
function edgeToward(item: Item, from: Point): Point {
  const c = center(item);
  const dx = from.x - c.x;
  const dy = from.y - c.y;
  if (!dx && !dy) return c;
  const kind = item.type === "shape" ? (item as ShapeItem).shape : "rect";
  const [hw, hh] = [item.w / 2 || 1, item.h / 2 || 1];
  const t =
    kind === "ellipse"
      ? 1 / Math.hypot(dx / hw, dy / hh)
      : kind === "diamond"
        ? 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh)
        : Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

/** Lados que deixam o caminho mais curto entre duas caixas. */
export function autoSides(a: Box, b: Box): [Side, Side] {
  const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  const [ca, cb] = [center(a), center(b)];
  if (gapY >= gapX) return cb.y >= ca.y ? ["bottom", "top"] : ["top", "bottom"];
  return cb.x >= ca.x ? ["right", "left"] : ["left", "right"];
}

export type LineGeometry = {
  points: Point[];
  /** Só na curva: pontos de controle entre o primeiro e o último ponto. */
  curve?: [Point, Point];
  labelAt: Point;
  /** Lados por onde ela sai e chega. */
  sides?: [Side, Side];
  /** Alça que move o trecho do meio (cotovelo). */
  bendAt?: { point: Point; axis: "x" | "y" };
};

const STUB = 20;
const isVertical = (s: Side) => s === "top" || s === "bottom";

/** Caminho da linha a partir das pontas (e dos itens em que elas estão presas). */
export function lineGeometry(line: LineItem, find: (id: string) => Item | undefined): LineGeometry {
  const itemA = line.a.item ? find(line.a.item) : undefined;
  const itemB = line.b.item ? find(line.b.item) : undefined;
  const boxA: Box = itemA ?? { x: line.a.x, y: line.a.y, w: 0, h: 0 };
  const boxB: Box = itemB ?? { x: line.b.x, y: line.b.y, w: 0, h: 0 };

  if (line.route === "straight") {
    const from = itemB ? center(itemB) : { x: line.b.x, y: line.b.y };
    const to = itemA ? center(itemA) : { x: line.a.x, y: line.a.y };
    const p0 = itemA ? (line.a.side ? port(itemA, line.a.side) : edgeToward(itemA, from)) : to;
    const p1 = itemB ? (line.b.side ? port(itemB, line.b.side) : edgeToward(itemB, to)) : from;
    return { points: [p0, p1], labelAt: { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 } };
  }

  const auto = autoSides(boxA, boxB);
  const s0 = line.a.side ?? auto[0];
  const s1 = line.b.side ?? (line.a.side && !line.b.side ? autoFor(boxA, boxB, s0) : auto[1]);
  const p0 = itemA ? port(itemA, s0) : { x: line.a.x, y: line.a.y };
  const p1 = itemB ? port(itemB, s1) : { x: line.b.x, y: line.b.y };

  if (line.route === "curve") {
    const reach = Math.max(28, (isVertical(s0) ? Math.abs(p1.y - p0.y) : Math.abs(p1.x - p0.x)) * 0.5);
    const c0 = { x: p0.x + NORMAL[s0].x * reach, y: p0.y + NORMAL[s0].y * reach };
    const c1 = { x: p1.x + NORMAL[s1].x * reach, y: p1.y + NORMAL[s1].y * reach };
    const mid = (k: "x" | "y") => (p0[k] + 3 * c0[k] + 3 * c1[k] + p1[k]) / 8;
    return { points: [p0, p1], sides: [s0, s1], curve: [c0, c1], labelAt: { x: mid("x"), y: mid("y") } };
  }

  // O cotovelo é resolvido na vertical; na horizontal, os eixos trocam.
  const flip = !isVertical(s0);
  const t = (p: Point): Point => (flip ? { x: p.y, y: p.x } : p);
  const P0 = t(p0);
  const P1 = t(p1);
  const d0 = flip ? NORMAL[s0].x : NORMAL[s0].y;
  const n1 = flip ? { x: NORMAL[s1].y, y: NORMAL[s1].x } : NORMAL[s1];
  const same = isVertical(s0) === isVertical(s1);
  let pts: Point[];
  let bend: { point: Point; axis: "x" | "y" } | undefined;

  if (same && n1.y === -d0 && (P1.y - P0.y) * d0 >= STUB) {
    // Frente a frente: sai, cruza no meio, entra.
    const y = line.bend ?? (P0.y + P1.y) / 2;
    pts = [P0, { x: P0.x, y }, { x: P1.x, y }, P1];
    if (Math.abs(P0.x - P1.x) > 1) bend = { point: { x: (P0.x + P1.x) / 2, y }, axis: "y" };
  } else if (same && n1.y === d0) {
    // Mesmo lado: contorna por fora.
    const y = line.bend ?? (d0 > 0 ? Math.max(P0.y, P1.y) : Math.min(P0.y, P1.y)) + d0 * 32;
    pts = [P0, { x: P0.x, y }, { x: P1.x, y }, P1];
    bend = { point: { x: (P0.x + P1.x) / 2, y }, axis: "y" };
  } else if (!same && line.bend === undefined && (P1.y - P0.y) * d0 > 0 && (P0.x - P1.x) * n1.x > 0) {
    pts = [P0, { x: P0.x, y: P1.y }, P1];
  } else if (!same) {
    // Lado com topo (ou o contrário) passando por um corredor.
    const y = line.bend ?? P0.y + d0 * 32;
    const x = P1.x + n1.x * STUB;
    pts = [P0, { x: P0.x, y }, { x, y }, { x, y: P1.y }, P1];
    bend = { point: { x: (P0.x + x) / 2, y }, axis: "y" };
  } else {
    // De costas: sai, dá a volta e entra.
    const y0 = P0.y + d0 * STUB;
    const y1 = P1.y + n1.y * STUB;
    const x = line.bend ?? (Math.abs(P0.x - P1.x) > 80 ? (P0.x + P1.x) / 2 : Math.max(P0.x, P1.x) + 110);
    pts = [P0, { x: P0.x, y: y0 }, { x, y: y0 }, { x, y: y1 }, { x: P1.x, y: y1 }, P1];
    bend = { point: { x, y: (y0 + y1) / 2 }, axis: "x" };
  }

  const points = simplify(pts.map(t));
  return {
    points,
    sides: [s0, s1],
    labelAt: longestMiddle(points),
    bendAt: bend && { point: t(bend.point), axis: flip ? (bend.axis === "x" ? "y" : "x") : bend.axis },
  };
}

/** Só a saída foi escolhida: o outro lado é o que recebe melhor. */
function autoFor(a: Box, b: Box, s0: Side): Side {
  const [ca, cb] = [center(a), center(b)];
  if (isVertical(s0)) {
    if ((cb.y - ca.y) * NORMAL[s0].y > (a.h + b.h) / 2) return OPPOSITE[s0];
    return cb.x > ca.x ? "left" : "right";
  }
  if ((cb.x - ca.x) * NORMAL[s0].x > (a.w + b.w) / 2) return OPPOSITE[s0];
  return cb.y > ca.y ? "top" : "bottom";
}

function simplify(pts: Point[]) {
  const out: Point[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.5 && Math.abs(last.y - p.y) < 0.5) continue;
    const prev = out[out.length - 2];
    if (prev && last && ((Math.abs(prev.x - last.x) < 0.5 && Math.abs(last.x - p.x) < 0.5) || (Math.abs(prev.y - last.y) < 0.5 && Math.abs(last.y - p.y) < 0.5))) out.pop();
    out.push(p);
  }
  return out.length > 1 ? out : [pts[0], pts[pts.length - 1]];
}

function longestMiddle(pts: Point[]): Point {
  let best = { len: -1, at: pts[0] };
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (len > best.len + 1) best = { len, at: { x: (pts[i].x + pts[i - 1].x) / 2, y: (pts[i].y + pts[i - 1].y) / 2 } };
  }
  return best.at;
}

/** Caminho SVG com cantos arredondados. */
export function linePath(g: LineGeometry, radius = 9): string {
  const [p0, ...rest] = g.points;
  if (g.curve) {
    const [a, b] = g.curve;
    const end = rest[rest.length - 1];
    return `M${r(p0.x)} ${r(p0.y)}C${r(a.x)} ${r(a.y)} ${r(b.x)} ${r(b.y)} ${r(end.x)} ${r(end.y)}`;
  }
  let d = `M${r(p0.x)} ${r(p0.y)}`;
  for (let i = 1; i < g.points.length; i++) {
    const p = g.points[i];
    const next = g.points[i + 1];
    if (!next) {
      d += `L${r(p.x)} ${r(p.y)}`;
      break;
    }
    const prev = g.points[i - 1];
    const l1 = Math.hypot(p.x - prev.x, p.y - prev.y);
    const l2 = Math.hypot(next.x - p.x, next.y - p.y);
    const c = Math.min(radius, l1 / 2, l2 / 2);
    d += `L${r(p.x + ((prev.x - p.x) / l1) * c)} ${r(p.y + ((prev.y - p.y) / l1) * c)}Q${r(p.x)} ${r(p.y)} ${r(p.x + ((next.x - p.x) / l2) * c)} ${r(p.y + ((next.y - p.y) / l2) * c)}`;
  }
  return d;
}

/** Ângulo (rad) com que a linha chega em cada ponta. */
export function headAngle(g: LineGeometry, end: "a" | "b") {
  const pts = g.curve ? [g.points[0], ...g.curve, g.points[1]] : g.points;
  const [tip, from] = end === "b" ? [pts[pts.length - 1], pts[pts.length - 2]] : [pts[0], pts[1]];
  return Math.atan2(tip.y - from.y, tip.x - from.x);
}

export function itemBounds(item: Item, find: (id: string) => Item | undefined): Box {
  if (item.type !== "line") return item.rot ? turnedBox(item, item.rot) : { x: item.x, y: item.y, w: item.w, h: item.h };
  const g = lineGeometry(item, find);
  return pointsBox(g.curve ? [...g.points, ...g.curve] : g.points);
}

export function turn(p: Point, around: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180;
  const [dx, dy] = [p.x - around.x, p.y - around.y];
  return { x: around.x + dx * Math.cos(a) - dy * Math.sin(a), y: around.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

/** Os quatro cantos da caixa, já inclinada. Ordem: nw, ne, se, sw. */
export const corners = (b: Box, rot = 0): Point[] =>
  [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }].map((p) => (rot ? turn(p, center(b), rot) : p));

const turnedBox = (b: Box, rot: number) => pointsBox(corners(b, rot));

export function pointsBox(pts: Point[]): Box {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function unionBox(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

export function boardBounds(items: Item[]): Box | null {
  const map = new Map(items.map((i) => [i.id, i]));
  return unionBox(items.map((i) => itemBounds(i, (id) => map.get(id))));
}

export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function segmentDistance(p: Point, a: Point, b: Point) {
  const len = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len)) : 0;
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

/** O ponto está em cima do item? Linhas e desenhos valem pelo traço. */
export function hits(item: Item, p: Point, tolerance: number, find: (id: string) => Item | undefined): boolean {
  let pts: Point[] | null = null;
  if (item.rot) p = turn(p, center(item), -item.rot);
  // A moldura se pega pelo nome ou pela borda: o meio é de quem está dentro.
  if (item.type === "shape" && item.shape === "frame" && p.y > item.y + FRAME_HEAD && p.y <= item.y + item.h + 2) {
    const near = tolerance + 1;
    return p.x >= item.x - near && p.x <= item.x + item.w + near && (p.x <= item.x + near || p.x >= item.x + item.w - near || p.y >= item.y + item.h - near);
  }
  if (item.type === "line") {
    const g = lineGeometry(item, find);
    pts = g.curve ? sampleCurve(g.points[0], g.curve[0], g.curve[1], g.points[1]) : g.points;
  } else if (item.type === "draw" && !(item.closed && item.fill !== "none")) {
    pts = item.points.map(([px, py]) => ({ x: item.x + px * item.w, y: item.y + py * item.h }));
    if (item.closed) pts.push(pts[0]);
  }
  if (pts) {
    for (let i = 1; i < pts.length; i++) if (segmentDistance(p, pts[i - 1], pts[i]) <= tolerance) return true;
    return false;
  }
  return p.x >= item.x - 2 && p.x <= item.x + item.w + 2 && p.y >= item.y - 2 && p.y <= item.y + item.h + 2;
}

export function sampleCurve(p0: Point, c0: Point, c1: Point, p1: Point, steps = 24): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const f = (k: "x" | "y") => u ** 3 * p0[k] + 3 * u * u * t * c0[k] + 3 * u * t * t * c1[k] + t ** 3 * p1[k];
    return { x: f("x"), y: f("y") };
  });
}
