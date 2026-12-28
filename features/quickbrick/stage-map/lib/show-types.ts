/**
 * Modelo de dados do StageMotion (Criador de Cenas e Apresentações), versão 2.
 *
 * Hierarquia: Apresentação → Atos (opcionais) → Cenas → Ações / Keyframes.
 * Unidades: mm e segundos. Tempos de keyframes, ações, falas e cues são relativos
 * ao início da cena; o áudio usa o tempo global da apresentação.
 * O palco é guardado como snapshot (StageSpec) com referência ao projeto de origem.
 */
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import type { StageSpec, Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";

export const SHOW_FORMAT = "robostage.show" as const;
export const SHOW_VERSION = 2 as const;

export type ParticipantKind = "actor" | "robot-mobile" | "robot-static" | "set-mobile" | "set-static" | "object" | "zone";

export type MotionMode = "free" | "differential" | "omni" | "line" | "static" | "custom";

export type RobotModel = "two-wheel" | "four-wheel" | "omni" | "humanoid" | "arm" | "line" | "static" | "claw";
export type AvatarStyle = "actor" | "dancer" | "narrator" | "operator" | "custom";

export interface MotionProfile {
  mode: MotionMode;
  /** velocidade linear máxima, mm/s */
  maxSpeed: number;
  /** velocidade angular máxima, graus/s */
  maxTurnRate: number;
  /** consegue girar no próprio eixo (tração diferencial) */
  spinInPlace: boolean;
  /** raio mínimo de curva, mm (0 = sem limite) */
  minTurnRadius: number;
  /** aceleração máxima estimada, mm/s² (0 = ignora) */
  maxAccel: number;
  /** tolerância para considerar o robô sobre a linha, mm */
  lineTolerance: number;
}

export interface Participant {
  id: string;
  name: string;
  /** identificador curto (R1, A2...) */
  code: string;
  kind: ParticipantKind;
  color: string;
  /** largura (x local), profundidade (y local, sentido da frente) e altura, mm */
  w: number;
  d: number;
  h: number;
  /** margem de segurança própria, mm (soma-se à folga geral) */
  safety: number;
  visible: boolean;
  notes: string;
  /** representação visual */
  robotModel: RobotModel;
  avatar: AvatarStyle;
  /** modelo 3D importado (assets do palco) — visual apenas; colisão usa a forma simplificada */
  assetId: string | null;
  /** cópia do robô do Criador de Robôs; ausente = robô genérico de `robotModel` */
  robot?: RobotSpec | null;
  motion: MotionProfile;
  /** grupo na timeline */
  groupId: string | null;
  /** id de objeto do palco de origem (elementos cenográficos móveis importados) */
  sourceObjectId: string | null;
}

export interface ParticipantGroup {
  id: string;
  name: string;
  collapsed: boolean;
}

export type Interp = "linear" | "smooth" | "easeIn" | "easeOut" | "easeInOut" | "constant" | "path";

/** forma do trecho que liga um keyframe ao seguinte */
export type SegmentCurve =
  | { kind: "line" }
  /** pontos de controle absolutos (mm) */
  | { kind: "bezier"; c1: Vec2; c2: Vec2 }
  /** arco: deslocamento lateral do ponto médio (mm, + = à direita do sentido do movimento) */
  | { kind: "arc"; bulge: number }
  /** traço livre / trajeto sobre a pista: pontos intermediários absolutos */
  | { kind: "free"; points: Vec2[]; onTrack?: boolean };

export type FacingMode = "keyframe" | "path";

export interface Keyframe {
  id: string;
  /** segundos desde o início da cena */
  t: number;
  x: number;
  y: number;
  z: number;
  /** orientação na planta (0° = plateia, horário) */
  angle: number;
  /** escala visual */
  scale: number;
  visible: boolean;
  /** estado livre (ex.: "garra aberta") */
  state: string;
  /** interpolação até o próximo keyframe */
  interp: Interp;
  /** trajeto até o próximo keyframe */
  curve: SegmentCurve;
  /** orientação durante o trajeto: a do keyframe (interpolada) ou acompanhando o caminho */
  facing: FacingMode;
  /** ponto de parada marcado (para roteiro/ensaio) */
  stop: boolean;
}

export interface ParticipantTrack {
  keyframes: Keyframe[];
}

export type ActionKind =
  | "arm"
  | "claw"
  | "mechanism"
  | "rotate"
  | "light"
  | "sound"
  | "move-set"
  | "routine"
  | "wait-event"
  | "interact"
  | "animation"
  | "custom";

export type ActionLane = "mechanical" | "lighting" | "sfx" | "animation" | "interaction";

export interface RobotAction {
  id: string;
  participantId: string;
  kind: ActionKind;
  t: number;
  duration: number;
  label: string;
  description: string;
  /** parâmetros (ex.: { angle: 90 }, { open: true }, { color: "#f00" }, { anim: "walk" }) */
  params: Record<string, string | number | boolean>;
  programmingNotes: string;
  sensors: string;
  codeRef: string;
  /** participante com quem interage (interações planejadas não viram alerta de colisão) */
  withId: string | null;
  /** cue que dispara a ação (planejamento) */
  cueId: string | null;
}

export type SceneStatus = "planning" | "developing" | "ready" | "validated" | "review";
export type TransitionKind = "cut" | "fade" | "blackout" | "crossfade";

export interface LightKey {
  id: string;
  lightId: string;
  t: number;
  intensity: number;
  color: string;
  interp: Interp;
}

export interface CameraCut {
  id: string;
  t: number;
  /** id de câmera do palco, "audience" | "top" | "side" | "follow:<participantId>" */
  camera: string;
  /** desliza da câmera anterior até esta durante `blend` segundos */
  blend: number;
}

export interface Scene {
  id: string;
  actId: string | null;
  title: string;
  description: string;
  duration: number;
  status: SceneStatus;
  technicalNotes: string;
  artisticGoal: string;
  annotations: string;
  references: string[];
  transition: { kind: TransitionKind; duration: number };
  tracks: Record<string, ParticipantTrack>;
  actions: RobotAction[];
  lightKeys: LightKey[];
  cameraCuts: CameraCut[];
  /** recursos OBR demonstrados na cena */
  resources: string[];
}

export interface Act {
  id: string;
  title: string;
  notes: string;
}

export interface AudioClip {
  id: string;
  name: string;
  lane: "music" | "sfx" | "narration";
  /** chave do arquivo no IndexedDB (blobs) */
  blobKey: string;
  /** duração total do arquivo, s */
  fileDuration: number;
  /** posição na apresentação, s */
  start: number;
  /** recorte não destrutivo: início no arquivo e duração tocada */
  offset: number;
  duration: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  muted: boolean;
  /** picos para desenhar a onda (0..1), calculados na importação */
  peaks: number[];
  /** áudio embutido no arquivo exportado (base64), opcional */
  data?: string;
  mime: string;
}

export type ScreenKind = "image" | "video" | "text" | "countdown";

/** o que aparece no telão; o tempo conta do início da cena, e pode seguir pelas próximas */
export interface ScreenClip {
  id: string;
  sceneId: string;
  kind: ScreenKind;
  name: string;
  t: number;
  duration: number;
  /** imagem ou vídeo: chave no IndexedDB (blobs) */
  blobKey: string;
  mime: string;
  /** vídeo: duração do arquivo e ponto de início, s */
  fileDuration: number;
  offset: number;
  loop: boolean;
  volume: number;
  /** cobrir corta as sobras; caber mostra tudo, com fundo dos lados */
  fit: "cover" | "contain";
  text: string;
  color: string;
  background: string;
  /** entra e sai em fade, s */
  fade: number;
  data?: string;
}

export interface MusicMarker {
  id: string;
  /** tempo global, s */
  t: number;
  label: string;
  kind: "beat" | "marker" | "section";
}

export type ScriptKind = "line" | "narration" | "stage-direction" | "entrance" | "exit" | "movement" | "expression" | "interaction" | "sfx" | "technical";

export interface ScriptItem {
  id: string;
  sceneId: string;
  kind: ScriptKind;
  /** quem fala/age (participante) */
  participantId: string | null;
  text: string;
  t: number;
  duration: number;
}

export interface Cue {
  id: string;
  code: string;
  sceneId: string;
  t: number;
  description: string;
  owner: string;
  kind: "music" | "entrance" | "routine" | "meeting" | "mechanism" | "transition" | "highlight" | "end" | "custom";
  /** evento condicional (planejamento, não sinal de hardware) */
  conditional: boolean;
  condition: string;
  /** cues que precisam ter acontecido antes */
  dependsOn: string[];
}

export type RehearsalStatus = "planned" | "done" | "partial" | "cancelled";

export interface Rehearsal {
  id: string;
  date: string;
  plannedDuration: number;
  observedDuration: number;
  sceneIds: string[];
  /** tempos observados por cena, s */
  sceneTimes: Record<string, number>;
  problems: string;
  adjustments: string;
  notes: string;
  status: RehearsalStatus;
  /** referências a testes do LabTest (ids ou links) */
  labTestRefs: string[];
}

export interface Resource {
  id: string;
  name: string;
  participantId: string | null;
}

/** colisão marcada como intencional (não é erro de planejamento) */
export interface IntentionalContact {
  id: string;
  sceneId: string;
  a: string;
  b: string;
  t0: number;
  t1: number;
  note: string;
}

export interface ShowDoc {
  format: typeof SHOW_FORMAT;
  version: typeof SHOW_VERSION;
  id: string;
  title: string;
  synopsis: string;
  teamNotes: string;
  technical: {
    /** folga mínima geral entre participantes, mm */
    safety: number;
    setupTime: number;
    teardownTime: number;
    fps: number;
    bpm: number;
    beatOffset: number;
    notes: string;
  };
  stage: {
    snapshot: StageSpec;
    /** projeto de origem no Design de Palcos e revisão usada */
    sourceId: string | null;
    sourceRevision: number | null;
  };
  participants: Participant[];
  /** ordem das faixas na timeline */
  laneOrder: string[];
  groups: ParticipantGroup[];
  acts: Act[];
  scenes: Scene[];
  audio: AudioClip[];
  screen: ScreenClip[];
  markers: MusicMarker[];
  script: ScriptItem[];
  cues: Cue[];
  rehearsals: Rehearsal[];
  resources: Resource[];
  intentional: IntentionalContact[];
  createdAt: string;
  updatedAt: string;
}
