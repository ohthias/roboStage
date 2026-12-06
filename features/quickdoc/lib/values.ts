/**
 * Valores do formulário: criação a partir do schema, leitura segura do que
 * veio do localStorage e testes de "vazio". Sem React, sem DOM.
 */
import type {
  ChecklistField,
  ChecklistItemValue,
  DocField,
  DocMeta,
  DocTemplate,
  DocValues,
  FieldValue,
  TableField,
  TableRowValue,
} from "@/features/quickdoc/types";

let seq = 0;
/** Id curto e local (linhas de tabela, itens próprios do checklist). */
export function newId(prefix = "r") {
  seq = (seq + 1) % 1e6;
  return `${prefix}${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function emptyRow(field: TableField): TableRowValue {
  const cells: TableRowValue["cells"] = {};
  for (const c of field.columns) cells[c.id] = c.type === "check" ? false : "";
  return { id: newId(), cells };
}

export function emptyValue(field: DocField): FieldValue {
  switch (field.type) {
    case "checklist":
      return field.items.map((i) => ({ id: i.id, label: i.label, checked: false }));
    case "table":
      return Array.from({ length: field.initialRows ?? 3 }, () => emptyRow(field));
    default:
      return "";
  }
}

export function allFields(template: DocTemplate): DocField[] {
  return template.sections.flatMap((s) => s.fields);
}

export function emptyValues(template: DocTemplate): DocValues {
  const out: DocValues = {};
  for (const f of allFields(template)) out[f.id] = emptyValue(f);
  return out;
}

export const emptyMeta = (): DocMeta => ({ date: "", responsibles: "" });

/* ------------------------------------------------------------- leitura */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : "");

function readChecklist(field: ChecklistField, raw: unknown): ChecklistItemValue[] {
  const saved = Array.isArray(raw) ? raw.filter(isObj) : [];
  const byId = new Map(saved.map((s) => [str(s.id, 80), s]));
  // Itens do modelo sempre presentes, na ordem do modelo (o rótulo vem do schema).
  const base = field.items.map((i) => ({ id: i.id, label: i.label, checked: byId.get(i.id)?.checked === true }));
  const custom = field.allowAdd
    ? saved
        .filter((s) => s.custom === true && str(s.id, 80) && !field.items.some((i) => i.id === s.id))
        .slice(0, 60)
        .map((s) => ({ id: str(s.id, 80), label: str(s.label, 300), checked: s.checked === true, custom: true }))
    : [];
  return [...base, ...custom];
}

function readTable(field: TableField, raw: unknown): TableRowValue[] {
  if (!Array.isArray(raw)) return emptyValue(field) as TableRowValue[];
  return raw
    .filter(isObj)
    .slice(0, 200)
    .map((r) => {
      const cellsRaw = isObj(r.cells) ? r.cells : {};
      const cells: TableRowValue["cells"] = {};
      for (const c of field.columns) cells[c.id] = c.type === "check" ? cellsRaw[c.id] === true : str(cellsRaw[c.id], 1000);
      return { id: str(r.id, 80) || newId(), cells };
    });
}

/**
 * Reconstrói os valores a partir do que estava salvo, campo a campo pelo
 * schema atual: campo novo ganha valor vazio, campo removido é ignorado e tipo
 * errado volta ao vazio. Nunca lança.
 */
export function readValues(template: DocTemplate, raw: unknown): DocValues {
  const src = isObj(raw) ? raw : {};
  const out: DocValues = {};
  for (const f of allFields(template)) {
    const v = src[f.id];
    if (f.type === "checklist") out[f.id] = readChecklist(f, v);
    else if (f.type === "table") out[f.id] = readTable(f, v);
    else out[f.id] = str(v, f.type === "textarea" ? 8000 : 500);
  }
  return out;
}

export function readMeta(raw: unknown): DocMeta {
  const src = isObj(raw) ? raw : {};
  return { date: str(src.date, 20), responsibles: str(src.responsibles, 300) };
}

/* ---------------------------------------------------------- vazio/cheio */

export function isRowEmpty(row: TableRowValue) {
  return Object.values(row.cells).every((c) => c === false || (typeof c === "string" && !c.trim()));
}

export function isFieldEmpty(field: DocField, value: FieldValue | undefined): boolean {
  if (value == null) return true;
  if (field.type === "checklist") {
    const items = value as ChecklistItemValue[];
    // Checklist com itens do modelo nunca está "vazio" (os itens são o conteúdo);
    // sem itens do modelo, conta o que a pessoa incluiu.
    return field.items.length === 0 ? !items.some((i) => i.label.trim()) : !items.some((i) => i.checked);
  }
  if (field.type === "table") return (value as TableRowValue[]).every(isRowEmpty);
  return !(value as string).trim();
}

/** Quantos campos têm conteúdo (para o "x de y preenchidos"). */
export function progress(template: DocTemplate, values: DocValues) {
  const fields = allFields(template);
  const filled = fields.filter((f) => !isFieldEmpty(f, values[f.id])).length;
  return { filled, total: fields.length };
}

/* -------------------------------------------------------------- formato */

/** "2026-12-03" → "03/12/2026"; outra coisa volta como veio. */
export function formatDate(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso.trim();
}

export function formatNumber(value: string, unit?: string) {
  const v = value.trim();
  if (!v) return "";
  const n = Number(v.replace(",", "."));
  const shown = Number.isFinite(n) ? n.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : v;
  if (!unit) return shown;
  if (unit === "R$") return `R$ ${Number.isFinite(n) ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v}`;
  return unit === "%" ? `${shown}%` : `${shown} ${unit}`;
}

export function todayIso() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
