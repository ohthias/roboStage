/**
 * Rota do Autônomo (FTC): pontos no campo, em polegadas, com o centro em 0,0.
 * Confere os 30 s, a parede e a HIVE, e escreve o começo do Road Runner.
 */
import { FIELD_GEOMETRY, FIELD_INCHES } from "@/features/leagues/ftc/lib/arena";
import { MATCH_TIMING, autoPoints } from "@/features/leagues/ftc/lib/biobuzz";
import { fmt, num, obj, oneOf, plural, rows, text, type Issue } from "./shared";

export type Pose = { id: string; /** direita é + */ x: number; /** para longe da aliança vermelha é + */ y: number; /** graus, anti-horário, 0 = direita */ heading: number; action: string; /** s parado aqui */ pause: number };
export type AutoRoute = { side: "red" | "blue"; robot: number; speed: number; points: Pose[]; leave: boolean; park: boolean; tips: number; rate: number; notes: string };
export const MAX_POSES = 30;
export const HALF = FIELD_INCHES / 2;
const AUTO_SECONDS = MATCH_TIMING.auto;

const START: Pose = { id: "inicio", x: -4, y: -63, heading: 90, action: "Largada", pause: 0 };
export function sanitizeRoute(raw: unknown): AutoRoute {
  const d = obj(raw);
  const points = rows(d.points, MAX_POSES, (r, id): Pose => ({ id, x: num(r.x, -HALF, HALF), y: num(r.y, -HALF, HALF), heading: num(r.heading, -360, 360), action: text(r.action, 80), pause: num(r.pause, 0, AUTO_SECONDS) }));
  return {
    side: oneOf(d.side, ["red", "blue"], "red"),
    robot: num(d.robot, 4, 18, 18),
    speed: num(d.speed, 1, 120, 30),
    points: points.length ? points : [{ ...START }],
    leave: d.leave !== false,
    park: d.park === true,
    tips: Math.round(num(d.tips, 0, 9)),
    rate: num(d.rate, 0, 100, 80),
    notes: text(d.notes, 1000),
  };
}
/** O campo é simétrico por meia volta: a mesma rota serve à outra aliança. */
export const flipRoute = (r: AutoRoute): AutoRoute => ({ ...r, side: r.side === "red" ? "blue" : "red", points: r.points.map((p) => ({ ...p, x: -p.x || 0, y: -p.y || 0, heading: ((p.heading + 360) % 360) - 180 })) });

type Box = { x0: number; x1: number; y0: number; y1: number };
/** Da arena normalizada (y para baixo) para polegadas com o centro em 0,0. */
const box = (r: { x: number; y: number; w: number; h: number }): Box => ({ x0: r.x * FIELD_INCHES - HALF, x1: (r.x + r.w) * FIELD_INCHES - HALF, y0: HALF - (r.y + r.h) * FIELD_INCHES, y1: HALF - r.y * FIELD_INCHES });
const grow = (b: Box, m: number): Box => ({ x0: b.x0 - m, x1: b.x1 + m, y0: b.y0 - m, y1: b.y1 + m });
const inside = (b: Box, x: number, y: number) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
/** O trecho atravessa a caixa (Liang–Barsky). */
function crosses(b: Box, p: Pose, q: Pose) {
  let [t0, t1] = [0, 1];
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  for (const [d, k] of [[-dx, p.x - b.x0], [dx, b.x1 - p.x], [-dy, p.y - b.y0], [dy, b.y1 - p.y]]) {
    if (!d) {
      if (k <= 0) return false;
    } else if (d < 0) t0 = Math.max(t0, k / d);
    else t1 = Math.min(t1, k / d);
  }
  return t0 < t1;
}
export const loadingZone = (side: AutoRoute["side"]) => box(FIELD_GEOMETRY.loadingZones[side]);
const HIVE = box(FIELD_GEOMETRY.hive.frame);

export function routeResult(r: AutoRoute) {
  let distance = 0;
  const at = r.points.map((p, i) => {
    if (i) distance += Math.hypot(p.x - r.points[i - 1].x, p.y - r.points[i - 1].y);
    return { arrive: distance / r.speed + r.points.slice(0, i).reduce((s, q) => s + q.pause, 0) };
  });
  const seconds = (at.at(-1)?.arrive ?? 0) + (r.points.at(-1)?.pause ?? 0);
  const points = autoPoints({ leave: Number(r.leave), park: Number(r.park), tips: r.tips });
  return { distance, seconds, at, points, expected: (points * r.rate) / 100 };
}
export function routeIssues(r: AutoRoute): Issue[] {
  const out: Issue[] = [];
  const { seconds } = routeResult(r);
  const half = r.robot / 2;
  if (seconds > AUTO_SECONDS) out.push({ id: "tempo", level: "error", text: `Leva ${fmt(seconds)} s e o AUTO tem ${AUTO_SECONDS}. Corte uma parada ou um ponto.` });
  else if (seconds > AUTO_SECONDS - 3) out.push({ id: "folga", level: "warning", text: `Sobram ${fmt(AUTO_SECONDS - seconds)} s. Curvas e acelerações não entram na conta: deixe pelo menos 3.` });
  const wall = r.points.findIndex((p) => Math.abs(p.x) > HALF - half + 0.5 || Math.abs(p.y) > HALF - half + 0.5);
  if (wall >= 0) out.push({ id: "parede", level: "error", text: `No ponto ${wall + 1} o robô passa da parede. O centro dele fica a pelo menos ${fmt(half)} pol dela.` });
  const hive = r.points.findIndex((p, i) => i > 0 && crosses(grow(HIVE, half), r.points[i - 1], p));
  if (hive > 0) out.push({ id: "hive", level: "warning", text: `Do ponto ${hive} ao ${hive + 1} o robô passa pela estrutura da HIVE. Contorne ou confira se ele cabe.` });
  const last = r.points.at(-1)!;
  if (r.park && !inside(grow(loadingZone(r.side), half), last.x, last.y)) out.push({ id: "park", level: "warning", text: "PARK está marcado, mas o último ponto não toca o LOADING ZONE da sua aliança." });
  if (r.leave && r.points.length < 2) out.push({ id: "leave", level: "warning", text: "LEAVE está marcado, mas o robô ainda não sai do lugar." });
  return out;
}
const safe = (s: string) => s.replace(/[\r\n\u2028\u2029]+/g, " ").replace(/\\/g, "/");
const n = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
export function routeCode(r: AutoRoute): string {
  const [first, ...rest] = r.points;
  const lines = [`Pose2d inicio = new Pose2d(${n(first.x)}, ${n(first.y)}, Math.toRadians(${n(first.heading)}));`, "", "Action rota = drive.actionBuilder(inicio)"];
  if (first.pause) lines.push(`    .waitSeconds(${n(first.pause)})`);
  for (const p of rest) {
    lines.push(`    .strafeToLinearHeading(new Vector2d(${n(p.x)}, ${n(p.y)}), Math.toRadians(${n(p.heading)}))`);
    if (p.action.trim()) lines.push(`    // ${safe(p.action.trim())}`);
    if (p.pause) lines.push(`    .waitSeconds(${n(p.pause)})`);
  }
  return [...lines, "    .build();"].join("\n");
}
export function summarizeRoute(raw: unknown): string {
  const r = sanitizeRoute(raw);
  if (r.points.length < 2) return "Só a largada";
  const { seconds, expected } = routeResult(r);
  return `${plural(r.points.length, "ponto", "pontos")}, ${fmt(seconds)} s, ${fmt(expected, 0)} pontos esperados`;
}
