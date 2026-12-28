import type { Point } from "@/features/thinklab/types";
import { n } from "./svg";

/** Mancha do pincel: fina nas pontas, cheia no meio, mais fina onde a mão correu. */
export function brushPath(pts: Point[], width: number): string {
  if (pts.length < 2) return "";
  const lengths = pts.map((p, i) => (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  const mean = total / (pts.length - 1);
  const left: Point[] = [];
  const right: Point[] = [];
  let run = 0;
  let speed = 1;
  pts.forEach((p, i) => {
    run += lengths[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    speed = speed * 0.7 + Math.min(2, lengths[i] / mean) * 0.3;
    const taper = Math.min(1, 0.25 + run / (width * 3), 0.12 + (total - run) / (width * 4));
    const half = (width / 2) * taper * (1.25 - speed * 0.3);
    const nx = (-(b.y - a.y) / len) * half;
    const ny = ((b.x - a.x) / len) * half;
    left.push({ x: p.x + nx, y: p.y + ny });
    right.unshift({ x: p.x - nx, y: p.y - ny });
  });
  const smooth = (list: Point[]) => list.slice(1, -1).map((p, i) => `Q${n(p.x)} ${n(p.y)} ${n((p.x + list[i + 2].x) / 2)} ${n((p.y + list[i + 2].y) / 2)}`).join("");
  return `M${n(left[0].x)} ${n(left[0].y)}${smooth(left)}L${n(right[0].x)} ${n(right[0].y)}${smooth(right)}Z`;
}
