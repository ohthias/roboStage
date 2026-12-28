import type { Box, DrawItem, Item, Point, ShapeItem, Tone } from "@/features/thinklab/types";
import { newId } from "./board";
import { pointsBox } from "./geometry";

/** O que a caneta, o marca-texto, o pincel e a borracha fazem, sem tela. */
export type Pen = { kind: "pen" | "marker" | "brush"; tone: Tone; weight: number; /** Traço torto vira reta, círculo, retângulo… */ tidy: boolean };

/** Troca de ponta. O marca-texto nasce amarelo: em tinta ele só suja o papel. */
export function withKind(pen: Pen, kind: Pen["kind"]): Pen {
  const tone = kind === "marker" && pen.tone === "ink" ? "yellow" : pen.kind === "marker" && kind !== "marker" && pen.tone === "yellow" ? "ink" : pen.tone;
  return { ...pen, kind, tone };
}

/** Pontos na folha → traço guardado em fração da própria caixa. */
export function strokeItem(points: Point[], pen: Pen, id = newId()): DrawItem | null {
  if (points.length < 2) return null;
  // Traço muito longo perde pontos por igual, e não o fim (o quadro salvo aceita até 3000).
  const step = Math.ceil(points.length / 1500);
  if (step > 1) points = points.filter((_, i) => i % step === 0 || i === points.length - 1);
  const b = pointsBox(points);
  return {
    id,
    type: "draw",
    ...b,
    points: points.map((p) => [b.w ? (p.x - b.x) / b.w : 0, b.h ? (p.y - b.y) / b.h : 0]),
    fill: "none",
    tone: pen.tone,
    weight: pen.weight,
    ...(pen.kind === "pen" ? {} : { pen: pen.kind }),
  };
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Quanto o traço foge, em média, de um contorno, em fração do tamanho dele. */
function error(points: Point[], b: Box, away: (x: number, y: number) => number) {
  return points.reduce((s, p) => s + Math.abs(away(((p.x - b.x) / b.w) * 2 - 1, ((p.y - b.y) / b.h) * 2 - 1)), 0) / points.length;
}

/**
 * "Endireitar": o traço que parece uma reta, um círculo, um retângulo ou um
 * losango vira a forma de verdade, que recebe texto e setas. Na dúvida, devolve
 * `null` e o traço fica como foi feito.
 */
export function tidyStroke(points: Point[], pen: Pen): Item | null {
  if (points.length < 4) return null;
  const b = pointsBox(points);
  const [first, last] = [points[0], points[points.length - 1]];
  const total = points.reduce((s, p, i) => (i ? s + dist(p, points[i - 1]) : 0), 0);
  if (total < 24) return null;
  if (dist(first, last) / total > 0.94) {
    // Quase na horizontal ou na vertical: fica exata.
    const [dx, dy] = [Math.abs(last.x - first.x), Math.abs(last.y - first.y)];
    const end = dy < dx * 0.07 ? { x: last.x, y: first.y } : dx < dy * 0.07 ? { x: first.x, y: last.y } : last;
    return strokeItem([first, end], pen);
  }
  if (dist(first, last) > Math.hypot(b.w, b.h) * 0.28 || b.w < 24 || b.h < 24) return null;
  const ellipse = error(points, b, (x, y) => Math.hypot(x, y) - 1);
  const rect = error(points, b, (x, y) => Math.max(Math.abs(x), Math.abs(y)) - 1);
  const diamond = error(points, b, (x, y) => (Math.abs(x) + Math.abs(y) - 1) * 0.75);
  const best = Math.min(ellipse, rect, diamond);
  if (best > 0.13) return null;
  const shape: ShapeItem["shape"] = best === ellipse ? "ellipse" : best === rect ? "card" : "diamond";
  let { x, y, w, h } = b;
  if (shape === "ellipse" && Math.abs(w - h) < Math.max(w, h) * 0.16) {
    const d = (w + h) / 2;
    [x, y, w, h] = [x + (w - d) / 2, y + (h - d) / 2, d, d];
  }
  return { id: newId(), type: "shape", shape, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), text: "", tone: pen.tone, fill: "paper", size: 15, align: "center" };
}
