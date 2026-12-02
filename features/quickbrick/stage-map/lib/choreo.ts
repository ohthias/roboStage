/** operações de coreografia sobre listas de keyframes (puras) */
import type { Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { dist, routeOnTrack } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { sampleTrack } from "@/features/quickbrick/stage-map/lib/interp";
import { newKeyframe, uid } from "@/features/quickbrick/stage-map/lib/model";
import type { Keyframe, SegmentCurve } from "@/features/quickbrick/stage-map/lib/show-types";

/** substitui o trecho que sai do keyframe `kid` por um caminho sobre a pista */
export function snapSegmentToTrack(kfs: Keyframe[], kid: string, lines: Vec2[][]): Keyframe[] | null {
  const i = kfs.findIndex((k) => k.id === kid);
  const a = kfs[i];
  const b = kfs[i + 1];
  if (!a || !b) return null;
  const route = routeOnTrack(a, b, lines);
  if (!route || route.length < 2) return null;
  return kfs.map((k, j) =>
    j === i
      ? { ...k, x: route[0].x, y: route[0].y, curve: { kind: "free", points: route.slice(1, -1), onTrack: true }, facing: "path", interp: k.interp === "smooth" ? "path" : k.interp }
      : j === i + 1
        ? { ...k, x: route[route.length - 1].x, y: route[route.length - 1].y }
        : k,
  );
}

/** troca a forma do trecho (reta, Bézier, arco) mantendo as extremidades */
export function convertSegment(kfs: Keyframe[], kid: string, kind: SegmentCurve["kind"]): Keyframe[] {
  const i = kfs.findIndex((k) => k.id === kid);
  const a = kfs[i];
  const b = kfs[i + 1];
  if (!a || !b) return kfs;
  let curve: SegmentCurve;
  if (kind === "bezier") curve = { kind: "bezier", c1: { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 - 200 }, c2: { x: a.x + ((b.x - a.x) * 2) / 3, y: a.y + ((b.y - a.y) * 2) / 3 - 200 } };
  else if (kind === "arc") curve = { kind: "arc", bulge: Math.max(100, dist(a, b) / 3) };
  else if (kind === "free") curve = { kind: "free", points: [] };
  else curve = { kind: "line" };
  return kfs.map((k, j) => (j === i ? { ...k, curve } : k));
}

/** insere um keyframe no instante t com a pose interpolada */
export function insertKeyframeAt(kfs: Keyframe[], t: number, fallback: { x: number; y: number }): { kfs: Keyframe[]; key: Keyframe } {
  const s = sampleTrack(kfs, t);
  const prev = [...kfs].reverse().find((k) => k.t <= t);
  const key = newKeyframe(t, s?.x ?? fallback.x, s?.y ?? fallback.y, s?.angle ?? 0, { visible: s ? s.visible : true, interp: prev?.interp ?? "smooth", scale: s?.scale ?? 1 });
  return { kfs: [...kfs.filter((k) => Math.abs(k.t - t) > 1e-3), key].sort((a, b) => a.t - b.t), key };
}

/** cópia com ids novos (duplicar trajetórias para outro participante) */
export const cloneKeyframes = (kfs: Keyframe[], dt = 0, dx = 0, dy = 0): Keyframe[] =>
  kfs.map((k) => ({
    ...k,
    id: uid("k-"),
    t: Math.max(0, k.t + dt),
    x: k.x + dx,
    y: k.y + dy,
    curve:
      k.curve.kind === "bezier"
        ? { kind: "bezier", c1: { x: k.curve.c1.x + dx, y: k.curve.c1.y + dy }, c2: { x: k.curve.c2.x + dx, y: k.curve.c2.y + dy } }
        : k.curve.kind === "free"
          ? { ...k.curve, points: k.curve.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
          : k.curve,
  }));

/** sincroniza: copia os tempos dos keyframes do participante de referência (por índice) */
export function syncTimes(target: Keyframe[], reference: Keyframe[]): Keyframe[] {
  return target.map((k, i) => (reference[i] ? { ...k, t: reference[i].t } : k)).sort((a, b) => a.t - b.t);
}

/** movimento circular: keyframes em volta de um centro */
export function circleKeyframes(center: Vec2, radius: number, t0: number, duration: number, turns = 1, startDeg = 0, facePath = true): Keyframe[] {
  const n = Math.max(4, Math.round(8 * turns));
  const out: Keyframe[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((startDeg + (360 * turns * i) / n) * Math.PI) / 180;
    const k = newKeyframe(t0 + (duration * i) / n, center.x + Math.cos(a) * radius, center.y + Math.sin(a) * radius, 0, { interp: "linear", facing: facePath ? "path" : "keyframe" });
    out.push(k);
  }
  // arcos entre os pontos para um círculo de verdade
  for (let i = 0; i < out.length - 1; i++) {
    const chord = dist(out[i], out[i + 1]);
    const sag = radius - Math.sqrt(Math.max(0, radius * radius - (chord * chord) / 4));
    out[i].curve = { kind: "arc", bulge: -sag };
  }
  return out;
}
