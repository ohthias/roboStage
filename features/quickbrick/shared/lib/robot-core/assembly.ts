/**
 * Robô montado peça a peça. As peças são a fonte; corpo, rodas, motores,
 * sensores, garra e peso do `RobotSpec` saem delas (`deriveRobot`), e assim
 * todas as ferramentas e a física do simulador usam o robô montado sem saber
 * de peças. Sem React, three.js nem DOM.
 */
import { MODULE, partDef, type Bus, type PartDef, type PartSystem } from "./catalog";
import type { RobotPart, RobotSensor, RobotSpec, SensorKind } from "./contract";
import { LIMITS, MAX_PARTS, MAX_SENSORS, newSensor, robotUid } from "./spec";

export interface Vec {
  x: number;
  y: number;
  z: number;
}
type Turns = Pick<RobotPart, "yaw" | "pitch" | "roll">;

const DEG = Math.PI / 180;
const cosSin = (deg: number) => {
  const a = deg * DEG;
  // múltiplos de 90° exatos: as caixas das peças encostam sem sobra
  return deg % 90 ? [Math.cos(a), Math.sin(a)] : [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
};

/** gira um ponto da peça: primeiro `roll`, depois `pitch`, por fim `yaw` */
export function turnPoint({ yaw, pitch, roll }: Turns, p: Vec): Vec {
  let { x, y, z } = p;
  const [cr, sr] = cosSin(roll);
  [x, z] = [x * cr + z * sr, z * cr - x * sr];
  const [cp, sp] = cosSin(pitch);
  [y, z] = [y * cp + z * sp, z * cp - y * sp];
  const [cy, sy] = cosSin(yaw);
  return { x: x * cy + y * sy, y: y * cy - x * sy, z };
}

/** largura, comprimento e altura da peça já girada */
export function partBox(def: PartDef, turns: Turns): [number, number, number] {
  const [w, l, h] = def.size;
  const axes = [turnPoint(turns, { x: w, y: 0, z: 0 }), turnPoint(turns, { x: 0, y: l, z: 0 }), turnPoint(turns, { x: 0, y: 0, z: h })];
  const sum = (k: keyof Vec) => axes.reduce((n, a) => n + Math.abs(a[k]), 0);
  return [sum("x"), sum("y"), sum("z")];
}

export interface Placed {
  part: RobotPart;
  def: PartDef;
  box: [number, number, number];
  /** centro da peça, mm */
  center: Vec;
}

export const placeParts = (parts: RobotPart[]): Placed[] =>
  parts.flatMap((part) => {
    const def = partDef(part.ref);
    if (!def) return [];
    const box = partBox(def, part);
    return [{ part, def, box, center: { x: part.x, y: part.y, z: part.z + box[2] / 2 } }];
  });

/** ponto da peça (a partir do centro dela, sem giro) no robô */
const at = (p: Placed, local: Vec): Vec => {
  const v = turnPoint(p.part, local);
  return { x: p.center.x + v.x, y: p.center.y + v.y, z: p.center.z + v.z };
};

export const partMasses = (r: RobotSpec) => placeParts(r.parts).map((p) => ({ ...p.center, mass: p.def.mass }));

/** eixo de saída do motor no robô */
export const shaft = (p: Placed) => at(p, { x: 0, y: p.def.motor!.shaft.y, z: p.def.motor!.shaft.z - p.def.size[2] / 2 });

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const limit = (v: number, [lo, hi]: readonly [number, number]) => Math.max(lo, Math.min(hi, Math.round(v * 10) / 10));
/** distância em que motor e roda contam como ligados, mm */
const COUPLED = 12;

/** motores que tocam o robô e a roda ligada a cada um */
export function driveTrain(placed: Placed[]) {
  const wheels = placed.filter((p) => p.def.wheel || p.def.track);
  const motors = placed.filter((p) => p.def.motor?.traction);
  return motors.map((motor) => {
    const s = shaft(motor);
    const wheel = wheels.find((w) => {
      if (Math.sign(w.center.x) !== Math.sign(motor.center.x)) return false;
      const ends = w.def.track ? [-1, 1].map((k) => ({ y: w.center.y + (k * w.def.track!.base) / 2, z: w.center.z })) : [w.center];
      return ends.some((e) => Math.hypot(e.y - s.y, e.z - s.z) <= COUPLED);
    });
    return { motor, wheel };
  });
}

function sensorsOf(placed: Placed[]): RobotSensor[] {
  const out: RobotSensor[] = [];
  const add = (p: Placed, kind: SensorKind, id: string, name: string, x = 0) => {
    const { range, fov, spot } = p.def.sensor ?? {};
    const down = kind === "line" || kind === "color";
    // sensores de linha e cor leem pela face de baixo; os outros, pela frente
    const eye = at(p, down ? { x, y: 0, z: -p.def.size[2] / 2 } : { x: 0, y: kind === "gyro" ? 0 : p.def.size[1] / 2, z: 0 });
    out.push(
      newSensor(kind, {
        id,
        name,
        x: limit(eye.x, LIMITS.offset),
        y: limit(eye.y, LIMITS.offset),
        z: limit(eye.z, LIMITS.sensorZ),
        angle: p.part.yaw > 180 ? p.part.yaw - 360 : p.part.yaw,
        ...(kind === "camera" ? { tilt: p.part.pitch && p.part.pitch <= 90 ? p.part.pitch : 0 } : {}),
        model: p.def.sensor ? p.def.id : null,
        ...(range ? { range } : {}),
        ...(fov ? { fov } : {}),
        ...(spot ? { spot } : {}),
      }),
    );
  };
  for (const p of placed) {
    const { def, part } = p;
    const name = part.name || def.name;
    if (def.controller?.gyro) add(p, "gyro", `${part.id}-giro`, "Giroscópio do hub");
    const offsets = def.sensor?.offsets ?? [0];
    def.sensor?.kinds.forEach((kind, k) =>
      offsets.forEach((x, i) => add(p, kind, `${part.id}${k ? `-${kind}` : ""}${offsets.length > 1 ? `-${i + 1}` : ""}`, offsets.length > 1 ? `${name} ${i + 1}` : name, x)),
    );
  }
  // linha e cor numeradas da esquerda para a direita, como os programas esperam
  const order = (s: RobotSensor) => (s.kind === "line" || s.kind === "color" ? s.x : 0);
  return out.sort((a, b) => order(a) - order(b)).slice(0, MAX_SENSORS);
}

const gripOf = ({ gripper }: PartDef) => {
  const { servo: _servo, ...rest } = gripper!;
  return rest;
};

/** refaz as medidas do robô a partir das peças; sem peças, devolve o mesmo robô */
export function deriveRobot(r: RobotSpec): RobotSpec {
  const placed = placeParts(r.parts);
  if (!placed.length) return r;

  const tracks = placed.filter((p) => p.def.track);
  const wheels = placed.filter((p) => p.def.wheel);
  const rolling = tracks.length ? tracks : wheels;
  const left = rolling.filter((p) => p.center.x < 0);
  const right = rolling.filter((p) => p.center.x >= 0);
  const moves = left.length > 0 && right.length > 0;
  const round = rolling.map((p) => p.def.wheel ?? p.def.track!);
  const ys = rolling.map((p) => p.center.y);
  const span = moves ? Math.max(...ys) - Math.min(...ys) : 0;
  const caster = placed.find((p) => p.def.caster);
  const kind = !moves ? "static" : tracks.length ? "tracks" : wheels.some((p) => p.def.look === "omni") ? "omni" : span > 20 ? "four-wheel" : "two-wheel";

  // motor sem roda por perto é o da garra; só conta como tração se nenhum estiver ligado
  const all = driveTrain(placed);
  const coupled = all.filter((t) => t.wheel);
  const train = (coupled.length ? coupled : all).map((t) => t.motor.def.motor!);
  const g = placed.find((p) => p.def.gripper);
  // espaçadores são finos demais para contar como fundo da carroceria
  const hull = placed.filter((p) => p.def.look !== "standoff" && ["controlador", "motor", "energia", "estrutura", "technic"].includes(p.def.group));
  const body = hull.length ? hull : placed;
  const reach = (axis: 0 | 1) => 2 * Math.max(...body.map((p) => Math.abs(axis ? p.center.y : p.center.x) + p.box[axis] / 2));
  const bottom = Math.min(...body.map((p) => p.part.z));
  const top = Math.max(...body.map((p) => p.part.z + p.box[2]));

  return {
    ...r,
    chassis: {
      ...r.chassis,
      width: limit(reach(0), LIMITS.width),
      length: limit(reach(1), LIMITS.length),
      height: limit(top - bottom, LIMITS.height),
      clearance: limit(bottom, LIMITS.clearance),
    },
    drive: {
      kind,
      wheelDiameter: moves ? limit(mean(round.map((w) => w.diameter)), LIMITS.wheelDiameter) : r.drive.wheelDiameter,
      wheelWidth: moves ? limit(mean(round.map((w) => w.width)), LIMITS.wheelWidth) : r.drive.wheelWidth,
      trackWidth: moves ? limit(mean(right.map((p) => p.center.x)) - mean(left.map((p) => p.center.x)), LIMITS.trackWidth) : r.drive.trackWidth,
      wheelBase: limit(tracks.length ? mean(tracks.map((p) => p.def.track!.base)) : span || r.drive.wheelBase, LIMITS.wheelBase),
      axleY: moves ? limit(tracks.length ? mean(ys) : (Math.max(...ys) + Math.min(...ys)) / 2, LIMITS.offset) : 0,
      casterY: caster ? limit(caster.center.y, LIMITS.offset) : null,
      grip: moves ? mean(round.map((w) => w.grip)) : r.drive.grip,
    },
    motors: train.length
      ? { maxRpm: limit(mean(train.map((m) => m.rpm)), LIMITS.maxRpm), responseMs: limit(mean(train.map((m) => m.responseMs)), LIMITS.responseMs), torque: limit(train.reduce((n, m) => n + m.torque, 0) / 2, LIMITS.torque) }
      : { ...r.motors, maxRpm: 0, torque: 0 },
    sensors: sensorsOf(placed),
    gripper: g ? { ...gripOf(g.def), y: limit(g.center.y - g.box[1] / 2, LIMITS.offset), z: limit(g.center.z, LIMITS.sensorZ) } : null,
    mass: limit(placed.reduce((n, p) => n + p.def.mass, 0), LIMITS.mass),
  };
}

/** troca as peças e refaz as medidas */
export const withParts = (r: RobotSpec, parts: RobotPart[]): RobotSpec => {
  const next = { ...r, parts: parts.slice(0, MAX_PARTS) };
  // a peça que saiu leva os fios dela
  const ids = new Set(next.parts.map((p) => p.id));
  const kept = next.wiring.filter((w) => ids.has(w.part) && (!w.to.includes("/") || ids.has(w.to.slice(0, w.to.lastIndexOf("/")))));
  if (kept.length < next.wiring.length) next.wiring = kept;
  return deriveRobot(next);
};

/** o motor conta as voltas? No robô por medidas não há como saber: vale que sim */
export const hasEncoder = (r: RobotSpec) => !r.parts.length || r.parts.some((p) => partDef(p.ref)?.motor?.traction && partDef(p.ref)?.motor?.encoder);

export function newPart(ref: string, q: Partial<RobotPart> = {}): RobotPart {
  return { id: robotUid("p-"), ref, name: "", x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, color: null, ...q };
}

/** a peça com o ponto mais baixo no apoio mais alto que houver debaixo dela (ou no chão) */
export function dropPart(parts: RobotPart[], part: RobotPart): RobotPart {
  const [me] = placeParts([part]);
  if (!me) return part;
  const over = placeParts(parts.filter((p) => p.id !== part.id)).filter((p) => overlap1(me, p, 0) > 0.5 && overlap1(me, p, 1) > 0.5);
  return { ...part, z: Math.max(0, ...over.map((p) => p.part.z + p.box[2])) };
}

/** encaixa na grade: meio módulo para LEGO, 1 mm para o resto */
export const snapStep = (def: PartDef) => (def.system === "lego" ? MODULE / 2 : 1);

const overlap1 = (a: Placed, b: Placed, axis: 0 | 1 | 2) => {
  const k = (["x", "y", "z"] as const)[axis];
  return (a.box[axis] + b.box[axis]) / 2 - Math.abs(a.center[k] - b.center[k]);
};
/** quanto as caixas se atravessam no eixo em que menos se atravessam, mm */
export const overlap = (a: Placed, b: Placed) => Math.min(overlap1(a, b, 0), overlap1(a, b, 1), overlap1(a, b, 2));

/* ------------------------------------------------------------------ */
/*                         montagem automática                        */
/* ------------------------------------------------------------------ */

export interface Plan {
  controller: string;
  motor: string;
  wheel: string;
  /** rodas com motor: 2 (com roda boba) ou 4 */
  wheels: 2 | 4;
  sensors: string[];
  gripper: string | null;
  /** só fora do LEGO, que já traz bateria e acionamento no hub */
  driver?: string | null;
  battery?: string | null;
  extras?: string[];
}

export type Goal = "linha" | "resgate";
export type KitId = "spike" | "ev3" | "arduino" | "forte";
export const KITS: Record<KitId, { label: string; system: PartSystem; description: string; plan: (g: Goal) => Plan }> = {
  spike: {
    label: "LEGO SPIKE Prime",
    system: "lego",
    description: "Peças do conjunto 45678, que traz um sensor de cor: o segundo é à parte, como as rodas grandes.",
    plan: (g) =>
      g === "linha"
        ? { controller: "spike-hub", motor: "spike-motor-m", wheel: "lego-roda-56", wheels: 2, sensors: ["spike-cor", "spike-cor"], gripper: null }
        : { controller: "spike-hub", motor: "spike-motor-g", wheel: "lego-roda-88", wheels: 2, sensors: ["spike-cor", "spike-cor", "spike-distancia"], gripper: "garra-lego", extras: ["spike-motor-m"] },
  },
  ev3: {
    label: "LEGO MINDSTORMS EV3",
    system: "lego",
    description: "Bloco EV3, dois motores grandes e sensores de cor.",
    plan: (g) =>
      g === "linha"
        ? { controller: "ev3-brick", motor: "ev3-motor-g", wheel: "lego-roda-56-28", wheels: 2, sensors: ["ev3-cor", "ev3-cor"], gripper: null }
        : { controller: "ev3-brick", motor: "ev3-motor-g", wheel: "lego-roda-56-28", wheels: 2, sensors: ["ev3-cor", "ev3-cor", "ev3-ultrassom", "ev3-giro"], gripper: "garra-lego", extras: ["ev3-motor-m"] },
  },
  arduino: {
    label: "Arduino com motores TT",
    system: "arduino",
    description: "O kit mais barato e fácil de achar: Uno, ponte H e motores amarelos.",
    plan: (g) =>
      g === "linha"
        ? { controller: "arduino-uno", motor: "tt-motor", wheel: "roda-tt", wheels: 2, sensors: ["tcrt5000", "tcrt5000"], gripper: null, driver: "l298n", battery: "bateria-18650" }
        : { controller: "arduino-mega", motor: "tt-motor-120", wheel: "roda-tt", wheels: 4, sensors: ["tcrt-5x", "tcs34725", "tcs34725", "hc-sr04", "hc-sr04", "hc-sr04", "mpu6050"], gripper: "garra-servo", driver: "shield-l293d", battery: "bateria-18650", extras: ["lm2596"] },
  },
  forte: {
    label: "ESP32 com motores de 25 mm",
    system: "arduino",
    description: "Motores de metal, com força de sobra para rampas.",
    plan: (g) =>
      g === "linha"
        ? { controller: "esp32-devkit", motor: "motor-25d", wheel: "roda-80", wheels: 2, sensors: ["qtr-8a"], gripper: null, driver: "tb6612", battery: "lipo-3s", extras: ["lm2596"] }
        : { controller: "esp32-devkit", motor: "motor-25d", wheel: "roda-80", wheels: 2, sensors: ["tcrt-5x", "tcs34725", "tcs34725", "hc-sr04", "hc-sr04", "hc-sr04", "mpu6050"], gripper: "garra-servo", driver: "l298n", battery: "lipo-3s", extras: ["lm2596"] },
  },
};

/** as peças que a pessoa já escolheu, como plano de montagem; `null` se faltar o essencial */
export function planFrom(parts: RobotPart[]): Plan | null {
  const defs = parts.flatMap((p) => partDef(p.ref) ?? []);
  const pick = (f: (d: PartDef) => unknown) => defs.find(f)?.id;
  const controller = pick((d) => d.controller);
  const motor = pick((d) => d.motor?.traction);
  const wheel = pick((d) => d.wheel);
  if (!controller || !motor || !wheel) return null;
  const known = new Set<PartDef>();
  const used = (d?: PartDef) => {
    if (d) known.add(d);
  };
  [controller, motor, wheel].forEach((id) => used(partDef(id)));
  const driver = pick((d) => d.driver) ?? null;
  const battery = pick((d) => d.battery && !d.controller) ?? null;
  const gripper = pick((d) => d.gripper) ?? null;
  [driver, battery, gripper].forEach((id) => id && used(partDef(id)));
  return {
    controller,
    motor,
    wheel,
    wheels: defs.filter((d) => d.motor?.traction).length >= 4 ? 4 : 2,
    sensors: defs.filter((d) => d.sensor).map((d) => d.id),
    gripper,
    driver,
    battery,
    extras: defs.filter((d) => !known.has(d) && !d.sensor && !d.wheel && !d.caster && !["estrutura", "technic"].includes(d.group)).map((d) => d.id),
  };
}

/**
 * Monta o robô: motores e rodas embaixo, estrutura sobre os motores, eletrônica
 * em cima, sensores de linha à frente e rente à pista, distância na frente e
 * dos lados, garra à frente. Mesma entrada, mesma montagem.
 */
export function assemble(plan: Plan): RobotPart[] {
  const motor = partDef(plan.motor)!;
  const wheel = partDef(plan.wheel)!;
  const controller = partDef(plan.controller)!;
  const lego = controller.system === "lego";
  const [mw, ml, mh] = motor.size;
  const R = wheel.wheel!.diameter / 2;
  const W = wheel.wheel!.width;
  const { shaft: s, oneSided } = motor.motor!;
  const parts: RobotPart[] = [];
  const put = (ref: string, q: Partial<RobotPart>) => {
    parts.push(newPart(ref, q));
    return partBox(partDef(ref)!, parts[parts.length - 1]);
  };

  /* base: motores com o eixo na altura do centro da roda */
  const motorZ = Math.max(4, R - s.z);
  const deckZ = motorZ + mh;
  const four = plan.wheels === 4;
  const inner = ml / 2 + s.y; // do eixo até a ponta de dentro do motor
  const axles = four ? [inner + 4, -(inner + 4)] : [lego ? 24 : 20];
  const deckL = lego ? 15 * MODULE : four || ml > 60 || plan.gripper ? 180 : 150;
  const deckW = lego ? 11 * MODULE : deckL === 180 ? 120 : 100;
  const motorX = Math.max(mw / 2 + 2, deckW / 2 - mw / 2);
  const wheelX = motorX + mw / 2 + 4 + W / 2;
  for (const y of axles)
    for (const side of [-1, 1]) {
      const back = y < 0 && four;
      put(plan.motor, { x: side * motorX, y: y - (back ? -1 : 1) * s.y, z: motorZ, yaw: back ? 180 : 0, roll: oneSided && side < 0 !== back ? 180 : 0, name: `Motor ${side < 0 ? "esquerdo" : "direito"}${four ? (back ? " de trás" : " da frente") : ""}` });
      put(plan.wheel, { x: side * wheelX, y, z: 0 });
      if (lego) put("lego-eixo-5", { x: side * (motorX + mw / 2), y, z: R - 2.4, yaw: 90 });
    }

  /* estrutura */
  const front = deckL / 2;
  let top: number;
  if (lego) {
    put("lego-quadro-11x15", { z: deckZ });
    for (const y of [-40, 40]) put("lego-viga-9", { y, z: deckZ + MODULE, yaw: 90 });
    top = deckZ + 2 * MODULE;
  } else {
    put(`chapa-${deckW}x${deckL}`, { z: deckZ });
    const gap = 40;
    for (const x of [-1, 1]) for (const y of [-1, 1]) put(`espacador-${gap}`, { x: x * (deckW / 2 - 8), y: y * (front - 10), z: deckZ + 3 });
    put(`chapa-${deckW}x${deckL}`, { z: deckZ + 3 + gap });
    // bateria e ponte H entre as chapas
    if (plan.battery) put(plan.battery, { y: -front / 2 + 4, z: deckZ + 3, yaw: 90 });
    if (plan.driver && plan.driver !== "shield-l293d") put(plan.driver, { y: front / 2 - 6, z: deckZ + 3 });
    top = deckZ + 6 + gap;
  }
  const boardY = lego ? -8 : -front / 2 + 40;
  put(plan.controller, { y: boardY, z: top });
  // o shield encaixa em cima da placa, com as barras de pinos alinhadas pela ponta do USB
  if (plan.driver === "shield-l293d" && !lego) put(plan.driver, { y: boardY - (controller.size[1] - partDef(plan.driver)!.size[1]) / 2, z: top + 1.6 });
  /** coluna de espaçadores entre duas alturas */
  const column = (x: number, y: number, from: number, to: number) => {
    let z = from;
    for (const h of [40, 25, 15, 10, 5]) for (; z + h <= to + 0.5; z += h) put(`espacador-${h}`, { x, y, z });
  };
  if (!four) {
    const c = partDef(lego ? "lego-roda-boba" : "roda-boba")!;
    const y = -front + 18;
    put(c.id, { y, z: 0 });
    if (lego) for (let z = c.size[2]; z + 9.6 <= deckZ + 0.1; z += 9.6) put("lego-tijolo-2x4", { y, z });
    else column(0, y, c.size[2], deckZ);
  }

  /* sensores */
  const defs = plan.sensors.flatMap((id) => partDef(id) ?? []);
  const down = defs.filter((d) => d.sensor!.kinds.some((k) => k === "line" || k === "color"));
  const bars = down.filter((d) => d.sensor!.offsets);
  const single = down.filter((d) => !d.sensor!.offsets);
  const low = (d: PartDef) => (d.sensor!.best ? Math.round((d.sensor!.best[0] + d.sensor!.best[1]) / 2) : 5);
  // LEGO: à frente do quadro, presos por vigas; chapa: embaixo da borda, em espaçadores
  let y = lego ? front : front - 2;
  const hang = (d: PartDef, x: number, at: number) => {
    const z = low(d);
    put(d.id, { x, y: at, z });
    if (lego) {
      put("lego-viga-5", { x, y: front + 4, z: z + d.size[2] });
      // vigas em pé, encostadas no quadro, quando ele fica mais alto que o sensor
      let foot = z + d.size[2] + MODULE;
      for (const n of [9, 7, 5, 3, 2]) for (; foot + n * MODULE <= deckZ + MODULE; foot += n * MODULE) put(`lego-viga-${n}`, { x, y: front + 4, z: foot, pitch: 90 });
    } else column(x, at, z + d.size[2], deckZ);
  };
  for (const d of bars) {
    hang(d, 0, lego ? y + d.size[1] / 2 : y - d.size[1] / 2);
    y += (lego ? 1 : -1) * (d.size[1] + 1);
  }
  if (single.length) {
    const [w, l] = single.reduce(([a, b], d) => [Math.max(a, d.size[0]), Math.max(b, d.size[1])], [0, 0]);
    // com uma barra de linha, os de cor ficam atrás dela, um de cada lado
    const pitch = bars.length ? Math.max(w, 52) : w + (lego ? 0 : 14);
    single.forEach((d, i) => hang(d, (i - (single.length - 1) / 2) * pitch, lego ? y + l / 2 : y - l / 2));
  }
  const grip = plan.gripper ? partDef(plan.gripper)! : null;
  const gripZ = deckZ + (lego ? MODULE : 3);
  if (grip) put(grip.id, { y: front + grip.size[1] / 2 - (lego ? 0 : 6), z: gripZ });
  const far = defs.filter((d) => d.sensor!.kinds.includes("distance"));
  far.forEach((d, i) => {
    const [dw, dl] = d.size;
    // no LEGO o hub ocupa o quadro todo: o sensor vai à frente, sobre a garra
    if (i === 0) put(d.id, { y: front + (lego ? dl / 2 : -dl / 2), z: lego ? (grip ? gripZ + grip.size[2] : deckZ) : top, name: "Distância frontal" });
    else if (i < 3) {
      const side = i === 1 ? -1 : 1;
      put(d.id, { x: side * (deckW / 2 - dl / 2), y: front - dl - dw / 2 - 4, z: top, yaw: side < 0 ? 270 : 90, name: `Distância ${side < 0 ? "esquerda" : "direita"}` });
    } else put(d.id, { x: (i - 3) * (dw + 2), y: -front + dl / 2, z: top, yaw: 180, name: "Distância traseira" });
  });
  const [, cl, ch] = controller.size;
  const cy = parts.find((p) => p.ref === plan.controller)!.y;
  defs.filter((d) => d.sensor!.kinds.includes("gyro")).forEach((d, i) => put(d.id, { x: i * (d.size[0] + 2), y: lego ? cy : cy - cl / 2 - d.size[1] / 2 - 2, z: lego ? top + ch : top }));
  defs.filter((d) => d.sensor!.kinds.includes("touch")).forEach((d, i) => put(d.id, { x: (i ? 1 : 0) * (d.size[0] + 4), y: -front - d.size[1] / 2, z: deckZ, yaw: 180, name: "Toque traseiro" }));

  /* o que sobrou fica sobre a eletrônica, em fila */
  const rest = (plan.extras ?? []).map((id) => partDef(id)!);
  // no LEGO o hub toma o quadro: centrados em cima dele, para não ficarem pendurados
  let x = lego ? -(rest.reduce((n, d) => n + d.size[0] + 4, -4) / 2) : -deckW / 2;
  for (const d of rest) {
    const spot = newPart(d.id, { x: x + d.size[0] / 2, y: -front + d.size[1] / 2 });
    parts.push(dropPart(parts, spot));
    x += d.size[0] + 4;
  }
  return parts;
}

/* ------------------------------------------------------------------ */
/*                        conferência das peças                       */
/* ------------------------------------------------------------------ */

export interface PartIssue {
  id: string;
  level: "error" | "warning";
  title: string;
  detail: string;
  partId?: string;
}

const BUS_LABEL: Record<Bus, string> = { lpf2: "porta SPIKE", ev3: "porta EV3", pinos: "pinos" };

/** ligações, alimentação e encaixe: o que impede a montagem de funcionar */
export function verifyParts(parts: RobotPart[]): PartIssue[] {
  const placed = placeParts(parts);
  if (!placed.length) return [];
  const out: PartIssue[] = [];
  const add = (id: string, level: PartIssue["level"], title: string, detail: string, partId?: string) => out.push({ id, level, title, detail, partId });
  const brains = placed.filter((p) => p.def.controller);
  const wired = placed.filter((p) => p.def.bus && !p.def.controller);
  const motors = wired.filter((p) => p.def.motor);

  if (!brains.length) add("no-brain", "error", "Falta a placa ou o hub", "Sem controlador, nada liga. Adicione um em Placas e hubs.");
  else {
    for (const p of wired) if (!brains.some((b) => b.def.bus === p.def.bus)) add(`bus-${p.part.id}`, "error", `${p.def.name} não liga neste controlador`, `Ele usa ${BUS_LABEL[p.def.bus!]}, e o robô tem ${brains.map((b) => b.def.name).join(" e ")}.`, p.part.id);
    // dois hubs iguais somam as portas; placas de pino somam os pinos
    for (const bus of new Set(brains.map((x) => x.def.bus))) {
      const same = brains.filter((x) => x.def.bus === bus);
      const b = same[0];
      const total = (k: "motors" | "sensors" | "pins") => same.reduce((n, x) => n + (x.def.controller![k] ?? 0), 0);
      const c = { ...b.def.controller!, motors: total("motors"), sensors: total("sensors"), pins: total("pins") };
      const mine = wired.filter((p) => p.def.bus === bus);
      const m = mine.filter((p) => p.def.motor).length;
      const rest = mine.length - m;
      if (b.def.bus !== "pinos") {
        if (c.shared ? mine.length > c.motors : m > c.motors || rest > c.sensors)
          add("ports", "error", "Faltam portas", c.shared ? `São ${mine.length} peças para as ${c.motors} portas do ${b.def.name}.` : `O ${b.def.name} tem ${c.motors} portas de motor e ${c.sensors} de sensor; o robô usa ${m} e ${rest}.`);
      } else {
        const need = mine.reduce((n, p) => n + (p.def.pins ?? 0), 0) + (mine.some((p) => p.def.pins === 0) ? 2 : 0);
        if (need > (c.pins ?? 0)) add("pins", "error", "Faltam pinos", `As peças pedem ${need} pinos e o ${b.def.name} tem ${c.pins}.`);
      }
    }
  }
  const direct = motors.filter((p) => p.def.bus === "pinos").length;
  const channels = placed.reduce((n, p) => n + (p.def.driver?.channels ?? 0), 0);
  // dois motores do mesmo lado podem dividir um canal
  if (direct && channels === 0) add("driver", "error", "Falta a ponte H", "A placa não aguenta ligar motor direto no pino. Adicione uma ponte H ou um shield de motores.");
  else if (direct > channels * 2) add("driver", "error", "Ponte H pequena", `São ${direct} motores para ${channels} canais, com no máximo dois motores em cada.`);
  const eye = placed.find((p) => p.def.sensor?.kinds.includes("camera") && !p.def.smart);
  const pi = placed.find((p) => p.def.sees);
  if (eye && !pi) add("camera", "error", "Câmera sem Raspberry Pi", "O cabo da câmera só entra no Raspberry Pi. Adicione um em Placas e hubs.", eye.part.id);
  if (pi && !placed.some((p) => ["power-bank", "lm2596"].includes(p.def.id))) add("pi-power", "warning", "Raspberry Pi sem 5 V próprios", "Ele pede 5 V e até 3 A. Adicione um power bank ou um regulador LM2596.", pi.part.id);
  if (brains.length > 2) add("brains", "warning", "Mais de dois controladores", "O simulador roda até dois programas: os dos dois primeiros.", brains[2].part.id);
  if (!placed.some((p) => p.def.battery)) add("power", "error", "Falta a bateria", "Adicione uma bateria em Energia.");
  const colors = placed.filter((p) => p.def.id === "tcs34725").length;
  if (colors > 1 && !placed.some((p) => p.def.expands === "i2c") && brains.some((b) => b.def.id !== "esp32-devkit" && b.def.id !== "pi-pico"))
    add("i2c", "warning", "Sensores de cor com o mesmo endereço", "O TCS34725 tem endereço I2C fixo. Para usar dois nesta placa, ligue-os por um multiplexador TCA9548A.");

  const rolling = placed.filter((p) => p.def.wheel || p.def.track);
  if (rolling.length) {
    if (!rolling.some((p) => p.center.x < 0) || !rolling.some((p) => p.center.x > 0)) add("one-side", "error", "Rodas de um lado só", "Ponha rodas à esquerda e à direita.");
    for (const p of rolling) if (p.part.z > 3) add(`air-${p.part.id}`, "warning", "Roda no ar", `Está a ${Math.round(p.part.z)} mm do chão.`, p.part.id);
    const train = driveTrain(placed);
    if (!train.length) add("no-motor", "error", "Rodas sem motor", "Adicione um motor de cada lado.");
    const forGrip = placed.some((p) => p.def.gripper) ? 1 : 0;
    for (const t of train.filter((x) => !x.wheel).slice(forGrip)) add(`loose-${t.motor.part.id}`, "warning", `${t.motor.part.name || t.motor.def.name} longe da roda`, "O eixo do motor não está alinhado com nenhuma roda. Alinhe os dois ou ligue por engrenagens.", t.motor.part.id);
  } else if (motors.length) add("no-wheel", "error", "Faltam as rodas", "Adicione rodas ou esteiras para o robô andar.");

  for (const p of placed) {
    const best = p.def.sensor?.best;
    if (best && (p.part.z < best[0] || p.part.z > best[1])) add(`height-${p.part.id}`, "warning", `${p.part.name || p.def.name} fora da altura boa`, `Está a ${Math.round(p.part.z)} mm da pista. Este sensor lê melhor entre ${best[0]} e ${best[1]} mm.`, p.part.id);
    if (p.def.gripper && p.def.system === "lego" && !motors.some((m) => !m.def.motor!.traction || driveTrain(placed).some((t) => t.motor === m && !t.wheel)))
      add("grip-motor", "warning", "Garra sem motor", "Adicione um motor para abrir e fechar a garra.", p.part.id);
    // solta no ar: não encosta em nada
    if (placed.length > 1 && p.part.z > 1 && !placed.some((q) => q !== p && overlap(p, q) > -3)) add(`float-${p.part.id}`, "warning", `${p.part.name || p.def.name} solta`, "Não encosta em nenhuma outra peça. Use “Encaixar” ou aproxime dela.", p.part.id);
  }

  // eixos, pinos e vigas se encaixam uns nos outros de propósito
  const solid = placed.filter((p) => !["technic", "estrutura"].includes(p.def.group) && !p.def.caster && !p.def.gripper);
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++) {
      // o shield se encaixa na placa: as barras de pinos entram uma na outra
      const pair = [solid[i].def.id, solid[j].def.id];
      if (pair.includes("shield-l293d") && pair.some((x) => x === "arduino-uno" || x === "arduino-mega") && Math.abs(solid[i].part.z - solid[j].part.z) > 1) continue;
      const n = overlap(solid[i], solid[j]);
      if (n > 4) add(`hit-${solid[i].part.id}-${solid[j].part.id}`, "warning", "Peças no mesmo lugar", `${solid[i].part.name || solid[i].def.name} e ${solid[j].part.name || solid[j].def.name} se atravessam ${Math.round(n)} mm.`, solid[j].part.id);
    }
  return out;
}
