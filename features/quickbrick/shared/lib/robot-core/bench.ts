/**
 * Regras da bancada de montagem: onde a peça nova entra, em que ela gruda ao ser
 * arrastada, qual é o par dela do outro lado, em que ordem se monta e o que falta
 * para o robô rodar. Sem React, three.js nem DOM.
 */
import { driveTrain, dropPart, newPart, partMasses, placeParts, shaft, snapStep, verifyParts, type Placed } from "./assembly";
import { partDef, type PartDef } from "./catalog";
import type { RobotPart, RobotSpec } from "./contract";
import { robotBalance, robotSupports, type Point } from "./geometry";
import { MAX_PARTS } from "./spec";
import { verifyForRescue } from "./verify";

const near = (a: number, b: number, tol = 0.6) => Math.abs(a - b) <= tol;
const turn = (deg: number) => ((deg % 360) + 360) % 360;

/* ------------------------------ os dois lados ------------------------------ */

/** a mesma pose do outro lado do robô */
const mirrored = (p: RobotPart): Pick<RobotPart, "x" | "yaw" | "roll"> => ({ x: -p.x, yaw: turn(-p.yaw), roll: turn(-p.roll) });

/** a peça igual que está no lugar espelhado, se houver */
export function twinOf(parts: RobotPart[], part: RobotPart): RobotPart | null {
  if (near(part.x, 0)) return null;
  return parts.find((q) => q.id !== part.id && q.ref === part.ref && near(q.x, -part.x) && near(q.y, part.y) && near(q.z, part.z)) ?? null;
}

/** altera a peça e, com `both`, o par dela junto */
export function changePart(parts: RobotPart[], id: string, q: Partial<RobotPart>, both: boolean): RobotPart[] {
  const part = parts.find((p) => p.id === id);
  if (!part) return parts;
  const next = { ...part, ...q };
  const twin = both ? twinOf(parts, part) : null;
  // giro do par: soma o mesmo giro, ao contrário, para respeitar peças que só têm um lado
  const pair = twin && { ...twin, x: -next.x, y: next.y, z: next.z, pitch: turn(twin.pitch + next.pitch - part.pitch), yaw: turn(twin.yaw - (next.yaw - part.yaw)), roll: turn(twin.roll - (next.roll - part.roll)), color: next.color };
  return parts.map((p) => (p.id === id ? next : pair && p.id === pair.id ? pair : p));
}

export function removePart(parts: RobotPart[], id: string, both: boolean): RobotPart[] {
  const part = parts.find((p) => p.id === id);
  const twin = part && both ? twinOf(parts, part) : null;
  return parts.filter((p) => p.id !== id && p.id !== twin?.id);
}

/* ------------------------------ peça nova ------------------------------ */

const edge = (placed: Placed[], axis: "x" | "y") => {
  const i = axis === "x" ? 0 : 1;
  return Math.max(0, ...placed.map((p) => p.center[axis] + p.box[i] / 2));
};
const body = (placed: Placed[]) => placed.filter((p) => ["controlador", "estrutura", "technic", "energia"].includes(p.def.group) && p.def.look !== "standoff");

/** onde a peça costuma ir, dado o que já está na bancada */
export function suggestPlace(parts: RobotPart[], def: PartDef): RobotPart {
  const placed = placeParts(parts);
  const hull = body(placed);
  const front = edge(hull, "y");
  const half = edge(hull, "x");
  const at = (q: Partial<RobotPart>) => newPart(def.id, q);
  const [w, l, h] = def.size;

  if (def.wheel) {
    const motor = driveTrain(placed).find((t) => !t.wheel)?.motor;
    if (motor) {
      const s = shaft(motor);
      const side = Math.sign(motor.center.x) || 1;
      return at({ x: side * (Math.abs(motor.center.x) + motor.box[0] / 2 + 4 + w / 2), y: s.y, z: Math.max(0, s.z - def.wheel.diameter / 2) });
    }
    return at({ x: half + w / 2 + 4 || 60 });
  }
  if (def.track) return at({ x: half + w / 2 + 6 });
  if (def.motor?.traction) return at({ x: Math.max(w / 2 + 2, half - w / 2), y: -def.motor.shaft.y, z: Math.max(4, 32 - def.motor.shaft.z) });
  if (def.caster) return at({ y: -Math.max(30, front - 18) });
  if (def.sensor?.kinds.some((k) => k === "line" || k === "color")) {
    const z = def.sensor.best ? Math.round((def.sensor.best[0] + def.sensor.best[1]) / 2) : 5;
    const same = placed.filter((p) => p.def.sensor && near(p.part.z, z, 6) && p.center.y > front - 40);
    // dois sensores simples ficam um de cada lado da linha
    const x = def.sensor.offsets || w > 40 ? 0 : same.length ? 0 : w / 2 + 6;
    return at({ x, y: same.length ? Math.max(...same.map((p) => p.center.y + p.box[1] / 2)) + l / 2 + 1 : front + l / 2, z });
  }
  if (def.sensor?.kinds.includes("distance")) {
    const y = front - l / 2;
    const step = snapStep(def);
    const spot = dropPart(parts, at({ y: Math.round(y / step) * step }));
    return spot.z ? spot : { ...spot, z: 40 };
  }
  if (def.gripper) {
    const grips = hull.length ? Math.min(...hull.map((p) => p.part.z)) + 3 : 40;
    return at({ y: front + l / 2 - 4, z: Math.max(20, grips) });
  }
  const spot = dropPart(parts, at({}));
  // primeira placa ou hub: já na altura de quem vai receber rodas embaixo
  return !placed.length && h < 60 ? { ...spot, z: 40 } : spot;
}

/** acrescenta a peça já no lugar; com `both`, a peça que não fica no meio ganha o par */
export function addPart(parts: RobotPart[], ref: string, both: boolean): { parts: RobotPart[]; id: string } | null {
  const def = partDef(ref);
  if (!def || parts.length >= MAX_PARTS) return null;
  const next = suggestPlace(parts, def);
  const out = [...parts, next];
  if (both && !near(next.x, 0) && out.length < MAX_PARTS) {
    const pair = newPart(ref, { ...mirrored(next), y: next.y, z: next.z, pitch: next.pitch });
    // motor com um eixo só: do outro lado vai deitado, para o eixo sair para fora
    if (def.motor?.oneSided) pair.roll = turn(pair.roll + 180);
    if (!twinOf(out, next)) out.push(pair);
  }
  return { parts: out, id: next.id };
}

/* ------------------------------ ímã ------------------------------ */

/** até onde a peça pula para encostar ou alinhar, mm */
export const MAGNET_MM = 5;

/** alinha a peça arrastada com as vizinhas: encosta faces, centra e casa roda com motor */
export function magnet(parts: RobotPart[], moving: RobotPart, tol = MAGNET_MM): RobotPart {
  const [me] = placeParts([moving]);
  if (!me) return moving;
  const step = snapStep(me.def);
  const grid = (v: number) => Math.round(v / step) * step;
  const twin = twinOf(parts, parts.find((p) => p.id === moving.id) ?? moving);
  const others = placeParts(parts.filter((p) => p.id !== moving.id && p.id !== twin?.id));

  if (me.def.wheel) {
    for (const o of others) {
      if (!o.def.motor?.traction || Math.sign(o.center.x) !== Math.sign(me.center.x)) continue;
      const s = shaft(o);
      if (Math.hypot(s.y - me.center.y, s.z - me.center.z) < 14) {
        const x = Math.sign(o.center.x) * (Math.abs(o.center.x) + o.box[0] / 2 + 4 + me.box[0] / 2);
        return { ...moving, x: Math.abs(x - moving.x) < 14 ? x : grid(moving.x), y: s.y, z: Math.max(0, s.z - me.box[2] / 2) };
      }
    }
  }
  const pull = (axis: "x" | "y") => {
    const i = axis === "x" ? 0 : 1;
    const k = axis === "x" ? 1 : 0;
    const v = moving[axis];
    let best = { d: tol, v: grid(v) };
    const offer = (to: number) => {
      const d = Math.abs(to - v);
      if (d < best.d) best = { d, v: to };
    };
    offer(0);
    // só vizinhas na mesma altura e perto no outro eixo
    for (const o of others) {
      if (Math.abs(o.center.z - me.center.z) > (o.box[2] + me.box[2]) / 2 + 2) continue;
      if (Math.abs((k ? o.center.y : o.center.x) - (k ? me.center.y : me.center.x)) > (o.box[k] + me.box[k]) / 2 + 12) continue;
      const c = o.center[axis];
      const reach = (o.box[i] + me.box[i]) / 2;
      offer(c);
      offer(c + reach);
      offer(c - reach);
    }
    return best.v;
  };
  // peça LEGO só vale na malha de meio módulo
  return me.def.system === "lego" ? { ...moving, x: grid(moving.x), y: grid(moving.y), z: Math.max(0, grid(moving.z)) } : { ...moving, x: pull("x"), y: pull("y"), z: Math.max(0, grid(moving.z)) };
}

/* ------------------------------ passo a passo ------------------------------ */

export interface BuildStep {
  ids: string[];
  ref: string;
  name: string;
}

/** na ordem da montagem; o par do outro lado e as iguais seguidas entram no mesmo passo */
export function buildSteps(parts: RobotPart[]): BuildStep[] {
  const out: BuildStep[] = [];
  const done = new Set<string>();
  for (const p of parts) {
    if (done.has(p.id)) continue;
    const twin = twinOf(parts, p);
    const ids = [p.id, ...(twin && !done.has(twin.id) ? [twin.id] : [])];
    ids.forEach((id) => done.add(id));
    const last = out[out.length - 1];
    if (last?.ref === p.ref) last.ids.push(...ids);
    else out.push({ ids, ref: p.ref, name: partDef(p.ref)?.name ?? "Peça" });
  }
  return out;
}

export interface PartCount {
  def: PartDef;
  n: number;
}
export function countParts(parts: RobotPart[]): PartCount[] {
  const n = new Map<string, number>();
  for (const p of parts) n.set(p.ref, (n.get(p.ref) ?? 0) + 1);
  return [...n].flatMap(([ref, count]) => {
    const def = partDef(ref);
    return def ? [{ def, n: count }] : [];
  });
}

/* ------------------------------ pronto para rodar ------------------------------ */

export interface Ready {
  id: string;
  label: string;
  ok: boolean;
  /** o que fazer quando ainda falta */
  fix: string;
  partId?: string;
}

/** o ponto está dentro do polígono de apoio? */
function supported(c: Point, pts: Point[]): boolean {
  if (pts.length < 3) return false;
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const sorted = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const h: Point[] = [];
    for (const p of list) {
      while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  return hull.length > 2 && hull.every((p, i) => cross(p, hull[(i + 1) % hull.length], c) >= -0.01);
}

export const balanced = (r: RobotSpec) => {
  // sem roda boba, a carroceria encostando no chão não conta como apoio
  const wheels = robotSupports(r).filter((s) => s.side !== null || r.drive.casterY !== null);
  return supported(robotBalance(r, partMasses(r)), wheels);
};

/** lista curta do que o robô precisa ter antes de ir para a pista */
export function readiness(r: RobotSpec): Ready[] {
  const issues = verifyParts(r.parts);
  const find = (...ids: string[]) => issues.find((i) => ids.some((id) => i.id === id || i.id.startsWith(`${id}-`)));
  const row = (id: string, label: string, bad: { detail: string; partId?: string } | undefined): Ready => ({ id, label, ok: !bad, fix: bad?.detail ?? "", partId: bad?.partId });
  const none = { detail: "Escolha a primeira peça na bandeja ou use a montagem automática." };
  const empty = !r.parts.length;
  const line = r.sensors.some((s) => s.kind === "line" || s.kind === "color");
  const tight = verifyForRescue(r).find((c) => c.level === "error" && c.id !== "line-sensors");
  const moves = r.drive.kind !== "static" && r.motors.maxRpm > 0;
  return [
    row("brain", "Placa ou hub com bateria", empty ? none : find("no-brain", "power")),
    row("wired", "Tudo tem porta ou pino", empty ? none : find("bus", "ports", "pins", "driver")),
    row("drive", "Motor e roda dos dois lados", empty ? none : (find("no-wheel", "one-side", "no-motor", "loose", "air") ?? (moves ? undefined : { detail: "Adicione um motor e uma roda de cada lado." }))),
    row("stand", "Fica em pé", moves && balanced(r) ? undefined : { detail: "O peso está fora do apoio das rodas. Adicione uma roda boba ou aproxime a bateria do centro." }),
    row("line", "Enxerga a linha", line ? find("height") : { detail: "Adicione um sensor de linha ou de cor virado para a pista." }),
    row("tight", "Nenhuma peça solta", empty ? none : find("float")),
    row("fits", "Cabe na arena", empty ? none : tight),
  ];
}
