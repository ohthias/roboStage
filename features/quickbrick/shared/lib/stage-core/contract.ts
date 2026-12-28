/**
 * Contrato de dados espaciais compartilhado entre o StageMap (Design de Palcos)
 * e o StageMotion (Criador de Cenas e Apresentações).
 *
 * Convenções (valem para as duas ferramentas e para os motores 2D/3D):
 * - Unidade do domínio: milímetros. Conversões só acontecem na renderização.
 * - Origem no canto do fundo à esquerda do palco, visto de cima.
 *   x cresce para a direita (vista da plateia), y cresce em direção à plateia
 *   (a borda y = depth é a frente do palco) e z cresce para cima.
 * - Ângulos em graus, sentido horário na planta. 0° = virado para a plateia (+y).
 *   O vetor "frente" de um ângulo a é (−sin a, cos a).
 * - Objetos têm (x, y) no centro da base e z na base (0 = apoiado no piso).
 * - Identificadores são estáveis: nunca são regerados ao importar ou atualizar.
 *
 * O formato é independente da interface: nada aqui depende de React, three.js ou DOM.
 */
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";

export const STAGE_FORMAT = "robostage.stage" as const;
export const STAGE_SPEC_VERSION = 1 as const;

export interface Vec2 {
  x: number;
  y: number;
}
export interface Vec3 extends Vec2 {
  z: number;
}

export type StageObjectKind =
  // construção cenográfica
  | "floor"
  | "platform"
  | "wall"
  | "divider"
  | "curtain"
  | "ramp"
  | "stairs"
  | "panel"
  | "pedestal"
  | "tunnel"
  | "obstacle"
  // cenografia
  | "tree"
  | "rock"
  | "building"
  | "furniture"
  | "decor"
  // estruturas genéricas
  | "box"
  | "cylinder"
  | "sphere"
  | "prism"
  | "tube"
  | "plate"
  // equipamentos do evento
  | "screen"
  | "speaker"
  | "truss"
  // áreas (sem volume físico)
  | "zone-entry"
  | "zone-exit"
  | "zone-restricted"
  | "zone-circulation"
  // modelo importado (GLB/glTF/STL/OBJ)
  | "model";

export type MaterialKind = "matte" | "wood" | "metal" | "plastic" | "fabric" | "glass" | "emissive";
export type TextureKind = "none" | "wood" | "checker" | "stripes" | "grid" | "noise";
export type CollisionShape = "box" | "cylinder" | "none";

/** elemento da arena do Resgate com desenho próprio em `stage3d/arena-props.ts` */
export type ArenaProp = "bricks" | "concrete" | "passage" | "bump" | "area-green" | "area-red" | "room-wall" | "pillar" | "marker" | "victim-alive" | "victim-dead";

export interface StageObject {
  id: string;
  name: string;
  kind: StageObjectKind;
  /** só na arena, que é gerada na hora: não vai para arquivos de palco */
  prop?: ArenaProp;
  layerId: string;
  groupId: string | null;
  /** centro da base, em mm */
  x: number;
  y: number;
  /** altura da base sobre o piso, em mm */
  z: number;
  /** largura (eixo x local), profundidade (eixo y local) e altura, em mm */
  w: number;
  d: number;
  h: number;
  /** espessura de paredes, painéis, tubos e degraus, em mm */
  thickness: number;
  /** giro na planta, graus horários */
  rot: number;
  /** escala uniforme aplicada sobre w/d/h (1 = tamanho real) */
  scale: number;
  color: string;
  material: MaterialKind;
  texture: TextureKind;
  visible: boolean;
  locked: boolean;
  collision: CollisionShape;
  /** robôs e atores podem passar por cima (piso, rampa, tapete) */
  walkable: boolean;
  /** pode ser movido durante a apresentação (vira participante no StageMotion) */
  movable: boolean;
  /** referência a um modelo importado em `assets` */
  assetId: string | null;
  notes: string;
  /** volume simples, sem se ajustar: marcadores e paredes da arena do Resgate. Não é gravado. */
  plain?: boolean;
}

export type StageMarkingKind = "tape" | "rect" | "circle" | "cross" | "text";

export interface StageMarking {
  id: string;
  kind: StageMarkingKind;
  /** tape: polilinha; rect/circle: [canto|centro, canto oposto|ponto do raio]; cross/text: [posição] */
  points: Vec2[];
  color: string;
  /** largura real da fita/traço (mm); para textos é o corpo da letra */
  width: number;
  label: string;
  layerId: string;
}

export interface StageDrawing {
  id: string;
  points: Vec2[];
  color: string;
  width: number;
  layerId: string;
}

export type LightKind = "ambient" | "directional" | "spot" | "point";

export interface StageLight {
  id: string;
  name: string;
  kind: LightKind;
  position: Vec3;
  target: Vec3;
  color: string;
  /** 0..10 (unidade artística, convertida pelo renderizador) */
  intensity: number;
  /** abertura do refletor, graus */
  angle: number;
  /** suavidade da borda do refletor 0..1 */
  penumbra: number;
  castShadow: boolean;
  visible: boolean;
}

export type StartKind = "robot" | "actor" | "object";

/** posição inicial sugerida para atores e robôs (vira o primeiro keyframe no StageMotion) */
export interface StartPosition {
  id: string;
  label: string;
  kind: StartKind;
  x: number;
  y: number;
  angle: number;
  /** diâmetro/lado aproximado, mm */
  size: number;
  color: string;
  /** cópia do robô do Criador de Robôs (só quando `kind` é "robot") */
  robot?: RobotSpec | null;
}

export interface CameraPreset {
  id: string;
  name: string;
  position: Vec3;
  target: Vec3;
  fov: number;
  ortho: boolean;
}

export interface StageLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
}

export type AssetFormat = "glb" | "gltf" | "stl" | "obj";

/** modelo importado; o arquivo fica no IndexedDB (chave `blobKey`) e pode ser embutido no export */
export interface StageAsset {
  id: string;
  name: string;
  format: AssetFormat;
  bytes: number;
  triangles: number;
  /** medidas do modelo depois da escala de importação, mm */
  size: Vec3;
  /** fator aplicado às unidades do arquivo para chegar a mm */
  unitScale: number;
  blobKey: string;
  /** conteúdo em base64, presente apenas em arquivos exportados com modelos embutidos */
  data?: string;
}

/** imagem que fica no telão quando a cena não manda outra coisa */
export interface ScreenImage {
  name: string;
  blobKey: string;
  mime: string;
  data?: string;
}

export interface StageSpec {
  format: typeof STAGE_FORMAT;
  version: typeof STAGE_SPEC_VERSION;
  id: string;
  name: string;
  /** cresce a cada alteração salva; usado para detectar palcos desatualizados */
  revision: number;
  updatedAt: string;
  units: "mm";
  stage: { width: number; depth: number; /** altura útil (fundo/projeção) */ height: number };
  floor: { color: string; borderTape: number; borderColor: string };
  layers: StageLayer[];
  objects: StageObject[];
  markings: StageMarking[];
  drawings: StageDrawing[];
  /** pista de seguidor de linha no formato do Criador de Arenas (ladrilhos de 30 cm, origem no canto do palco) */
  track: Project;
  trackVisible: boolean;
  /** espessura real da linha preta (mm) */
  trackLineWidth: number;
  lights: StageLight[];
  startPositions: StartPosition[];
  cameras: CameraPreset[];
  assets: StageAsset[];
  screenImage?: ScreenImage | null;
  notes: string;
}

export const MM_PER_CM = 10;
export const TRACK_CELL_MM = 300;
