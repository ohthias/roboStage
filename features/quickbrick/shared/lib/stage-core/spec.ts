import { defaultProject, emptyBoard, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import {
  STAGE_FORMAT,
  STAGE_SPEC_VERSION,
  type AssetFormat,
  type CameraPreset,
  type CollisionShape,
  type LightKind,
  type MaterialKind,
  type StageAsset,
  type StageDrawing,
  type StageLayer,
  type StageLight,
  type StageMarking,
  type StageMarkingKind,
  type StageObject,
  type StageObjectKind,
  type StageSpec,
  type StartKind,
  type StartPosition,
  type TextureKind,
  type Vec2,
  type Vec3,
} from "@/features/quickbrick/shared/lib/stage-core/contract";
import { sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { OBJECT_LIBRARY, type ObjectTemplate } from "@/features/quickbrick/shared/lib/stage-core/library";

export const uid = (prefix = "") =>
  prefix +
  (typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
    : Math.random().toString(36).slice(2, 14));

/** palco oficial da OBR Robótica Artística na Estadual 2026: 2,70 × 2,70 m com fita preta de 5 cm */
export const OBR_STAGE = { width: 2700, depth: 2700, height: 2000, borderTape: 50 } as const;

/** Medidas oficiais por etapa, dos manuais de 2026: Nacional p. 32, Estadual p. 26. */
export const OBR_STAGE_SIZES = [
  { etapa: "estadual", label: "Estadual", width: 2700, depth: 2700 },
  { etapa: "nacional", label: "Nacional", width: 5000, depth: 4000 },
] as const;

/** Etapa cujo palco oficial tem exatamente esta medida. */
export const officialStage = (width: number, depth: number) => OBR_STAGE_SIZES.find((s) => s.width === width && s.depth === depth) ?? null;

/** Palco vazio na medida pedida, com luzes e câmeras no lugar. */
function sizedStage(name: string, width: number, depth: number, height: number): StageSpec {
  const s = defaultStageSpec(name);
  s.stage = { width, depth, height };
  s.lights = defaultLights(width, depth);
  s.cameras = defaultCameras(width, depth);
  return s;
}

export const DEFAULT_LAYERS: StageLayer[] = [
  { id: "layer-base", name: "Estrutura", visible: true, locked: false },
  { id: "layer-set", name: "Cenografia", visible: true, locked: false },
  { id: "layer-floor", name: "Marcações e pistas", visible: true, locked: false },
  { id: "layer-light", name: "Iluminação", visible: true, locked: false },
];

export function defaultCameras(w: number, d: number): CameraPreset[] {
  return [
    { id: "cam-audience", name: "Plateia", position: { x: w / 2, y: d + 2600, z: 1500 }, target: { x: w / 2, y: d / 2, z: 200 }, fov: 45, ortho: false },
    { id: "cam-top", name: "Superior", position: { x: w / 2, y: d / 2, z: 5200 }, target: { x: w / 2, y: d / 2, z: 0 }, fov: 45, ortho: true },
  ];
}

export function defaultLights(w: number, d: number): StageLight[] {
  return [
    { id: "light-ambient", name: "Ambiente", kind: "ambient", position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: 0 }, color: "#ffffff", intensity: 1.2, angle: 0, penumbra: 0, castShadow: false, visible: true },
    { id: "light-key", name: "Luz principal", kind: "directional", position: { x: w * 0.2, y: d + 1800, z: 2600 }, target: { x: w / 2, y: d / 2, z: 0 }, color: "#fff7ed", intensity: 2.4, angle: 0, penumbra: 0, castShadow: true, visible: true },
  ];
}

function emptyTrack(): Project {
  const p = defaultProject();
  p.name = "Pista do palco";
  p.boards = [emptyBoard(1, 0, 0), emptyBoard(2, 3, 0), emptyBoard(3, 6, 0)];
  p.roomPos = { col: 10, row: 7 };
  return p;
}

export function defaultStageSpec(name = "Palco OBR Artística"): StageSpec {
  const { width, depth, height, borderTape } = OBR_STAGE;
  return {
    format: STAGE_FORMAT,
    version: STAGE_SPEC_VERSION,
    id: uid("stage-"),
    name,
    revision: 1,
    updatedAt: new Date().toISOString(),
    units: "mm",
    stage: { width, depth, height },
    floor: { color: "#fbfbf8", borderTape, borderColor: "#111827" },
    layers: DEFAULT_LAYERS.map((l) => ({ ...l })),
    objects: [],
    markings: [],
    drawings: [],
    track: emptyTrack(),
    trackVisible: true,
    trackLineWidth: 19,
    lights: defaultLights(width, depth),
    startPositions: [],
    cameras: defaultCameras(width, depth),
    assets: [],
    notes: "",
  };
}

export function objectFromTemplate(t: ObjectTemplate, at: Vec2, layerId?: string): StageObject {
  return {
    id: uid("obj-"),
    name: t.label,
    kind: t.kind,
    layerId: layerId ?? (t.category === "areas" ? "layer-floor" : t.category === "construcao" ? "layer-base" : "layer-set"),
    groupId: null,
    x: at.x,
    y: at.y,
    z: 0,
    w: t.w,
    d: t.d,
    h: t.h,
    thickness: t.thickness ?? 20,
    rot: 0,
    scale: 1,
    color: t.color,
    material: t.material,
    texture: t.material === "wood" ? "wood" : "none",
    visible: true,
    locked: false,
    collision: t.collision,
    walkable: !!t.walkable,
    movable: !!t.movable,
    assetId: null,
    notes: "",
  };
}

/* ------------------------------------------------------------------ */
/*                              predefinidos                          */
/* ------------------------------------------------------------------ */

export const STAGE_PRESETS: { id: string; label: string; description: string; build: () => StageSpec }[] = [
  { id: "obr-empty", label: "Palco da Estadual", description: "2,70 × 2,70 m, fita preta de 5 cm, sem cenografia.", build: () => defaultStageSpec() },
  { id: "obr-nacional", label: "Palco da Nacional", description: "5,0 × 4,0 m, do manual da Nacional 2026.", build: () => sizedStage("Palco da Nacional", 5000, 4000, 2500) },
  {
    id: "obr-backdrop",
    label: "Palco da Estadual com painéis",
    description: "Três painéis de 90 cm ao fundo, áreas de entrada nas laterais e um pedestal.",
    build: () => {
      const s = defaultStageSpec("Palco com painéis de fundo");
      const tpl = (k: string) => OBJECT_LIBRARY.find((o) => o.key === k)!;
      s.objects = [
        { ...objectFromTemplate(tpl("panel"), { x: 450, y: 60 }), name: "Painel esquerdo" },
        { ...objectFromTemplate(tpl("panel"), { x: 1350, y: 60 }), name: "Painel central", color: "#6366f1" },
        { ...objectFromTemplate(tpl("panel"), { x: 2250, y: 60 }), name: "Painel direito" },
        { ...objectFromTemplate(tpl("zone-entry"), { x: 250, y: 1350 }), name: "Entrada esquerda" },
        { ...objectFromTemplate(tpl("zone-exit"), { x: 2450, y: 1350 }), name: "Saída direita" },
        { ...objectFromTemplate(tpl("pedestal"), { x: 2200, y: 600 }), name: "Pedestal" },
      ];
      s.lights.push({
        id: uid("light-"),
        name: "Refletor central",
        kind: "spot",
        position: { x: 1350, y: 3600, z: 2600 },
        target: { x: 1350, y: 1350, z: 0 },
        color: "#fde68a",
        intensity: 4,
        angle: 28,
        penumbra: 0.4,
        castShadow: true,
        visible: true,
      });
      return s;
    },
  },
  {
    id: "rehearsal",
    label: "Sala de ensaio 4 × 3 m",
    description: "Área retangular maior, para ensaiar fora do palco oficial.",
    build: () => sizedStage("Sala de ensaio", 4000, 3000, 2500),
  },
];

/* ------------------------------------------------------------------ */
/*                              validação                             */
/* ------------------------------------------------------------------ */

const num = (v: unknown, d: number, min = -Infinity, max = Infinity) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : d;
const str = (v: unknown, d: string, max = 200) => (typeof v === "string" ? v.slice(0, max) : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const color = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v) ? v : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const id = (v: unknown, prefix: string) => (typeof v === "string" && v.length > 0 && v.length <= 60 ? v : uid(prefix));
const vec2 = (v: unknown): Vec2 | null => {
  const o = obj(v);
  return typeof o.x === "number" && typeof o.y === "number" && Number.isFinite(o.x) && Number.isFinite(o.y) ? { x: o.x, y: o.y } : null;
};
const vec3 = (v: unknown, d: Vec3): Vec3 => {
  const o = obj(v);
  return { x: num(o.x, d.x), y: num(o.y, d.y), z: num(o.z, d.z) };
};

const OBJECT_KINDS: StageObjectKind[] = [
  "floor", "platform", "wall", "divider", "curtain", "ramp", "stairs", "panel", "pedestal", "tunnel", "obstacle",
  "tree", "rock", "building", "furniture", "decor", "box", "cylinder", "sphere", "prism", "tube", "plate", "screen", "speaker", "truss",
  "zone-entry", "zone-exit", "zone-restricted", "zone-circulation", "model",
];
const MATERIALS: MaterialKind[] = ["matte", "wood", "metal", "plastic", "fabric", "glass", "emissive"];
const TEXTURES: TextureKind[] = ["none", "wood", "checker", "stripes", "grid", "noise"];
const COLLISIONS: CollisionShape[] = ["box", "cylinder", "none"];
const MARKING_KINDS: StageMarkingKind[] = ["tape", "rect", "circle", "cross", "text"];
const LIGHT_KINDS: LightKind[] = ["ambient", "directional", "spot", "point"];
const START_KINDS: StartKind[] = ["robot", "actor", "object"];
const ASSET_FORMATS: AssetFormat[] = ["glb", "gltf", "stl", "obj"];

export function sanitizeStageSpec(raw: unknown): StageSpec | null {
  const r = obj(raw);
  if (r.format !== STAGE_FORMAT) return null;
  const base = defaultStageSpec();
  const st = obj(r.stage);
  const width = num(st.width, base.stage.width, 500, 30000);
  const depth = num(st.depth, base.stage.depth, 500, 30000);
  const layers: StageLayer[] = arr(r.layers).map((v, i) => {
    const l = obj(v);
    return { id: id(l.id, "layer-"), name: str(l.name, `Camada ${i + 1}`, 60), visible: bool(l.visible, true), locked: bool(l.locked, false) };
  });
  if (!layers.length) layers.push(...base.layers);
  const layerIds = new Set(layers.map((l) => l.id));
  const layerOf = (v: unknown) => (typeof v === "string" && layerIds.has(v) ? v : layers[0].id);
  const si = obj(r.screenImage);
  const screenImage =
    typeof si.blobKey === "string" && /^image\/(png|jpeg|webp|gif)$/.test(String(si.mime))
      ? { name: str(si.name, "Imagem", 120), blobKey: si.blobKey.slice(0, 120), mime: String(si.mime), ...(typeof si.data === "string" ? { data: si.data } : {}) }
      : null;
  const assets: StageAsset[] = arr(r.assets).map((v) => {
    const a = obj(v);
    return {
      id: id(a.id, "asset-"),
      name: str(a.name, "Modelo", 120),
      format: oneOf(a.format, ASSET_FORMATS, "glb"),
      bytes: num(a.bytes, 0, 0),
      triangles: num(a.triangles, 0, 0),
      size: vec3(a.size, { x: 100, y: 100, z: 100 }),
      unitScale: num(a.unitScale, 1, 1e-6, 1e6),
      blobKey: str(a.blobKey, "", 120),
      ...(typeof a.data === "string" ? { data: a.data } : {}),
    };
  });
  const assetIds = new Set(assets.map((a) => a.id));

  const objects: StageObject[] = arr(r.objects).map((v, i) => {
    const o = obj(v);
    const kind = oneOf(o.kind, OBJECT_KINDS, "box");
    return {
      id: id(o.id, "obj-"),
      name: str(o.name, `Objeto ${i + 1}`, 80),
      kind,
      layerId: layerOf(o.layerId),
      groupId: typeof o.groupId === "string" ? o.groupId.slice(0, 60) : null,
      x: num(o.x, width / 2),
      y: num(o.y, depth / 2),
      z: num(o.z, 0, -5000, 20000),
      w: num(o.w, 300, 1, 30000),
      d: num(o.d, 300, 1, 30000),
      h: num(o.h, 300, 0, 30000),
      thickness: num(o.thickness, 20, 1, 5000),
      rot: num(o.rot, 0),
      scale: num(o.scale, 1, 0.01, 100),
      color: color(o.color, "#94a3b8"),
      material: oneOf(o.material, MATERIALS, "matte"),
      texture: oneOf(o.texture, TEXTURES, "none"),
      visible: bool(o.visible, true),
      locked: bool(o.locked, false),
      collision: oneOf(o.collision, COLLISIONS, kind.startsWith("zone-") ? "none" : "box"),
      walkable: bool(o.walkable, false),
      movable: bool(o.movable, false),
      assetId: typeof o.assetId === "string" && assetIds.has(o.assetId) ? o.assetId : null,
      notes: str(o.notes, "", 2000),
    };
  });

  const markings: StageMarking[] = arr(r.markings)
    .map((v): StageMarking | null => {
      const m = obj(v);
      const points = arr(m.points).map(vec2).filter((p): p is Vec2 => !!p);
      if (!points.length) return null;
      return {
        id: id(m.id, "mk-"),
        kind: oneOf(m.kind, MARKING_KINDS, "tape"),
        points,
        color: color(m.color, "#f59e0b"),
        width: num(m.width, 30, 1, 1000),
        label: str(m.label, "", 80),
        layerId: layerOf(m.layerId ?? "layer-floor"),
      };
    })
    .filter((m): m is StageMarking => !!m);

  const drawings: StageDrawing[] = arr(r.drawings)
    .map((v): StageDrawing | null => {
      const d = obj(v);
      const points = arr(d.points).map(vec2).filter((p): p is Vec2 => !!p);
      if (points.length < 2) return null;
      return { id: id(d.id, "dr-"), points, color: color(d.color, "#111827"), width: num(d.width, 15, 1, 1000), layerId: layerOf(d.layerId ?? "layer-floor") };
    })
    .filter((d): d is StageDrawing => !!d);

  const lights: StageLight[] = arr(r.lights).map((v, i) => {
    const l = obj(v);
    return {
      id: id(l.id, "light-"),
      name: str(l.name, `Luz ${i + 1}`, 60),
      kind: oneOf(l.kind, LIGHT_KINDS, "point"),
      position: vec3(l.position, { x: width / 2, y: depth + 1000, z: 2000 }),
      target: vec3(l.target, { x: width / 2, y: depth / 2, z: 0 }),
      color: color(l.color, "#ffffff"),
      intensity: num(l.intensity, 1, 0, 10),
      angle: num(l.angle, 30, 1, 89),
      penumbra: num(l.penumbra, 0.3, 0, 1),
      castShadow: bool(l.castShadow, false),
      visible: bool(l.visible, true),
    };
  });

  const startPositions: StartPosition[] = arr(r.startPositions).map((v, i) => {
    const s = obj(v);
    const robot = sanitizeRobot(s.robot);
    return {
      id: id(s.id, "start-"),
      label: str(s.label, `Posição ${i + 1}`, 60),
      kind: oneOf(s.kind, START_KINDS, "robot"),
      x: num(s.x, width / 2),
      y: num(s.y, depth / 2),
      angle: num(s.angle, 0),
      size: num(s.size, 250, 10, 5000),
      color: color(s.color, "#2563eb"),
      ...(robot ? { robot } : {}),
    };
  });

  const cameras: CameraPreset[] = arr(r.cameras).map((v, i) => {
    const c = obj(v);
    return {
      id: id(c.id, "cam-"),
      name: str(c.name, `Câmera ${i + 1}`, 60),
      position: vec3(c.position, { x: width / 2, y: depth + 2500, z: 1500 }),
      target: vec3(c.target, { x: width / 2, y: depth / 2, z: 0 }),
      fov: num(c.fov, 45, 10, 120),
      ortho: bool(c.ortho, false),
    };
  });

  const fl = obj(r.floor);
  return {
    format: STAGE_FORMAT,
    version: STAGE_SPEC_VERSION,
    id: id(r.id, "stage-"),
    name: str(r.name, base.name, 100),
    revision: Math.round(num(r.revision, 1, 1)),
    updatedAt: str(r.updatedAt, new Date().toISOString(), 40),
    units: "mm",
    stage: { width, depth, height: num(st.height, 2000, 0, 30000) },
    floor: { color: color(fl.color, base.floor.color), borderTape: num(fl.borderTape, 50, 0, 500), borderColor: color(fl.borderColor, base.floor.borderColor) },
    layers,
    objects,
    markings,
    drawings,
    track: sanitizeProject(r.track) ?? base.track,
    trackVisible: bool(r.trackVisible, true),
    trackLineWidth: num(r.trackLineWidth, 19, 5, 100),
    lights: Array.isArray(r.lights) ? lights : base.lights,
    startPositions,
    cameras: cameras.length ? cameras : defaultCameras(width, depth),
    ...(screenImage ? { screenImage } : {}),
    assets,
    notes: str(r.notes, "", 5000),
  };
}

/** devolve uma cópia com nova revisão (chamar ao salvar uma alteração) */
export const bumpRevision = (s: StageSpec): StageSpec => ({ ...s, revision: s.revision + 1, updatedAt: new Date().toISOString() });

export const objectSize = (o: StageObject) => ({ w: o.w * o.scale, d: o.d * o.scale, h: o.h * o.scale });

/**
 * Leva o palco para outra medida sem deixar nada para trás. As posições
 * acompanham o palco; robôs, móveis e adereços ficam no tamanho real; o que
 * atravessa o palco (cortina, parede de fundo, tablado) cresce junto.
 */
export function refitStage(spec: StageSpec, width: number, depth: number): StageSpec {
  const [fx, fy] = [width / spec.stage.width, depth / spec.stage.depth];
  if (fx === 1 && fy === 1) return spec;
  const at = <T extends Vec2>(p: T): T => ({ ...p, x: Math.round(p.x * fx), y: Math.round(p.y * fy) });
  const from = (p: Vec3): Vec3 => ({ ...p, x: Math.round(p.x * fx), y: Math.round(p.y * fy) });
  const objects = spec.objects.map((o) => {
    const q = ((o.rot % 180) + 180) % 180;
    const turned = Math.abs(q - 90) < 1;
    if (!turned && q > 1 && q < 179) return at(o);
    const { w, d } = objectSize(o);
    const [lenX, lenY] = turned ? [d, w] : [w, d];
    const gx = lenX >= spec.stage.width * 0.6 ? fx : 1;
    const gy = lenY >= spec.stage.depth * 0.6 ? fy : 1;
    // quem estava encostado na borda continua encostado, com a mesma folga
    const side = (pos: number, len: number, full: number, next: number, grow: number) => {
      const lo = pos - len / 2;
      const hi = full - pos - len / 2;
      if (grow === 1 && Math.min(lo, hi) < full * 0.12) return lo < hi ? lo + len / 2 : next - hi - len / 2;
      return (pos * next) / full;
    };
    return {
      ...o,
      x: Math.round(side(o.x, lenX, spec.stage.width, width, gx)),
      y: Math.round(side(o.y, lenY, spec.stage.depth, depth, gy)),
      w: Math.round(o.w * (turned ? gy : gx)),
      d: Math.round(o.d * (turned ? gx : gy)),
    };
  });
  return {
    ...spec,
    stage: { ...spec.stage, width, depth },
    objects,
    markings: spec.markings.map((m) => ({ ...m, points: m.points.map(at) })),
    drawings: spec.drawings.map((m) => ({ ...m, points: m.points.map(at) })),
    startPositions: spec.startPositions.map(at),
    lights: spec.lights.map((l) => ({ ...l, position: from(l.position), target: from(l.target) })),
    cameras: spec.cameras.map((c) => ({ ...c, position: { ...from(c.position), z: Math.round(c.position.z * Math.max(1, Math.max(fx, fy))) }, target: from(c.target) })),
  };
}
