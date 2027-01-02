/**
 * Robô do BrickLink Studio (ou de qualquer arquivo LDraw) → peças do Criador de
 * Robôs. Lê o texto `model.ldr`: submodelos, posição e giro de cada peça. O que não
 * existe no catálogo volta numa lista, com a quantidade.
 */
import { placeParts, turnPoint } from "./assembly";
import { partDef } from "./catalog";
import type { RobotPart } from "./contract";
import ORIGINS from "./ldraw-origins.json";
import { MAX_PARTS, robotUid } from "./spec";

type M3 = [number, number, number, number, number, number, number, number, number];
interface Line {
  color: number;
  at: [number, number, number];
  m: M3;
  file: string;
}
interface Origin {
  part: string;
  turn: number[];
  center: number[];
}
const BY_DESIGN = ORIGINS as unknown as Record<string, Origin>;

/** a mesma peça com outro número: molde novo ou versão com detalhe */
const SAME: Record<string, string> = { "61332": "2780", "3713": "6590", "42798": "6590", "4265c": "32123b", "4265": "32123b", "32123": "32123b", "32123a": "32123b", "3648": "3648b", "3648a": "3648b", "24505": "3648b", "94925": "4019", "10928": "3647", "4185": "4185a", "4185b": "4185a", "87761": "64781", "15100": "18651", "11214": "18651", "2825": "32449", "41678": "32184", "98138p": "98138", "4032": "4032b", "4032a": "4032b", "6143": "3941", "44375": "44375b", "3749": "3749", "42195": "32556", "85543": "85546", "32002": "3673", "3705c01": "3705", "99773": "32250", "49295": "49295p01", "39367": "39367p01" };
/** o pneu vem junto com o aro nestas rodas: contar os dois daria duas rodas */
const INSIDE = new Set(["41897", "32019", "39369t"]);
/** conjuntos que o Studio às vezes separa em pedaços */
const ALSO: Record<string, string> = { "68488c01": "54675", "54675c01": "54675", "54696c01": "54696", "37308c01": "37308", "37316c01": "37316", "37312c01": "37312", "45601c01": "45601", "67351c01": "45601" };

const clean = (name: string) => name.trim().toLowerCase().replaceAll("\\", "/").replace(/^.*\//, "");
const design = (file: string): string => {
  const id = clean(file).replace(/\.dat$/, "");
  const tries = [id, SAME[id], ALSO[id], id.replace(/p[a-z0-9]{2,}$/, ""), id.replace(/[a-z]$/, "")];
  for (const t of tries) {
    if (t && BY_DESIGN[t]) return t;
    if (t && SAME[t] && BY_DESIGN[SAME[t]]) return SAME[t];
  }
  return id;
};

const mul = (a: readonly number[], b: readonly number[]): M3 => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c])) as M3;
const apply = (m: readonly number[], v: readonly number[]): [number, number, number] => [0, 1, 2].map((r) => m[r * 3] * v[0] + m[r * 3 + 1] * v[1] + m[r * 3 + 2] * v[2]) as [number, number, number];
const flip = (m: readonly number[]): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
/** LDraw tem −Y para cima e 0,4 mm por unidade; aqui x é a direita, y a frente e z para cima */
const T: M3 = [1, 0, 0, 0, 0, 1, 0, -1, 0];
const LDU = 0.4;

/** giros do robô (primeiro `roll`, depois `pitch`, por fim `yaw`) que dão esta matriz */
export function anglesOf(q: readonly number[]): Pick<RobotPart, "yaw" | "pitch" | "roll"> {
  const deg = (r: number) => ((Math.round((r * 180) / Math.PI) % 360) + 360) % 360;
  const s = Math.max(-1, Math.min(1, -q[7]));
  if (Math.abs(s) > 0.9999) return { pitch: deg(Math.asin(s)), yaw: deg(Math.atan2(-q[3], q[0])), roll: 0 };
  return { pitch: deg(Math.asin(s)), yaw: deg(Math.atan2(q[1], q[4])), roll: deg(Math.atan2(-q[6], q[8])) };
}

const COLORS: Record<number, string> = { 0: "#1b2a34", 1: "#0055bf", 2: "#237841", 4: "#c91a09", 5: "#c870a0", 7: "#9ba19d", 8: "#6d6e5c", 14: "#f2cd37", 15: "#f4f4f4", 19: "#e4cd9e", 25: "#fe8a18", 26: "#923978", 27: "#bbe90b", 28: "#958a73", 70: "#582a12", 71: "#a0a5a9", 72: "#6c6e68", 73: "#5a93db", 85: "#3f3691", 191: "#f8bb3d", 212: "#9fc3e9", 272: "#0d325b", 288: "#184632", 320: "#720e0f", 321: "#078bc9", 322: "#36aebf", 323: "#adc3c0", 326: "#dfeea5", 330: "#9b9a5a", 378: "#a0bcac", 484: "#a95500" };

export interface StudioImport {
  parts: RobotPart[];
  /** peças do arquivo que não existem aqui */
  missing: { design: string; n: number }[];
  /** pinos que ficaram de fora por causa do limite de peças */
  dropped: number;
  total: number;
}

const MAX_LINES = 200_000;
const MAX_DEPTH = 24;
const MAX_PLACED = 20_000;

/** lê o modelo; `null` se o texto não tiver nenhuma peça */
export function importLdraw(text: string): StudioImport | null {
  const files = new Map<string, Line[]>();
  let current: Line[] = [];
  let first: string | null = null;
  const rows = text.split(/\r?\n/, MAX_LINES);
  for (const raw of rows) {
    const row = raw.trim();
    const file = /^0\s+FILE\s+(.+)$/i.exec(row);
    if (file) {
      current = [];
      const name = clean(file[1]);
      first ??= name;
      files.set(name, current);
      continue;
    }
    if (!row.startsWith("1 ")) continue;
    const f = row.split(/\s+/);
    const n = f.slice(2, 14).map(Number);
    if (f.length < 15 || n.some((v) => !Number.isFinite(v))) continue;
    current.push({ color: Number(f[1]), at: [n[0], n[1], n[2]], m: n.slice(3) as M3, file: f.slice(14).join(" ") });
  }
  if (!first) files.set((first = "main"), current);

  const found: { part: Origin; q: M3; at: [number, number, number]; color: number }[] = [];
  const missing = new Map<string, number>();
  let total = 0;
  const walk = (name: string, m: readonly number[], at: readonly number[], color: number, depth: number) => {
    for (const l of files.get(name) ?? []) {
      if (total >= MAX_PLACED) return;
      const next = mul(m, l.m);
      const o = apply(m, l.at).map((v, i) => v + at[i]) as [number, number, number];
      const tone = l.color === 16 ? color : l.color;
      const sub = clean(l.file);
      if (files.has(sub)) {
        if (depth < MAX_DEPTH) walk(sub, next, o, tone, depth + 1);
        continue;
      }
      const id = design(l.file);
      if (INSIDE.has(id)) continue;
      total++;
      const part = BY_DESIGN[id];
      if (!part || !partDef(part.part)) {
        missing.set(id, (missing.get(id) ?? 0) + 1);
        continue;
      }
      // giro da peça do site: o do arquivo depois de desfazer o giro com que a malha foi gravada
      const q = mul(mul(mul(T, next), flip(T)), flip(part.turn));
      const turned = apply(q, part.center);
      const base = apply(T, o);
      found.push({ part, q, color: tone, at: [0, 1, 2].map((i) => base[i] * LDU + turned[i]) as [number, number, number] });
    }
  };
  walk(first, [1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0], 16, 0);
  if (!total) return null;

  // com peças demais, os pinos saem primeiro: não mudam o robô
  const weight = (o: Origin) => (partDef(o.part)!.look === "pin" ? 1 : 0);
  const kept = [...found].sort((a, b) => weight(a.part) - weight(b.part)).slice(0, MAX_PARTS);
  const parts = kept.map(({ part, q, at, color }): RobotPart => {
    const def = partDef(part.part)!;
    const tint = COLORS[color] ?? null;
    return { id: robotUid("p-"), ref: part.part, name: "", x: at[0], y: at[1], z: at[2], ...anglesOf(q), color: tint && tint !== def.color ? tint : null };
  });
  return { parts: settle(face(parts)), missing: [...missing].map(([d, n]) => ({ design: d, n })).sort((a, b) => b.n - a.n), dropped: found.length - kept.length, total };
}

/** gira a montagem inteira em volta do eixo vertical; aqui `z` ainda é o centro da peça */
function spin(parts: RobotPart[], deg: number): RobotPart[] {
  if (!deg) return parts;
  return parts.map((p) => {
    const v = turnPoint({ yaw: deg, pitch: 0, roll: 0 }, p);
    return { ...p, x: v.x, y: v.y, yaw: (p.yaw + deg) % 360 };
  });
}

/** põe as rodas dos lados e, se der para saber, a frente para a frente */
function face(parts: RobotPart[]): RobotPart[] {
  const axle = (p: RobotPart) => turnPoint(p, { x: 1, y: 0, z: 0 });
  const wheels = parts.filter((p) => partDef(p.ref)?.wheel);
  let out = parts;
  if (wheels.length && wheels.filter((w) => Math.abs(axle(w).y) > 0.7).length > wheels.length / 2) out = spin(out, 90);
  const mean = (list: RobotPart[]) => list.reduce((n, p) => n + p.y, 0) / list.length;
  const eyes = out.filter((p) => partDef(p.ref)?.sensor && !partDef(p.ref)?.controller);
  const back = out.filter((p) => partDef(p.ref)?.caster);
  const rolling = out.filter((p) => partDef(p.ref)?.wheel);
  if (rolling.length && ((eyes.length && mean(eyes) < mean(rolling)) || (!eyes.length && back.length && mean(back) > mean(rolling)))) out = spin(out, 180);
  return out;
}

/** centraliza e apoia no chão; de centro da peça para face de baixo, como no contrato */
function settle(parts: RobotPart[]): RobotPart[] {
  const placed = placeParts(parts).map((p) => ({ part: p.part, box: p.box }));
  const rolling = placed.filter((p) => partDef(p.part.ref)?.wheel);
  const ref = rolling.length ? rolling : placed;
  const mid = (k: "x" | "y", i: 0 | 1, list = ref) => (Math.min(...list.map((p) => p.part[k] - p.box[i] / 2)) + Math.max(...list.map((p) => p.part[k] + p.box[i] / 2))) / 2;
  const [cx, cy] = [mid("x", 0), mid("y", 1, placed)];
  const low = Math.min(...placed.map((p) => p.part.z - p.box[2] / 2));
  const round = (v: number) => Math.round(v * 10) / 10;
  return placed.map(({ part, box }) => ({ ...part, x: round(part.x - cx), y: round(part.y - cy), z: Math.max(0, round(part.z - box[2] / 2 - low)) }));
}

/** gira o robô inteiro em quartos de volta: o arquivo não diz qual lado é a frente */
export const turnRobot = (parts: RobotPart[], deg = 90): RobotPart[] =>
  parts.map((p) => {
    const v = turnPoint({ yaw: deg, pitch: 0, roll: 0 }, { x: p.x, y: p.y, z: 0 });
    return { ...p, x: Math.round(v.x * 10) / 10, y: Math.round(v.y * 10) / 10, yaw: (p.yaw + deg) % 360 };
  });
