/**
 * Quadro do ThinkLab. O que vai no banco (`thinklab.config`) é um `Board`;
 * quadros antigos (`elements`, sem `version`) passam por `lib/legacy.ts`.
 *
 * Tudo aqui é JSON salvo: não renomear campos nem valores. Campo novo é opcional
 * e ganha o valor padrão em `lib/board.ts` (`cleanItem`).
 */

/** Cor pelo papel, não pelo hex: o quadro acompanha o tema claro e o escuro. */
export type NamedTone = "ink" | "red" | "blue" | "yellow" | "green" | "sky" | "gray";
/** Uma das cores da Stage UI ou uma cor da equipe (`#rrggbb`). */
export type Tone = NamedTone | `#${string}`;

export type Fill = "soft" | "solid" | "paper" | "none";
export type Align = "left" | "center" | "right";
export type Side = "top" | "right" | "bottom" | "left";
export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** Competições com coleção própria de adesivos e modelos. */
export type LeagueKey = "fll" | "obr-resgate" | "obr-artistica" | "ftc" | "wro" | "frc";
export type PackId = "geral" | LeagueKey;

export type ShapeKind =
  | "card"
  | "rect"
  | "pill"
  | "diamond"
  | "ellipse"
  | "input"
  | "data"
  | "doc"
  | "note"
  | "cloud"
  | "hexagon"
  | "triangle"
  | "ticket"
  | "folder"
  | "bubble"
  | "chevron"
  | "arrow"
  | "burst"
  | "octagon"
  | "delay"
  | "gear"
  | "brick"
  | "flag"
  | "frame";

type Base = Box & {
  id: string;
  group?: string;
  /** 0,1–1. Ausente = opaco. */
  opacity?: number;
  /** Inclinação em graus, em torno do centro (texto, peça, ícone e imagem). */
  rot?: number;
};

export type ShapeItem = Base & {
  type: "shape";
  shape: ShapeKind;
  text: string;
  tone: Tone;
  fill: Fill;
  size: number;
  align: Align;
  bold?: boolean;
  dash?: boolean;
  /** Sombra dura da Stage UI, para o que precisa chamar atenção. */
  stamp?: boolean;
};

export type TextItem = Base & {
  type: "text";
  text: string;
  tone: Tone;
  size: number;
  align: Align;
  bold?: boolean;
  /** Largura escolhida pela pessoa: o texto quebra em vez de crescer. */
  wrap?: boolean;
  /** Tarja inclinada atrás do texto, como os destaques dos títulos do site. */
  mark?: boolean;
};

export type LineEnd = Point & { item?: string; side?: Side };
export type LineRoute = "elbow" | "straight" | "curve";

/** `x/y/w/h` não valem para a linha: o lugar dela sai das pontas. */
export type LineItem = Base & {
  type: "line";
  a: LineEnd;
  b: LineEnd;
  route: LineRoute;
  headA?: boolean;
  headB?: boolean;
  dash?: boolean;
  tone: Tone;
  weight: number;
  label?: string;
  /** Posição do trecho do meio (x ou y, conforme a rota). */
  bend?: number;
};

export type DrawItem = Base & {
  type: "draw";
  /** Pontos em fração (0–1) de w e h. */
  points: [number, number][];
  closed?: boolean;
  head?: boolean;
  dash?: boolean;
  fill: Fill;
  tone: Tone;
  weight: number;
  /** Ausente = caneta. */
  pen?: "marker" | "brush";
};

export type ChartKind = "bar" | "hbar" | "stacked" | "line" | "area" | "donut" | "radar";

export type ChartSeries = { name: string; values: (number | null)[]; tone?: Tone };

/** De onde vieram os números, para atualizar depois. */
export type ChartSource = { kind: "test"; id: string; title: string; fields: string[]; last?: number; at: string };

export type ChartSpec = {
  kind: ChartKind;
  title: string;
  unit?: string;
  labels: string[];
  series: ChartSeries[];
  /** Escreve o valor em cada marca. */
  values?: boolean;
  goal?: number | null;
  goalLabel?: string;
  source?: ChartSource;
};

export type ChartItem = Base & { type: "chart"; chart: ChartSpec };

export type ArtItem = Base & {
  type: "art";
  art: string;
  tone: Tone;
  tone2: Tone;
  flip?: boolean;
  /** Borda clara e sombra dura, como os stickers da Stage UI. */
  cut?: boolean;
  /** Opções da peça (rodas do robô, dentes da engrenagem…). */
  options?: Record<string, number | string | boolean>;
};

export type IconItem = Base & { type: "icon"; icon: string; tone: Tone };
export type EmojiItem = Base & { type: "emoji"; emoji: string };
export type ImageItem = Base & { type: "image"; src: string; alt: string; round?: boolean };

/** Recurso do Engrena no quadro: guarda a última foto, que o editor renova ao abrir. */
export type ResourceItem = Base & {
  type: "resource";
  ref: { kind: string; id: string };
  title: string;
  label: string;
  status?: string;
  done?: number;
  total?: number;
};

export type Item =
  | ShapeItem
  | TextItem
  | LineItem
  | DrawItem
  | ChartItem
  | ArtItem
  | IconItem
  | EmojiItem
  | ImageItem
  | ResourceItem;

export type ItemType = Item["type"];

/** Texto que gerou um diagrama, para reabrir e editar. Chave: `group` dos itens. */
export type OutlineMode = "flow" | "map" | "timeline" | "tree" | "cycle" | "columns" | "stairs" | "fish";
export type OutlineSource = { mode: OutlineMode; text: string };

/** `stage`: a linguagem do RoboStage (contorno firme, sombra dura, etiquetas). */
export type Look = "stage" | "clean" | "hand";

export type Board = {
  version: 2;
  look: Look;
  /** Ordem da lista = ordem de empilhamento. */
  items: Item[];
  outlines?: Record<string, OutlineSource>;
};

/** O que a lista, a Bancada e os documentos precisam para desenhar o quadro. */
export type BoardPreviewData = Pick<Board, "look" | "items">;
