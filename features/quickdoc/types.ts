/**
 * QuickDoc — tipos dos schemas de modelo.
 *
 * Um modelo é só dados: seções com campos tipados. O formulário, a
 * pré-visualização, o PDF, a impressão e o texto copiado saem todos do mesmo
 * schema, então um modelo novo não precisa de página nem editor próprio.
 */

export type DocCategory = "engenharia" | "gestao" | "pesquisa" | "competicao" | "comunicacao";

/** "universal" serve para qualquer equipe; as demais marcam modelos pensados para a liga. */
export type DocModality = "universal" | "fll" | "obr" | "ftc" | "wro" | "frc";

/** Chave do ícone (Lucide) — o mapa fica em `components/icons.ts`, fora do schema. */
export type DocIcon =
  | "flask"
  | "bug"
  | "wrench"
  | "repeat"
  | "notebook"
  | "target"
  | "graduation"
  | "boxes"
  | "search"
  | "mic"
  | "badgeCheck"
  | "listChecks"
  | "flag"
  | "route"
  | "heart"
  | "handshake"
  | "bot"
  | "book"
  | "poster"
  | "id"
  | "gauge"
  | "scale"
  | "theater"
  | "clapper";

/** Largura do campo na grade (formulário e documento). */
export type FieldWidth = "full" | "half" | "third";

type FieldBase = {
  /** Estável: é a chave do valor salvo no rascunho. Não renomeie. */
  id: string;
  label: string;
  /** Dica curta abaixo do campo (só no formulário). */
  help?: string;
  placeholder?: string;
  /** Campo opcional: some do documento preenchido quando vazio. */
  optional?: boolean;
  width?: FieldWidth;
};

export type TextField = FieldBase & { type: "text" };

export type TextareaField = FieldBase & {
  type: "textarea";
  /** Linhas do formulário. */
  rows?: number;
  /** Linhas pautadas no documento em branco (padrão 4). */
  blankLines?: number;
  /** Trecho de programa: letra de largura fixa e recuo preservado. */
  code?: boolean;
};

export type NumberField = FieldBase & {
  type: "number";
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
};

export type DateField = FieldBase & { type: "date" };

export type SelectField = FieldBase & {
  type: "select";
  options: string[];
};

export type ChecklistField = FieldBase & {
  type: "checklist";
  items: { id: string; label: string }[];
  /** Permite incluir itens próprios. */
  allowAdd?: boolean;
  /** Itens em colunas no documento (padrão 1; 2 para listas curtas). */
  columns?: 1 | 2;
};

export type TableColumnType = "text" | "number" | "date" | "check";

export type TableColumn = {
  id: string;
  label: string;
  type?: TableColumnType;
  /** Peso relativo da largura (padrão 1). */
  weight?: number;
  unit?: string;
  /** Texto longo: o formulário mostra mais de uma linha. */
  multiline?: boolean;
};

export type TableField = FieldBase & {
  type: "table";
  columns: TableColumn[];
  /** Linhas vazias no documento em branco (padrão 6). */
  blankRows?: number;
  /** Linhas com que o formulário começa (padrão 3). */
  initialRows?: number;
  /** Rótulo do botão de adicionar (padrão "Adicionar linha"). */
  addLabel?: string;
  /**
   * Linhas que já vêm escritas (critérios do manual, elementos da arena). As
   * colunas preenchidas aqui não contam como resposta da equipe.
   */
  presetRows?: Record<string, string>[];
};

export type ImagesField = FieldBase & {
  type: "images";
  /** Máximo de imagens (padrão 6). */
  max?: number;
  /** Espaços para colar foto no documento em branco (padrão 1). */
  blankBoxes?: number;
};

export type DocField = TextField | TextareaField | NumberField | DateField | SelectField | ChecklistField | TableField | ImagesField;
export type FieldType = DocField["type"];

export type DocSection = {
  id: string;
  title: string;
  /** Vai para o documento. */
  description?: string;
  /** Orientação para quem preenche: só aparece no formulário. */
  hint?: string;
  /** Quanto a seção vale na avaliação (só no formulário). */
  points?: number;
  fields: DocField[];
};

/** Prova da OBR a que o modelo pertence; sem valor, serve para qualquer uma. */
export type DocTrack = "resgate" | "artistica" | "teorica";

/** Ferramentas do RoboStage que sabem preencher o modelo (ver `lib/fill.ts`). */
export type DocSource = "robot" | "arena" | "theory" | "docs" | "sim";

/** Exigência do manual por trás do modelo. */
export type DocRequirement = {
  /** "10% da nota final · até 15 páginas" */
  summary: string;
  /** Prazo, formato e página do manual, para o topo do formulário. */
  detail: string;
  maxPages?: number;
};

export type DocTemplate = {
  id: string;
  title: string;
  /** Uma frase: o que o documento registra. */
  description: string;
  icon: DocIcon;
  category: DocCategory;
  modalities: DocModality[];
  /** Palavras extras para a busca por finalidade. */
  keywords: string[];
  sections: DocSection[];
  /** Papéis nas linhas de assinatura. */
  signatures: string[];
  track?: DocTrack;
  requirement?: DocRequirement;
  sources?: DocSource[];
  /** Documento que a equipe entrega: começa no estilo limpo, sem a marca do RoboStage. */
  deliverable?: boolean;
};

/* --------------------------------------------------------------- valores */

export type ChecklistItemValue = { id: string; label: string; checked: boolean; custom?: boolean };
export type TableRowValue = { id: string; cells: Record<string, string | boolean> };
/** A imagem em si fica no IndexedDB (`lib/images.ts`); o rascunho guarda só a referência. */
export type DocImage = { id: string; caption: string; width: number; height: number };
/** Imagens abertas, por id, como data URL. */
export type ImageMap = Record<string, string>;

export type FieldValue = string | ChecklistItemValue[] | TableRowValue[] | DocImage[];
export type DocValues = Record<string, FieldValue>;

/** Cabeçalho do documento preenchido (data e responsáveis). */
export type DocMeta = { date: string; responsibles: string };

export type DocDraft = {
  /** O primeiro documento de cada modelo usa o id do modelo (formato antigo). */
  id: string;
  templateId: string;
  values: DocValues;
  meta: DocMeta;
  updatedAt: string;
};

/* --------------------------------------------------------- personalização */

export type PageSize = "A4" | "A5";
export type Orientation = "portrait" | "landscape";
export type FillMode = "filled" | "blank";
/** "auto" = limpo no que se entrega, RoboStage no resto. */
export type SheetStyle = "auto" | "stage" | "clean";

export type DocLogo = { dataUrl: string; width: number; height: number };

export type DocSettings = {
  teamName: string;
  teamNumber: string;
  logo: DocLogo | null;
  /** Cor de destaque em hex (#rrggbb). */
  accent: string;
  pageSize: PageSize;
  orientation: Orientation;
  showDate: boolean;
  showResponsibles: boolean;
  showSignatures: boolean;
  /** Documento preenchido ou em branco (para imprimir e preencher à mão). */
  mode: FillMode;
  /** Mostra os campos opcionais no documento em branco. */
  includeOptional: boolean;
  style: SheetStyle;
};
