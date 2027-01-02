/**
 * Modelo intermediário do documento. Schema + valores + personalização viram
 * uma lista de blocos já resolvida (preenchido × em branco, campos opcionais,
 * formatação de datas e números). A pré-visualização/impressão (HTML), o PDF
 * e o texto copiado desenham ESTE modelo, então os três nunca divergem.
 */
import type {
  ChecklistItemValue,
  DocField,
  DocImage,
  DocLogo,
  DocMeta,
  DocSettings,
  DocTemplate,
  DocValues,
  FieldWidth,
  ImageMap,
  Orientation,
  PageSize,
  TableColumnType,
  TableRowValue,
} from "@/features/quickdoc/types";
import { CATEGORY_LABEL, MODALITY_LABEL, TRACK_LABEL } from "./templates";
import { fold } from "./search";
import { formatDate, formatNumber, isFieldEmpty, isRowEmpty } from "./values";

/** Campo curto numa linha da grade. `value: null` = linha para preencher à mão. */
export type InlineCell = {
  label: string;
  value: string | null;
  /** Opções a marcar (select no documento em branco). */
  options?: string[];
  /** Fração da largura da linha (as células de uma linha somam 1). */
  span: number;
};

export type DocBlock =
  | { kind: "row"; cells: InlineCell[] }
  | { kind: "text"; label: string; text: string | null; lines: number }
  | { kind: "checklist"; label: string; columns: 1 | 2; items: { label: string; checked: boolean | null }[]; extraLines: number }
  | {
      kind: "table";
      label: string;
      columns: { label: string; type: TableColumnType; weight: number }[];
      rows: (string | boolean | null)[][];
      /** linhas altas, para escrever à mão */
      blank: boolean;
    }
  | { kind: "code"; label: string; text: string | null; lines: number }
  /** `src: null` = espaço para colar a foto (ou imagem que ainda não abriu) */
  | { kind: "images"; label: string; items: { src: string | null; caption: string; ratio: number }[] };

export type DocModelSection = { title: string; description?: string; blocks: DocBlock[] };

export type DocModel = {
  title: string;
  subtitle: string;
  blank: boolean;
  /** Folha sóbria, sem a marca do RoboStage: é o que a equipe entrega aos juízes. */
  clean: boolean;
  team: { name: string; number: string; logo: DocLogo | null };
  accent: string;
  page: { size: PageSize; orientation: Orientation };
  /** null = escondido nas preferências; "" = em branco para preencher. */
  date: string | null;
  responsibles: string | null;
  sections: DocModelSection[];
  signatures: string[] | null;
};

const WIDTH: Record<FieldWidth, number> = { full: 1, half: 1 / 2, third: 1 / 3 };
const isInline = (f: DocField) => f.type === "text" || f.type === "number" || f.type === "date" || f.type === "select";

function inlineValue(field: DocField, raw: string) {
  if (field.type === "date") return formatDate(raw);
  if (field.type === "number") return formatNumber(raw, field.unit);
  return raw.trim();
}

function cellText(type: TableColumnType, value: string | boolean, unit?: string): string | boolean {
  if (type === "check") return value === true;
  const v = typeof value === "string" ? value : "";
  if (type === "date") return formatDate(v);
  if (type === "number") return formatNumber(v, unit);
  return v.trim();
}

/** Agrupa campos curtos consecutivos em linhas que somam no máximo 1. */
function packRows(cells: { cell: InlineCell; width: number }[]): DocBlock[] {
  const rows: DocBlock[] = [];
  let current: { cell: InlineCell; width: number }[] = [];
  let sum = 0;
  const flush = () => {
    if (!current.length) return;
    // a linha ocupa a largura toda: as células crescem na mesma proporção
    rows.push({ kind: "row", cells: current.map(({ cell, width }) => ({ ...cell, span: width / sum })) });
    current = [];
    sum = 0;
  };
  for (const c of cells) {
    if (sum + c.width > 1.001) flush();
    current.push(c);
    sum += c.width;
  }
  flush();
  return rows;
}

function buildBlocks(fields: DocField[], values: DocValues, settings: DocSettings, sectionTitle: string, images: ImageMap): DocBlock[] {
  const blank = settings.mode === "blank";
  const blocks: DocBlock[] = [];
  let pending: { cell: InlineCell; width: number }[] = [];
  const flushInline = () => {
    blocks.push(...packRows(pending));
    pending = [];
  };

  for (const field of fields) {
    const value = values[field.id];
    const empty = isFieldEmpty(field, value);
    if (field.optional && (blank ? !settings.includeOptional : empty)) continue;
    // tabela/lista sozinha numa seção de mesmo nome não repete o título
    const label = !isInline(field) && fold(field.label) === fold(sectionTitle) ? "" : field.label;

    if (isInline(field)) {
      const raw = typeof value === "string" ? value : "";
      const shown = blank || empty ? null : inlineValue(field, raw);
      pending.push({
        width: WIDTH[field.width ?? "full"],
        cell: { label, value: shown, span: 1, options: field.type === "select" && shown === null ? field.options : undefined },
      });
      continue;
    }
    flushInline();

    if (field.type === "textarea") {
      const text = typeof value === "string" ? value.trim() : "";
      // no código, o recuo da primeira linha também conta
      const code = typeof value === "string" ? value.replace(/^\s*\n|\s+$/g, "").replace(/\t/g, "  ") : "";
      if (field.code) blocks.push({ kind: "code", label, text: blank || !code ? null : code, lines: field.blankLines ?? 6 });
      else blocks.push({ kind: "text", label, text: blank || !text ? null : text, lines: field.blankLines ?? 4 });
    } else if (field.type === "images") {
      const list = blank ? [] : ((value as DocImage[] | undefined) ?? []);
      blocks.push({
        kind: "images",
        label,
        items: list.length
          ? list.map((i) => ({ src: images[i.id] ?? null, caption: i.caption.trim(), ratio: i.width / i.height }))
          : Array.from({ length: field.blankBoxes ?? 1 }, () => ({ src: null, caption: "", ratio: 1.6 })),
      });
    } else if (field.type === "checklist") {
      const items = (Array.isArray(value) ? (value as ChecklistItemValue[]) : []).filter((i) => !i.custom || i.label.trim());
      const shown = blank ? field.items.map((i) => ({ label: i.label, checked: null })) : items.map((i) => ({ label: i.label.trim(), checked: i.checked }));
      blocks.push({
        kind: "checklist",
        label,
        columns: field.columns ?? 1,
        items: shown,
        // linhas para itens escritos à mão
        extraLines: field.allowAdd && (blank || shown.length === 0) ? (field.items.length ? 2 : 4) : 0,
      });
    } else if (field.type === "table") {
      const preset = field.presetRows;
      const all = Array.isArray(value) ? (value as TableRowValue[]) : [];
      // com linhas prontas, a tabela sai inteira: a linha sem resposta também informa
      const rows = preset ? all : all.filter((r) => !isRowEmpty(r));
      const blankRows = field.blankRows ?? 6;
      blocks.push({
        kind: "table",
        label,
        columns: field.columns.map((c) => ({ label: c.unit ? `${c.label} (${c.unit})` : c.label, type: c.type ?? "text", weight: c.weight ?? 1 })),
        blank: blank || empty,
        rows:
          blank && preset
            ? preset.map((p) => field.columns.map((c) => p[c.id] ?? null))
            : blank || rows.length === 0
            ? Array.from({ length: blankRows }, () => field.columns.map(() => null))
            : rows.map((r) => field.columns.map((c) => cellText(c.type ?? "text", r.cells[c.id] ?? "", c.type === "number" ? undefined : c.unit))),
      });
    }
  }
  flushInline();
  return blocks;
}

export function buildDocument(template: DocTemplate, values: DocValues, meta: DocMeta, settings: DocSettings, images: ImageMap = {}): DocModel {
  const blank = settings.mode === "blank";
  const sections = template.sections
    .map((s) => ({ title: s.title, description: s.description, blocks: buildBlocks(s.fields, values, settings, s.title, images) }))
    .filter((s) => s.blocks.length > 0);

  const modalities = template.track ? `OBR ${TRACK_LABEL[template.track]}` : template.modalities.map((m) => MODALITY_LABEL[m]).join(" · ");
  return {
    title: template.title,
    subtitle: `${CATEGORY_LABEL[template.category]} · ${modalities}`,
    blank,
    clean: settings.style === "clean" || (settings.style === "auto" && !!template.deliverable),
    team: { name: settings.teamName.trim(), number: settings.teamNumber.trim(), logo: settings.logo },
    accent: settings.accent,
    page: { size: settings.pageSize, orientation: settings.orientation },
    date: settings.showDate ? (blank ? "" : formatDate(meta.date)) : null,
    responsibles: settings.showResponsibles ? (blank ? "" : meta.responsibles.trim()) : null,
    sections,
    signatures: settings.showSignatures && template.signatures.length ? template.signatures : null,
  };
}

/** Rótulo da equipe no cabeçalho: "Equipe Bit · #1234". */
export function teamLine(model: DocModel) {
  const { name, number } = model.team;
  if (name && number) return `${name} · #${number.replace(/^#/, "")}`;
  if (name) return name;
  if (number) return `Equipe #${number.replace(/^#/, "")}`;
  return "";
}
