/**
 * QuickDoc — tipos dos schemas de modelo.
 *
 * Um modelo é só dados: seções com campos tipados. O formulário, a
 * pré-visualização, o PDF, a impressão e o texto copiado saem todos do mesmo
 * schema, então um modelo novo não precisa de página nem editor próprio.
 */

export type DocCategory = "engenharia" | "gestao" | "pesquisa" | "competicao" | "comunicacao";

/** "universal" serve para qualquer equipe; as demais marcam modelos pensados para a liga. */
export type DocModality = "universal" | "fll" | "obr" | "ftc";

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
  | "handshake";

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
};

export type DocField = TextField | TextareaField | NumberField | DateField | SelectField | ChecklistField | TableField;
export type FieldType = DocField["type"];

export type DocSection = {
  id: string;
  title: string;
  description?: string;
  fields: DocField[];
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
};

/* --------------------------------------------------------------- valores */

export type ChecklistItemValue = { id: string; label: string; checked: boolean; custom?: boolean };
export type TableRowValue = { id: string; cells: Record<string, string | boolean> };

export type FieldValue = string | ChecklistItemValue[] | TableRowValue[];
export type DocValues = Record<string, FieldValue>;

/** Cabeçalho do documento preenchido (data e responsáveis). */
export type DocMeta = { date: string; responsibles: string };

export type DocDraft = {
  templateId: string;
  values: DocValues;
  meta: DocMeta;
  updatedAt: string;
};

/* --------------------------------------------------------- personalização */

export type PageSize = "A4" | "A5";
export type Orientation = "portrait" | "landscape";
export type FillMode = "filled" | "blank";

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
};
