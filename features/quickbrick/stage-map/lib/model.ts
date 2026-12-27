import type { CastPiece } from "@/features/quickbrick/shared/lib/stage-core/pieces";
import { isZone } from "@/features/quickbrick/shared/lib/stage-core/library";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { robotFootprint, topSpeed, topTurnRate } from "@/features/quickbrick/shared/lib/robot-core/geometry";
import { sanitizeRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import type { StageObject, StageSpec, StartPosition, Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultStageSpec, sanitizeStageSpec, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import {
  SHOW_FORMAT,
  SHOW_VERSION,
  type Act,
  type ActionKind,
  type ActionLane,
  type AudioClip,
  type AvatarStyle,
  type CameraCut,
  type Cue,
  type Interp,
  type IntentionalContact,
  type Keyframe,
  type LightKey,
  type MotionMode,
  type MotionProfile,
  type MusicMarker,
  type Participant,
  type ParticipantGroup,
  type ParticipantKind,
  type Rehearsal,
  type RehearsalStatus,
  type Resource,
  type RobotAction,
  type RobotModel,
  type Scene,
  type SceneStatus,
  type ScreenClip,
  ScreenKind,
  ScriptItem,
  type ScriptKind,
  type SegmentCurve,
  type ShowDoc,
  type TransitionKind,
} from "@/features/quickbrick/stage-map/lib/show-types";
import type { ToolTagTone } from "@/components/kit";

export { uid };

/* ------------------------------------------------------------------ */
/*                               rótulos                              */
/* ------------------------------------------------------------------ */

export const PARTICIPANT_KIND_LABEL: Record<ParticipantKind, string> = {
  actor: "Ator",
  "robot-mobile": "Robô móvel",
  "robot-static": "Robô estacionário",
  "set-mobile": "Cenário móvel",
  "set-static": "Cenário estático",
  object: "Objeto manipulável",
  zone: "Área de interação",
};

export const MOTION_MODE_LABEL: Record<MotionMode, string> = {
  free: "Movimento livre",
  differential: "Tração diferencial",
  omni: "Omnidirecional",
  line: "Seguidor de linha",
  static: "Estacionário",
  custom: "Personalizado",
};

export const ROBOT_MODEL_LABEL: Record<RobotModel, string> = {
  "two-wheel": "Duas rodas",
  "four-wheel": "Quatro rodas",
  omni: "Omnidirecional",
  humanoid: "Humanoide",
  arm: "Braço robótico",
  claw: "Robô com garra",
  line: "Seguidor de linha",
  static: "Estacionário",
};

export const AVATAR_LABEL: Record<AvatarStyle, string> = {
  actor: "Ator",
  dancer: "Dançarino",
  narrator: "Narrador",
  operator: "Operador",
  custom: "Personalizado",
};

export const INTERP_LABEL: Record<Interp, string> = {
  linear: "Linear",
  smooth: "Suave",
  easeIn: "Ease-in",
  easeOut: "Ease-out",
  easeInOut: "Ease-in-out",
  constant: "Constante",
  path: "Baseada em trajetória",
};

export const STATUS_LABEL: Record<SceneStatus, string> = {
  planning: "Em planejamento",
  developing: "Em desenvolvimento",
  ready: "Pronta para ensaio",
  validated: "Validada",
  review: "Necessita revisão",
};

export const STATUS_TONE: Record<SceneStatus, ToolTagTone> = {
  planning: "paper",
  developing: "info",
  ready: "warning",
  validated: "success",
  review: "error",
};

export const TRANSITION_LABEL: Record<TransitionKind, string> = {
  cut: "Corte seco",
  fade: "Fade",
  blackout: "Blecaute",
  crossfade: "Fusão",
};

export const ACTION_LABEL: Record<ActionKind, string> = {
  arm: "Levantar braço",
  claw: "Abrir/fechar garra",
  mechanism: "Acionar mecanismo",
  rotate: "Girar estrutura",
  light: "Iluminação do robô",
  sound: "Reproduzir som",
  "move-set": "Mover cenário",
  routine: "Iniciar rotina",
  "wait-event": "Aguardar evento",
  interact: "Interagir",
  animation: "Animação",
  custom: "Personalizada",
};

export const ACTION_LANE: Record<ActionKind, ActionLane> = {
  arm: "mechanical",
  claw: "mechanical",
  mechanism: "mechanical",
  rotate: "mechanical",
  "move-set": "mechanical",
  routine: "mechanical",
  "wait-event": "mechanical",
  custom: "mechanical",
  light: "lighting",
  sound: "sfx",
  animation: "animation",
  interact: "interaction",
};

export const LANE_LABEL: Record<ActionLane, string> = {
  mechanical: "Ações mecânicas",
  lighting: "Iluminação",
  sfx: "Efeitos sonoros",
  animation: "Animações",
  interaction: "Interações",
};

export const ACTOR_ANIMATIONS = [
  { id: "walk", label: "Caminhar" },
  { id: "run", label: "Correr" },
  { id: "turn", label: "Girar" },
  { id: "idle", label: "Parar" },
  { id: "wave", label: "Acenar" },
  { id: "crouch", label: "Agachar" },
  { id: "dance", label: "Dançar" },
  { id: "interact", label: "Interagir" },
] as const;

export const SCRIPT_KIND_LABEL: Record<ScriptKind, string> = {
  line: "Fala",
  narration: "Narração",
  "stage-direction": "Rubrica",
  entrance: "Entrada",
  exit: "Saída",
  movement: "Movimentação",
  expression: "Expressão",
  interaction: "Interação",
  sfx: "Efeito sonoro",
  technical: "Orientação técnica",
};

export const CUE_KIND_LABEL: Record<Cue["kind"], string> = {
  music: "Início da música",
  entrance: "Entrada",
  routine: "Rotina robótica",
  meeting: "Encontro",
  mechanism: "Mecanismo",
  transition: "Transição",
  highlight: "Destaque",
  end: "Encerramento",
  custom: "Outro",
};

export const REHEARSAL_STATUS_LABEL: Record<RehearsalStatus, string> = {
  planned: "Planejado",
  done: "Realizado",
  partial: "Parcial",
  cancelled: "Cancelado",
};

export const isRobot = (p: Participant) => p.kind === "robot-mobile" || p.kind === "robot-static";
export const isActor = (p: Participant) => p.kind === "actor";

export const PALETTE = ["#a8432f", "#48697a", "#c08a3a", "#5f7a4c", "#7a4a63", "#2f5a72", "#b5763a", "#8d877c", "#3f5a4a", "#6d1f22"];

/* ------------------------------------------------------------------ */
/*                       biblioteca de participantes                  */
/* ------------------------------------------------------------------ */

const motion = (mode: MotionMode, maxSpeed: number, extra: Partial<MotionProfile> = {}): MotionProfile => ({
  mode,
  maxSpeed,
  maxTurnRate: 180,
  spinInPlace: mode === "differential" || mode === "omni" || mode === "free",
  minTurnRadius: 0,
  maxAccel: 0,
  lineTolerance: 40,
  ...extra,
});

export interface ParticipantTemplate {
  key: string;
  label: string;
  category: "robotica" | "participantes" | "cenario";
  build: () => Omit<Participant, "id" | "name" | "code" | "color">;
}

const base = (p: Partial<Participant> & Pick<Participant, "kind" | "w" | "d" | "h" | "motion">): Omit<Participant, "id" | "name" | "code" | "color"> => ({
  safety: 0,
  visible: true,
  notes: "",
  robotModel: "two-wheel",
  avatar: "actor",
  assetId: null,
  groupId: null,
  sourceObjectId: null,
  ...p,
});

export const PARTICIPANT_LIBRARY: ParticipantTemplate[] = [
  { key: "robot-2w", label: "Robô de duas rodas", category: "robotica", build: () => base({ kind: "robot-mobile", robotModel: "two-wheel", w: 200, d: 240, h: 200, motion: motion("differential", 300) }) },
  { key: "robot-4w", label: "Robô de quatro rodas", category: "robotica", build: () => base({ kind: "robot-mobile", robotModel: "four-wheel", w: 250, d: 300, h: 220, motion: motion("differential", 350, { minTurnRadius: 0 }) }) },
  { key: "robot-omni", label: "Robô omnidirecional", category: "robotica", build: () => base({ kind: "robot-mobile", robotModel: "omni", w: 250, d: 250, h: 200, motion: motion("omni", 350) }) },
  { key: "robot-humanoid", label: "Robô humanoide", category: "robotica", build: () => base({ kind: "robot-mobile", robotModel: "humanoid", w: 220, d: 140, h: 400, motion: motion("free", 120, { maxTurnRate: 90 }) }) },
  { key: "robot-arm", label: "Braço robótico", category: "robotica", build: () => base({ kind: "robot-static", robotModel: "arm", w: 200, d: 200, h: 450, motion: motion("static", 0, { spinInPlace: true }) }) },
  { key: "robot-claw", label: "Robô com garra", category: "robotica", build: () => base({ kind: "robot-mobile", robotModel: "claw", w: 220, d: 300, h: 220, motion: motion("differential", 280) }) },
  { key: "robot-line", label: "Robô seguidor de linha", category: "robotica", build: () => base({ kind: "robot-mobile", robotModel: "line", w: 150, d: 190, h: 120, motion: motion("line", 250, { lineTolerance: 30 }) }) },
  { key: "robot-static", label: "Robô estacionário", category: "robotica", build: () => base({ kind: "robot-static", robotModel: "static", w: 250, d: 250, h: 300, motion: motion("static", 0, { spinInPlace: true }) }) },
  { key: "actor", label: "Ator", category: "participantes", build: () => base({ kind: "actor", avatar: "actor", w: 480, d: 280, h: 1650, motion: motion("free", 1400, { maxTurnRate: 360 }) }) },
  { key: "dancer", label: "Dançarino", category: "participantes", build: () => base({ kind: "actor", avatar: "dancer", w: 480, d: 280, h: 1650, motion: motion("free", 2000, { maxTurnRate: 720 }) }) },
  { key: "narrator", label: "Narrador", category: "participantes", build: () => base({ kind: "actor", avatar: "narrator", w: 480, d: 280, h: 1700, motion: motion("free", 1000, { maxTurnRate: 360 }) }) },
  { key: "operator", label: "Operador", category: "participantes", build: () => base({ kind: "actor", avatar: "operator", w: 480, d: 280, h: 1700, motion: motion("free", 1000, { maxTurnRate: 360 }) }) },
  { key: "custom-char", label: "Personagem personalizado", category: "participantes", build: () => base({ kind: "actor", avatar: "custom", w: 500, d: 300, h: 1500, motion: motion("free", 1200, { maxTurnRate: 360 }) }) },
  { key: "set-mobile", label: "Cenário móvel", category: "cenario", build: () => base({ kind: "set-mobile", w: 400, d: 300, h: 600, motion: motion("free", 400) }) },
  { key: "set-static", label: "Cenário estático", category: "cenario", build: () => base({ kind: "set-static", w: 400, d: 300, h: 600, motion: motion("static", 0, { spinInPlace: false }) }) },
  { key: "object", label: "Objeto manipulável", category: "cenario", build: () => base({ kind: "object", w: 150, d: 150, h: 150, motion: motion("free", 1000) }) },
  { key: "zone", label: "Área de interação", category: "cenario", build: () => base({ kind: "zone", w: 600, d: 600, h: 0, motion: motion("static", 0, { spinInPlace: false }) }) },
];

const CODE_PREFIX: Record<ParticipantKind, string> = {
  actor: "A",
  "robot-mobile": "R",
  "robot-static": "E",
  "set-mobile": "C",
  "set-static": "C",
  object: "O",
  zone: "Z",
};

export function nextCode(doc: Pick<ShowDoc, "participants">, kind: ParticipantKind) {
  const pre = CODE_PREFIX[kind];
  let n = 1;
  const used = new Set(doc.participants.map((p) => p.code));
  while (used.has(`${pre}${n}`)) n++;
  return `${pre}${n}`;
}

/** medidas e movimento que um robô do Criador de Robôs impõe ao participante */
export function robotPatch(r: RobotSpec): Pick<Participant, "kind" | "robot" | "robotModel" | "assetId" | "color" | "w" | "d" | "h" | "motion"> {
  const kind = r.drive.kind;
  const speed = Math.round(topSpeed(r));
  const mode: MotionMode = kind === "static" ? "static" : kind === "omni" ? "omni" : "differential";
  return {
    kind: kind === "static" ? "robot-static" : "robot-mobile",
    robot: r,
    // símbolo usado se o robô for removido depois
    robotModel: kind === "static" ? "static" : kind === "omni" ? "omni" : r.gripper ? "claw" : kind === "two-wheel" ? "two-wheel" : "four-wheel",
    assetId: null,
    color: r.appearance.body,
    ...robotFootprint(r),
    motion: motion(mode, speed, { maxTurnRate: Math.round(topTurnRate(r)), spinInPlace: true }),
  };
}

export function participantFromRobot(doc: Pick<ShowDoc, "participants">, r: RobotSpec): Participant {
  const t = PARTICIPANT_LIBRARY.find((l) => l.key === "robot-2w")!;
  const patch = robotPatch(r);
  return { ...participantFromTemplate(doc, t), ...patch, name: r.name, code: nextCode(doc, patch.kind) };
}

export function participantFromTemplate(doc: Pick<ShowDoc, "participants">, t: ParticipantTemplate): Participant {
  const b = t.build();
  const sameKind = doc.participants.filter((p) => p.kind === b.kind).length;
  return {
    ...b,
    id: uid("p-"),
    name: `${t.label} ${sameKind + 1}`,
    code: nextCode(doc, b.kind),
    color: PALETTE[doc.participants.length % PALETTE.length],
  };
}

/* ------------------------------------------------------------------ */
/*                               criação                              */
/* ------------------------------------------------------------------ */

export function newKeyframe(t: number, x: number, y: number, angle = 0, extra: Partial<Keyframe> = {}): Keyframe {
  return {
    id: uid("k-"),
    t,
    x,
    y,
    z: 0,
    angle,
    scale: 1,
    visible: true,
    state: "",
    interp: "smooth",
    curve: { kind: "line" },
    facing: "keyframe",
    stop: false,
    ...extra,
  };
}

export function newScene(n: number, extra: Partial<Scene> = {}): Scene {
  return {
    id: uid("s-"),
    actId: null,
    title: `Cena ${n}`,
    description: "",
    duration: 20,
    status: "planning",
    technicalNotes: "",
    artisticGoal: "",
    annotations: "",
    references: [],
    transition: { kind: "cut", duration: 0 },
    tracks: {},
    actions: [],
    lightKeys: [],
    cameraCuts: [],
    resources: [],
    ...extra,
  };
}

export const newAct = (n: number): Act => ({ id: uid("act-"), title: `Ato ${n}`, notes: "" });

export function newAction(participantId: string, kind: ActionKind, t: number): RobotAction {
  const params: RobotAction["params"] =
    kind === "arm"
      ? { angle: 90 }
      : kind === "claw"
        ? { open: true }
        : kind === "rotate"
          ? { degrees: 180 }
          : kind === "light"
            ? { color: "#22d3ee" }
            : kind === "animation"
              ? { anim: "wave" }
              : {};
  return {
    id: uid("a-"),
    participantId,
    kind,
    t,
    duration: kind === "wait-event" ? 2 : 1.5,
    label: ACTION_LABEL[kind],
    description: "",
    params,
    programmingNotes: "",
    sensors: "",
    codeRef: "",
    withId: null,
    cueId: null,
  };
}

export const newScriptItem = (sceneId: string, kind: ScriptKind, t: number, participantId: string | null = null): ScriptItem => ({
  id: uid("sc-"),
  sceneId,
  kind,
  participantId,
  text: "",
  t,
  duration: kind === "line" || kind === "narration" ? 3 : 1,
});

export function newCue(doc: Pick<ShowDoc, "cues">, sceneId: string, t: number): Cue {
  let n = doc.cues.length + 1;
  const used = new Set(doc.cues.map((c) => c.code));
  while (used.has(`Q${n}`)) n++;
  return { id: uid("q-"), code: `Q${n}`, sceneId, t, description: "", owner: "", kind: "custom", conditional: false, condition: "", dependsOn: [] };
}

export const newRehearsal = (doc: ShowDoc): Rehearsal => ({
  id: uid("r-"),
  date: new Date().toISOString().slice(0, 10),
  plannedDuration: showDuration(doc),
  observedDuration: 0,
  sceneIds: doc.scenes.map((s) => s.id),
  sceneTimes: {},
  problems: "",
  adjustments: "",
  notes: "",
  status: "planned",
  labTestRefs: [],
});

export const newLightKey = (lightId: string, t: number, intensity: number, color: string): LightKey => ({ id: uid("lk-"), lightId, t, intensity, color, interp: "linear" });
export const newCameraCut = (t: number, camera: string): CameraCut => ({ id: uid("cc-"), t, camera, blend: 0 });
export const newMarker = (t: number, kind: MusicMarker["kind"] = "marker", label = ""): MusicMarker => ({ id: uid("m-"), t, kind, label });

export function defaultShow(stage?: StageSpec): ShowDoc {
  const now = new Date().toISOString();
  const snap = stage ?? defaultStageSpec();
  return {
    format: SHOW_FORMAT,
    version: SHOW_VERSION,
    id: uid("show-"),
    title: "Minha apresentação",
    synopsis: "",
    teamNotes: "",
    technical: { safety: 100, setupTime: 60, teardownTime: 45, fps: 30, bpm: 120, beatOffset: 0, notes: "" },
    stage: { snapshot: snap, sourceId: stage ? stage.id : null, sourceRevision: stage ? stage.revision : null },
    participants: [],
    laneOrder: [],
    groups: [],
    acts: [],
    scenes: [newScene(1)],
    audio: [],
    screen: [],
    markers: [],
    script: [],
    cues: [],
    rehearsals: [],
    resources: Array.from({ length: 4 }, () => ({ id: uid("res-"), name: "", participantId: null })),
    intentional: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** desenho de cada peça do palco, para quem dela virou participante */
export const pieceSources = (objects: StageObject[]): [string, CastPiece][] =>
  objects.filter((o) => !isZone(o.kind) && o.kind !== "model").map(({ id, kind, thickness, scale, material, texture }) => [id, { id, kind, thickness: thickness * scale, material, texture }]);

/** cria participantes a partir das posições iniciais e dos objetos móveis de um palco */
export function participantsFromStage(doc: ShowDoc, spec: StageSpec): { participants: Participant[]; keyframes: Record<string, Keyframe> } {
  const participants: Participant[] = [];
  const keyframes: Record<string, Keyframe> = {};
  const existing = new Set(doc.participants.map((p) => p.sourceObjectId).filter(Boolean));
  const acc = { participants: [...doc.participants] };
  const add = (key: string, name: string, src: string, x: number, y: number, angle: number, patch: Partial<Participant> = {}) => {
    if (existing.has(src)) return;
    const t = PARTICIPANT_LIBRARY.find((l) => l.key === key)!;
    const p = { ...participantFromTemplate(acc, t), name, sourceObjectId: src, ...patch };
    acc.participants.push(p);
    participants.push(p);
    keyframes[p.id] = newKeyframe(0, x, y, angle);
  };
  spec.startPositions.forEach((s: StartPosition) => {
    const key = s.kind === "robot" ? "robot-2w" : s.kind === "actor" ? "actor" : "object";
    const patch = s.kind !== "robot" ? {} : s.robot ? robotPatch(s.robot) : { w: s.size, d: s.size };
    add(key, s.label, s.id, s.x, s.y, s.angle, { color: s.color, ...patch });
  });
  spec.objects
    .filter((o: StageObject) => o.movable && o.visible)
    .forEach((o) => add("set-mobile", o.name, o.id, o.x, o.y, o.rot, { color: o.color, w: o.w * o.scale, d: o.d * o.scale, h: o.h * o.scale }));
  return { participants, keyframes };
}

/* ------------------------------------------------------------------ */
/*                               tempo                                */
/* ------------------------------------------------------------------ */

export const showDuration = (doc: Pick<ShowDoc, "scenes">) => doc.scenes.reduce((a, s) => a + s.duration, 0);

export function sceneStart(doc: Pick<ShowDoc, "scenes">, index: number) {
  let t = 0;
  for (let i = 0; i < index && i < doc.scenes.length; i++) t += doc.scenes[i].duration;
  return t;
}

/** cena e tempo local para um instante global */
export function locate(doc: Pick<ShowDoc, "scenes">, globalT: number): { index: number; local: number } {
  let acc = 0;
  for (let i = 0; i < doc.scenes.length; i++) {
    const d = doc.scenes[i].duration;
    if (globalT < acc + d || i === doc.scenes.length - 1) return { index: i, local: Math.max(0, Math.min(d, globalT - acc)) };
    acc += d;
  }
  return { index: 0, local: 0 };
}

export const fmtTime = (sec: number, decimals = 1) => {
  const neg = sec < 0;
  const s = Math.abs(sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${neg ? "-" : ""}${m}:${r.toFixed(decimals).padStart(decimals ? 3 + decimals : 2, "0")}`;
};

export const fmtClock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** ordem das faixas: laneOrder primeiro, depois participantes novos */
export function orderedParticipants(doc: Pick<ShowDoc, "participants" | "laneOrder">): Participant[] {
  const byId = new Map(doc.participants.map((p) => [p.id, p]));
  const out: Participant[] = [];
  for (const id of doc.laneOrder) {
    const p = byId.get(id);
    if (p) {
      out.push(p);
      byId.delete(id);
    }
  }
  return [...out, ...byId.values()];
}

/** troca o tempo de um keyframe mantendo a lista ordenada */
export const sortKeyframes = (k: Keyframe[]) => [...k].sort((a, b) => a.t - b.t);

/* ------------------------------------------------------------------ */
/*                              validação                             */
/* ------------------------------------------------------------------ */

const num = (v: unknown, d: number, min = -Infinity, max = Infinity) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : d;
const str = (v: unknown, d: string, max = 400) => (typeof v === "string" ? v.slice(0, max) : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const color = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v) ? v : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const id = (v: unknown, prefix: string) => (typeof v === "string" && v.length > 0 && v.length <= 60 ? v : uid(prefix));
const strs = (v: unknown, max = 200) => arr(v).filter((x): x is string => typeof x === "string").map((x) => x.slice(0, max));
const vec = (v: unknown) => {
  const o = obj(v);
  return { x: num(o.x, 0), y: num(o.y, 0) };
};

const P_KINDS: ParticipantKind[] = ["actor", "robot-mobile", "robot-static", "set-mobile", "set-static", "object", "zone"];
const MODES: MotionMode[] = ["free", "differential", "omni", "line", "static", "custom"];
const MODELS: RobotModel[] = ["two-wheel", "four-wheel", "omni", "humanoid", "arm", "line", "static", "claw"];
const AVATARS: AvatarStyle[] = ["actor", "dancer", "narrator", "operator", "custom"];
const INTERPS: Interp[] = ["linear", "smooth", "easeIn", "easeOut", "easeInOut", "constant", "path"];
const STATUSES: SceneStatus[] = ["planning", "developing", "ready", "validated", "review"];
const TRANSITIONS: TransitionKind[] = ["cut", "fade", "blackout", "crossfade"];
const ACTION_KINDS: ActionKind[] = ["arm", "claw", "mechanism", "rotate", "light", "sound", "move-set", "routine", "wait-event", "interact", "animation", "custom"];
const SCRIPT_KINDS: ScriptKind[] = ["line", "narration", "stage-direction", "entrance", "exit", "movement", "expression", "interaction", "sfx", "technical"];
const CUE_KINDS: Cue["kind"][] = ["music", "entrance", "routine", "meeting", "mechanism", "transition", "highlight", "end", "custom"];
const R_STATUS: RehearsalStatus[] = ["planned", "done", "partial", "cancelled"];

function sanitizeCurve(v: unknown): SegmentCurve {
  const c = obj(v);
  if (c.kind === "bezier") return { kind: "bezier", c1: vec(c.c1), c2: vec(c.c2) };
  if (c.kind === "arc") return { kind: "arc", bulge: num(c.bulge, 0, -20000, 20000) };
  if (c.kind === "free") return { kind: "free", points: arr(c.points).map(vec).slice(0, 2000), ...(c.onTrack ? { onTrack: true } : {}) };
  return { kind: "line" };
}

const SCREEN_KINDS: ScreenKind[] = ["image", "video", "text", "countdown"];
export const SCREEN_IMAGE = /^image\/(png|jpeg|webp|gif)$/;
export const SCREEN_VIDEO = /^video\/(mp4|webm|ogg|quicktime)$/;
export const SCREEN_LABEL: Record<ScreenKind, string> = { image: "Imagem", video: "Vídeo", text: "Texto", countdown: "Contagem regressiva" };
export const newScreenClip = (sceneId: string, kind: ScreenKind, q: Partial<ScreenClip> = {}): ScreenClip => ({
  id: uid("tl-"),
  sceneId,
  kind,
  name: SCREEN_LABEL[kind],
  t: 0,
  duration: 5,
  blobKey: "",
  mime: "",
  fileDuration: 0,
  offset: 0,
  loop: false,
  volume: 1,
  fit: "contain",
  text: "",
  color: "#ffffff",
  background: "#000000",
  fade: 0.4,
  ...q,
});

/** valida um ShowDoc v2 (para migrar do v1 use `migrateAny`) */
export function sanitizeShow(raw: unknown): ShowDoc | null {
  const r = obj(raw);
  if (r.format !== SHOW_FORMAT) return null;
  const d = defaultShow();
  const tech = obj(r.technical);
  const stageRaw = obj(r.stage);
  const snapshot = sanitizeStageSpec(stageRaw.snapshot) ?? d.stage.snapshot;

  const participants: Participant[] = arr(r.participants).map((v, i) => {
    const p = obj(v);
    const kind = oneOf(p.kind, P_KINDS, "robot-mobile");
    const robot = sanitizeRobot(p.robot);
    const m = obj(p.motion);
    const mode = oneOf(m.mode, MODES, kind === "robot-static" || kind === "set-static" || kind === "zone" ? "static" : "free");
    return {
      id: id(p.id, "p-"),
      name: str(p.name, `Participante ${i + 1}`, 80),
      code: str(p.code, `P${i + 1}`, 12),
      kind,
      color: color(p.color, PALETTE[i % PALETTE.length]),
      w: num(p.w, 250, 1, 20000),
      d: num(p.d, 250, 1, 20000),
      h: num(p.h, 250, 0, 20000),
      safety: num(p.safety, 0, 0, 5000),
      visible: bool(p.visible, true),
      notes: str(p.notes, "", 4000),
      robotModel: oneOf(p.robotModel, MODELS, "two-wheel"),
      avatar: oneOf(p.avatar, AVATARS, "actor"),
      assetId: typeof p.assetId === "string" ? p.assetId : null,
      ...(robot ? { robot } : {}),
      motion: {
        mode,
        maxSpeed: num(m.maxSpeed, 300, 0, 20000),
        maxTurnRate: num(m.maxTurnRate, 180, 0, 5000),
        spinInPlace: bool(m.spinInPlace, true),
        minTurnRadius: num(m.minTurnRadius, 0, 0, 20000),
        maxAccel: num(m.maxAccel, 0, 0, 100000),
        lineTolerance: num(m.lineTolerance, 40, 1, 1000),
      },
      groupId: typeof p.groupId === "string" ? p.groupId : null,
      sourceObjectId: typeof p.sourceObjectId === "string" ? p.sourceObjectId : null,
    };
  });
  const pids = new Set(participants.map((p) => p.id));

  const scenes: Scene[] = arr(r.scenes).map((v, i) => {
    const s = obj(v);
    const tracks: Scene["tracks"] = {};
    for (const [pid, tv] of Object.entries(obj(s.tracks))) {
      if (!pids.has(pid)) continue;
      const keyframes = arr(obj(tv).keyframes).map((kv): Keyframe => {
        const k = obj(kv);
        return {
          id: id(k.id, "k-"),
          t: num(k.t, 0, 0, 36000),
          x: num(k.x, 0),
          y: num(k.y, 0),
          z: num(k.z, 0),
          angle: num(k.angle, 0),
          scale: num(k.scale, 1, 0.01, 100),
          visible: bool(k.visible, true),
          state: str(k.state, "", 120),
          interp: oneOf(k.interp, INTERPS, "smooth"),
          curve: sanitizeCurve(k.curve),
          facing: k.facing === "path" ? "path" : "keyframe",
          stop: bool(k.stop, false),
        };
      });
      tracks[pid] = { keyframes: sortKeyframes(keyframes) };
    }
    const tr = obj(s.transition);
    return {
      id: id(s.id, "s-"),
      actId: typeof s.actId === "string" ? s.actId : null,
      title: str(s.title, `Cena ${i + 1}`, 120),
      description: str(s.description, "", 4000),
      duration: num(s.duration, 20, 0.1, 3600),
      status: oneOf(s.status, STATUSES, "planning"),
      technicalNotes: str(s.technicalNotes, "", 4000),
      artisticGoal: str(s.artisticGoal, "", 2000),
      annotations: str(s.annotations, "", 4000),
      references: strs(s.references, 500),
      transition: { kind: oneOf(tr.kind, TRANSITIONS, "cut"), duration: num(tr.duration, 0, 0, 30) },
      tracks,
      actions: arr(s.actions)
        .map((av): RobotAction | null => {
          const a = obj(av);
          const pid = typeof a.participantId === "string" && pids.has(a.participantId) ? a.participantId : null;
          if (!pid) return null;
          const params: RobotAction["params"] = {};
          for (const [k, pv] of Object.entries(obj(a.params)))
            if (["string", "number", "boolean"].includes(typeof pv)) params[k.slice(0, 40)] = typeof pv === "string" ? pv.slice(0, 200) : (pv as number | boolean);
          return {
            id: id(a.id, "a-"),
            participantId: pid,
            kind: oneOf(a.kind, ACTION_KINDS, "custom"),
            t: num(a.t, 0, 0),
            duration: num(a.duration, 1, 0.05, 3600),
            label: str(a.label, "Ação", 120),
            description: str(a.description, "", 2000),
            params,
            programmingNotes: str(a.programmingNotes, "", 4000),
            sensors: str(a.sensors, "", 400),
            codeRef: str(a.codeRef, "", 400),
            withId: typeof a.withId === "string" && pids.has(a.withId) ? a.withId : null,
            cueId: typeof a.cueId === "string" ? a.cueId : null,
          };
        })
        .filter((a): a is RobotAction => !!a),
      lightKeys: arr(s.lightKeys).map((lv) => {
        const l = obj(lv);
        return { id: id(l.id, "lk-"), lightId: str(l.lightId, "", 60), t: num(l.t, 0, 0), intensity: num(l.intensity, 1, 0, 10), color: color(l.color, "#ffffff"), interp: oneOf(l.interp, INTERPS, "linear") };
      }),
      cameraCuts: arr(s.cameraCuts).map((cv) => {
        const c = obj(cv);
        return { id: id(c.id, "cc-"), t: num(c.t, 0, 0), camera: str(c.camera, "audience", 80), blend: num(c.blend, 0, 0, 60) };
      }),
      resources: strs(s.resources, 60),
    };
  });
  const sids = new Set(scenes.map((s) => s.id));

  const audio: AudioClip[] = arr(r.audio).map((v, i) => {
    const a = obj(v);
    const fileDuration = num(a.fileDuration, 0, 0, 36000);
    return {
      id: id(a.id, "au-"),
      name: str(a.name, `Áudio ${i + 1}`, 120),
      lane: oneOf(a.lane, ["music", "sfx", "narration"] as const, "music"),
      blobKey: str(a.blobKey, "", 120),
      fileDuration,
      start: num(a.start, 0, 0, 36000),
      offset: num(a.offset, 0, 0, 36000),
      duration: num(a.duration, fileDuration, 0, 36000),
      volume: num(a.volume, 1, 0, 2),
      fadeIn: num(a.fadeIn, 0, 0, 60),
      fadeOut: num(a.fadeOut, 0, 0, 60),
      muted: bool(a.muted, false),
      peaks: arr(a.peaks).filter((x): x is number => typeof x === "number").slice(0, 8000),
      mime: str(a.mime, "audio/mpeg", 60),
      ...(typeof a.data === "string" ? { data: a.data } : {}),
    };
  });

  const screen: ScreenClip[] = arr(r.screen)
    .map((v): ScreenClip | null => {
      const c = obj(v);
      if (typeof c.sceneId !== "string" || !sids.has(c.sceneId)) return null;
      const kind = oneOf(c.kind, SCREEN_KINDS, "text");
      const mime = str(c.mime, "", 60);
      // arquivo de outra pessoa: só imagem e vídeo de verdade viram mídia (nada de SVG com script)
      if ((kind === "image" && !SCREEN_IMAGE.test(mime)) || (kind === "video" && !SCREEN_VIDEO.test(mime))) return null;
      const fileDuration = num(c.fileDuration, 0, 0, 36000);
      return {
        ...newScreenClip(c.sceneId, kind),
        id: id(c.id, "tl-"),
        name: str(c.name, SCREEN_LABEL[kind], 120),
        t: num(c.t, 0, 0, 36000),
        duration: num(c.duration, 5, 0.1, 36000),
        blobKey: str(c.blobKey, "", 120),
        mime,
        fileDuration,
        offset: num(c.offset, 0, 0, 36000),
        loop: bool(c.loop, false),
        volume: num(c.volume, 1, 0, 1),
        fit: c.fit === "cover" ? "cover" : "contain",
        text: str(c.text, "", 1000),
        color: color(c.color, "#ffffff"),
        background: color(c.background, "#000000"),
        fade: num(c.fade, 0, 0, 30),
        ...(typeof c.data === "string" ? { data: c.data } : {}),
      };
    })
    .filter((x): x is ScreenClip => !!x);

  const script: ScriptItem[] = arr(r.script)
    .map((v): ScriptItem | null => {
      const s = obj(v);
      if (typeof s.sceneId !== "string" || !sids.has(s.sceneId)) return null;
      return {
        id: id(s.id, "sc-"),
        sceneId: s.sceneId,
        kind: oneOf(s.kind, SCRIPT_KINDS, "line"),
        participantId: typeof s.participantId === "string" && pids.has(s.participantId) ? s.participantId : null,
        text: str(s.text, "", 4000),
        t: num(s.t, 0, 0),
        duration: num(s.duration, 2, 0, 3600),
      };
    })
    .filter((x): x is ScriptItem => !!x);

  const cues: Cue[] = arr(r.cues)
    .map((v): Cue | null => {
      const c = obj(v);
      if (typeof c.sceneId !== "string" || !sids.has(c.sceneId)) return null;
      return {
        id: id(c.id, "q-"),
        code: str(c.code, "Q", 20),
        sceneId: c.sceneId,
        t: num(c.t, 0, 0),
        description: str(c.description, "", 1000),
        owner: str(c.owner, "", 120),
        kind: oneOf(c.kind, CUE_KINDS, "custom"),
        conditional: bool(c.conditional, false),
        condition: str(c.condition, "", 400),
        dependsOn: strs(c.dependsOn, 60),
      };
    })
    .filter((x): x is Cue => !!x);

  const rehearsals: Rehearsal[] = arr(r.rehearsals).map((v) => {
    const x = obj(v);
    const sceneTimes: Record<string, number> = {};
    for (const [k, tv] of Object.entries(obj(x.sceneTimes))) if (sids.has(k) && typeof tv === "number") sceneTimes[k] = Math.max(0, tv);
    return {
      id: id(x.id, "r-"),
      date: str(x.date, new Date().toISOString().slice(0, 10), 30),
      plannedDuration: num(x.plannedDuration, 0, 0),
      observedDuration: num(x.observedDuration, 0, 0),
      sceneIds: strs(x.sceneIds, 60).filter((s) => sids.has(s)),
      sceneTimes,
      problems: str(x.problems, "", 4000),
      adjustments: str(x.adjustments, "", 4000),
      notes: str(x.notes, "", 4000),
      status: oneOf(x.status, R_STATUS, "planned"),
      labTestRefs: strs(x.labTestRefs, 300),
    };
  });

  const groups: ParticipantGroup[] = arr(r.groups).map((v, i) => {
    const g = obj(v);
    return { id: id(g.id, "g-"), name: str(g.name, `Grupo ${i + 1}`, 60), collapsed: bool(g.collapsed, false) };
  });

  const resources: Resource[] = arr(r.resources).slice(0, 8).map((v) => {
    const x = obj(v);
    return { id: id(x.id, "res-"), name: str(x.name, "", 120), participantId: typeof x.participantId === "string" && pids.has(x.participantId) ? x.participantId : null };
  });

  const intentional: IntentionalContact[] = arr(r.intentional).map((v) => {
    const x = obj(v);
    return { id: id(x.id, "ic-"), sceneId: str(x.sceneId, "", 60), a: str(x.a, "", 60), b: str(x.b, "", 60), t0: num(x.t0, 0), t1: num(x.t1, 0), note: str(x.note, "", 400) };
  });

  return {
    format: SHOW_FORMAT,
    version: SHOW_VERSION,
    id: id(r.id, "show-"),
    title: str(r.title, d.title, 120),
    synopsis: str(r.synopsis, "", 8000),
    teamNotes: str(r.teamNotes, "", 8000),
    technical: {
      safety: num(tech.safety, 100, 0, 5000),
      setupTime: num(tech.setupTime, 60, 0, 3600),
      teardownTime: num(tech.teardownTime, 45, 0, 3600),
      fps: num(tech.fps, 30, 1, 120),
      bpm: num(tech.bpm, 120, 20, 400),
      beatOffset: num(tech.beatOffset, 0, -60, 600),
      notes: str(tech.notes, "", 4000),
    },
    stage: {
      snapshot,
      sourceId: typeof stageRaw.sourceId === "string" ? stageRaw.sourceId : null,
      sourceRevision: typeof stageRaw.sourceRevision === "number" ? stageRaw.sourceRevision : null,
    },
    participants,
    laneOrder: strs(r.laneOrder, 60).filter((x) => pids.has(x)),
    groups,
    acts: arr(r.acts).map((v, i) => {
      const a = obj(v);
      return { id: id(a.id, "act-"), title: str(a.title, `Ato ${i + 1}`, 120), notes: str(a.notes, "", 2000) };
    }),
    scenes: scenes.length ? scenes : d.scenes,
    audio,
    screen,
    markers: arr(r.markers).map((v) => {
      const m = obj(v);
      return { id: id(m.id, "m-"), t: num(m.t, 0, 0), label: str(m.label, "", 80), kind: oneOf(m.kind, ["beat", "marker", "section"] as const, "marker") };
    }),
    script,
    cues,
    rehearsals,
    resources: resources.length ? resources : d.resources,
    intentional,
    createdAt: str(r.createdAt, d.createdAt, 40),
    updatedAt: str(r.updatedAt, d.updatedAt, 40),
  };
}

/** Põe um participante na cena; sem ponto definido, escolhe um lugar livre. */
export function placeInCast(doc: ShowDoc, sceneIndex: number, p: Participant, at?: Vec2): { doc: ShowDoc; id: string } {
  const { width, depth } = doc.stage.snapshot.stage;
  const n = doc.participants.length;
  const x = at ? Math.max(0, Math.min(width, at.x)) : Math.round(width * (0.2 + 0.15 * (n % 5)));
  const y = at ? Math.max(0, Math.min(depth, at.y)) : Math.round(depth * (p.kind === "actor" ? 0.8 : 0.4));
  return {
    id: p.id,
    doc: {
      ...doc,
      participants: [...doc.participants, p],
      scenes: doc.scenes.map((s, i) => (i === sceneIndex ? { ...s, tracks: { ...s.tracks, [p.id]: { keyframes: [newKeyframe(0, x, y, 0)] } } } : s)),
    },
  };
}

/** O mesmo, a partir da biblioteca. `null` se o item não existe. */
export function addToCast(doc: ShowDoc, sceneIndex: number, key: string, at?: Vec2) {
  const t = PARTICIPANT_LIBRARY.find((x) => x.key === key);
  return t ? placeInCast(doc, sceneIndex, participantFromTemplate(doc, t), at) : null;
}
