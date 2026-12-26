import {
  ROBOT_FORMAT,
  ROBOT_SPEC_VERSION,
  type ChassisShape,
  type DriveKind,
  type GripperKind,
  type RobotGripper,
  type RobotSensor,
  type RobotSpec,
  type SensorKind,
} from "./contract";

export const robotUid = (prefix = "robot-") =>
  prefix +
  (typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
    : Math.random().toString(36).slice(2, 14));

export const MAX_SENSORS = 24;

/** limites aceitos pelo editor e pela importação, em mm (ou na unidade do campo) */
export const LIMITS = {
  width: [30, 1000],
  length: [30, 1000],
  height: [10, 1000],
  clearance: [0, 200],
  wheelDiameter: [10, 300],
  wheelWidth: [3, 100],
  trackWidth: [20, 1000],
  wheelBase: [10, 1000],
  offset: [-600, 600],
  sensorZ: [0, 1000],
  maxRpm: [0, 3000],
  responseMs: [0, 2000],
  range: [10, 4000],
  fov: [1, 90],
  spot: [1, 60],
  reach: [10, 500],
  opening: [10, 500],
} as const satisfies Record<string, readonly [number, number]>;

const SENSOR_DEFAULTS: Record<SensorKind, Pick<RobotSensor, "z" | "range" | "fov" | "spot">> = {
  line: { z: 5, range: 100, fov: 20, spot: 8 },
  color: { z: 10, range: 100, fov: 20, spot: 12 },
  distance: { z: 60, range: 800, fov: 20, spot: 8 },
  touch: { z: 30, range: 100, fov: 20, spot: 8 },
  gyro: { z: 60, range: 100, fov: 20, spot: 8 },
};

export function newSensor(kind: SensorKind, at: Partial<RobotSensor> = {}): RobotSensor {
  return { id: robotUid("s-"), name: "", kind, x: 0, y: 0, angle: 0, ...SENSOR_DEFAULTS[kind], ...at };
}

export function defaultRobot(name = "Meu robô"): RobotSpec {
  return {
    format: ROBOT_FORMAT,
    version: ROBOT_SPEC_VERSION,
    id: robotUid(),
    name,
    revision: 1,
    updatedAt: new Date().toISOString(),
    units: "mm",
    chassis: { shape: "plates", width: 110, length: 150, height: 60, clearance: 18 },
    drive: { kind: "two-wheel", wheelDiameter: 65, wheelWidth: 26, trackWidth: 140, wheelBase: 90, axleY: -25, casterY: 50 },
    motors: { maxRpm: 120, responseMs: 120 },
    sensors: [
      newSensor("line", { id: "s-esq", name: "Linha esquerda", x: -14, y: 82 }),
      newSensor("line", { id: "s-dir", name: "Linha direita", x: 14, y: 82 }),
    ],
    gripper: null,
    appearance: { body: "#2563eb", accent: "#facc15", wheels: "#1f2937", led: "#22d3ee" },
    notes: "",
  };
}

/* ------------------------------------------------------------------ */
/*                              validação                             */
/* ------------------------------------------------------------------ */

const num = (v: unknown, d: number, [min, max]: readonly [number, number]) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : d;
const str = (v: unknown, d: string, max: number) => (typeof v === "string" ? v.slice(0, max) : d);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const color = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

export const DRIVES: DriveKind[] = ["two-wheel", "four-wheel", "tracks", "omni", "static"];
export const SHAPES: ChassisShape[] = ["plates", "box", "rounded", "round"];
export const SENSOR_KINDS: SensorKind[] = ["line", "color", "distance", "touch", "gyro"];
export const GRIPPERS: GripperKind[] = ["claw", "scoop"];

/** lê um robô de arquivo, navegador ou cena salva; `null` se não for um robô desta versão */
export function sanitizeRobot(raw: unknown): RobotSpec | null {
  const r = obj(raw);
  if (r.format !== ROBOT_FORMAT) return null;
  // Um arquivo de versão futura pode ter campos que esta tela apagaria ao salvar.
  if (typeof r.version !== "number" || r.version > ROBOT_SPEC_VERSION) return null;
  const d = defaultRobot();
  const c = obj(r.chassis);
  const dr = obj(r.drive);
  const m = obj(r.motors);
  const a = obj(r.appearance);
  const seen = new Set<string>();
  const sensors: RobotSensor[] = (Array.isArray(r.sensors) ? r.sensors : []).slice(0, MAX_SENSORS).map((v) => {
    const s = obj(v);
    const kind = oneOf(s.kind, SENSOR_KINDS, "line");
    const base = SENSOR_DEFAULTS[kind];
    let id = typeof s.id === "string" && s.id && s.id.length <= 60 ? s.id : robotUid("s-");
    if (seen.has(id)) id = robotUid("s-");
    seen.add(id);
    return {
      id,
      name: str(s.name, "", 60),
      kind,
      x: num(s.x, 0, LIMITS.offset),
      y: num(s.y, 0, LIMITS.offset),
      z: num(s.z, base.z, LIMITS.sensorZ),
      angle: num(s.angle, 0, [-360, 360]),
      range: num(s.range, base.range, LIMITS.range),
      fov: num(s.fov, base.fov, LIMITS.fov),
      spot: num(s.spot, base.spot, LIMITS.spot),
    };
  });
  const g = obj(r.gripper);
  const gripper: RobotGripper | null =
    r.gripper && typeof r.gripper === "object"
      ? {
          kind: oneOf(g.kind, GRIPPERS, "claw"),
          y: num(g.y, 60, LIMITS.offset),
          z: num(g.z, 30, LIMITS.sensorZ),
          reach: num(g.reach, 70, LIMITS.reach),
          opening: num(g.opening, 80, LIMITS.opening),
        }
      : null;
  return {
    format: ROBOT_FORMAT,
    version: ROBOT_SPEC_VERSION,
    id: typeof r.id === "string" && r.id && r.id.length <= 60 ? r.id : robotUid(),
    name: str(r.name, d.name, 80).trim() || d.name,
    revision: Math.round(num(r.revision, 1, [1, 1e9])),
    updatedAt: str(r.updatedAt, d.updatedAt, 40),
    units: "mm",
    chassis: {
      shape: oneOf(c.shape, SHAPES, d.chassis.shape),
      width: num(c.width, d.chassis.width, LIMITS.width),
      length: num(c.length, d.chassis.length, LIMITS.length),
      height: num(c.height, d.chassis.height, LIMITS.height),
      clearance: num(c.clearance, d.chassis.clearance, LIMITS.clearance),
    },
    drive: {
      kind: oneOf(dr.kind, DRIVES, d.drive.kind),
      wheelDiameter: num(dr.wheelDiameter, d.drive.wheelDiameter, LIMITS.wheelDiameter),
      wheelWidth: num(dr.wheelWidth, d.drive.wheelWidth, LIMITS.wheelWidth),
      trackWidth: num(dr.trackWidth, d.drive.trackWidth, LIMITS.trackWidth),
      wheelBase: num(dr.wheelBase, d.drive.wheelBase, LIMITS.wheelBase),
      axleY: num(dr.axleY, d.drive.axleY, LIMITS.offset),
      casterY: dr.casterY === null ? null : num(dr.casterY, 50, LIMITS.offset),
    },
    motors: {
      maxRpm: num(m.maxRpm, d.motors.maxRpm, LIMITS.maxRpm),
      responseMs: num(m.responseMs, d.motors.responseMs, LIMITS.responseMs),
    },
    sensors,
    gripper,
    appearance: {
      body: color(a.body, d.appearance.body),
      accent: color(a.accent, d.appearance.accent),
      wheels: color(a.wheels, d.appearance.wheels),
      led: color(a.led, d.appearance.led),
    },
    notes: str(r.notes, "", 4000),
  };
}

export const bumpRobot = (r: RobotSpec): RobotSpec => ({ ...r, revision: r.revision + 1, updatedAt: new Date().toISOString() });

/** cópia independente: outro id, revisão 1 */
export const duplicateRobot = (r: RobotSpec, name = `${r.name} (cópia)`): RobotSpec => ({
  ...structuredClone(r),
  id: robotUid(),
  name: name.slice(0, 80),
  revision: 1,
  updatedAt: new Date().toISOString(),
});

/** o conteúdo mudou? (ignora revisão e data) */
export const sameRobot = (a: RobotSpec, b: RobotSpec) =>
  JSON.stringify({ ...a, revision: 0, updatedAt: "" }) === JSON.stringify({ ...b, revision: 0, updatedAt: "" });
