/**
 * O que a turma lê, escrito em texto simples na montagem. Cada começo de linha
 * vira um tipo de bloco, e "---" passa para o próximo slide da mesma parte.
 * Puro: serve à prévia (JSON) e à página do Engrena (`build-lesson.ts`).
 */
import type { JsonNode } from "@/features/stagebook/editor/export-document";

export type ListKind = "check" | "bullet" | "number" | "letter";
export type SheetBlock =
  | { type: "text" | "quote" | "note" | "answer" | "heading"; text: string }
  | { type: "list"; kind: ListKind; items: string[] }
  | { type: "table"; rows: string[][] }
  | { type: "code"; text: string }
  | { type: "columns"; columns: SheetBlock[][] }
  | { type: "break" };

/** Aparece na ajuda da montagem, na ordem em que mais se usa. */
export const SHEET_MARKS = [
  ["- item", "item de marcar"],
  ["* item", "tópico"],
  ["1. passo", "passo numerado"],
  ["a) opção", "alternativa"],
  ["= texto", "resposta escondida"],
  [":: título", "nova coluna"],
  ["| a | b |", "linha de tabela"],
  ["> frase", "citação"],
  ["! aviso", "destaque"],
  ["``` … ```", "código"],
  ["---", "próximo slide"],
] as const;

const LISTS: [RegExp, ListKind][] = [
  [/^-\s+/, "check"],
  [/^[•*]\s+/, "bullet"],
  [/^\d{1,2}[.)]\s+/, "number"],
  [/^[a-hA-H]\)\s+/, "letter"],
];

export function parseSheet(sheet: string): SheetBlock[] {
  const out: SheetBlock[] = [];
  let columns: SheetBlock[][] | null = null;
  let code: string[] | null = null;
  const put = (b: SheetBlock) => (columns?.at(-1) ?? out).push(b);
  const last = () => (columns?.at(-1) ?? out).at(-1);
  const closeCode = () => {
    if (code?.length) put({ type: "code", text: code.join("\n") });
    code = null;
  };
  for (const raw of sheet.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      if (code) closeCode();
      else code = [];
      continue;
    }
    if (code) {
      code.push(raw.trimEnd());
      continue;
    }
    if (!line) continue;
    if (/^-{3,}$/.test(line)) {
      columns = null;
      // Dois cortes seguidos não fazem slide vazio.
      if (out.length && out.at(-1)!.type !== "break") out.push({ type: "break" });
      continue;
    }
    if (line.startsWith("::")) {
      const title = line.slice(2).trim();
      if (!title) {
        columns = null;
        continue;
      }
      if (!columns) out.push({ type: "columns", columns: (columns = []) });
      columns.push([{ type: "heading", text: title }]);
      continue;
    }
    if (/^\|.*\|$/.test(line)) {
      const row = line.slice(1, -1).split("|").map((c) => c.trim());
      const prev = last();
      if (prev?.type === "table") prev.rows.push(row);
      else put({ type: "table", rows: [row] });
      continue;
    }
    const mark = LISTS.find(([re]) => re.test(line));
    if (mark) {
      const item = line.replace(mark[0], "");
      const prev = last();
      if (prev?.type === "list" && prev.kind === mark[1]) prev.items.push(item);
      else put({ type: "list", kind: mark[1], items: [item] });
      continue;
    }
    if (/^>\s/.test(line)) put({ type: "quote", text: line.slice(1).trim() });
    else if (/^!\s/.test(line)) put({ type: "note", text: line.slice(1).trim() });
    else if (/^=\s/.test(line)) put({ type: "answer", text: line.slice(1).trim() });
    else put({ type: "text", text: line });
  }
  closeCode();
  if (out.at(-1)?.type === "break") out.pop();
  // Coluna sozinha é um subtítulo; linhas de tabela ficam do mesmo tamanho.
  return out.flatMap((b) => {
    if (b.type === "columns" && b.columns.length < 2) return b.columns.flat();
    return [b];
  }).map(squareTable);
}
function squareTable(b: SheetBlock): SheetBlock {
  if (b.type === "columns") return { ...b, columns: b.columns.map((c) => c.map(squareTable)) };
  if (b.type !== "table") return b;
  const width = Math.max(...b.rows.map((r) => r.length));
  return { ...b, rows: b.rows.map((r) => [...r, ...Array<string>(width - r.length).fill("")]) };
}
export const ANSWER_LABEL = "Ver a resposta";

const text = (t: string): JsonNode => ({ type: "text", text: t, format: 0 });
const para = (t: string): JsonNode => ({ type: "paragraph", children: t ? [text(t)] : [] });

/** Os mesmos blocos no formato salvo do editor, para a prévia não carregar o editor. */
export function sheetJson(blocks: SheetBlock[]): JsonNode[] {
  return blocks.map((b): JsonNode => {
    switch (b.type) {
      case "text":
        return para(b.text);
      case "heading":
        return { type: "heading", tag: "h3", children: [text(b.text)] };
      case "quote":
        return { type: "quote", children: [text(b.text)] };
      case "note":
        return { type: "callout", variant: "info", children: [text(b.text)] };
      case "answer":
        return { type: "collapsible-container", open: false, children: [{ type: "collapsible-title", level: "p", children: [text(ANSWER_LABEL)] }, { type: "collapsible-content", children: [para(b.text)] }] };
      case "list":
        return { type: "list", listType: b.kind === "letter" ? "number" : b.kind, ...(b.kind === "letter" ? { $: { marker: "upper-alpha" } } : {}), children: b.items.map((i) => ({ type: "listitem", children: [text(i)] })) };
      case "table":
        return { type: "table", children: b.rows.map((r, i) => ({ type: "tablerow", children: r.map((c) => ({ type: "tablecell", headerState: i === 0 ? 1 : 0, children: [para(c)] })) })) };
      case "code":
        return { type: "code", language: "text", children: [text(b.text)] };
      case "columns":
        return { type: "layout-container", templateColumns: b.columns.map(() => "1fr").join(" "), children: b.columns.map((c) => ({ type: "layout-item", children: sheetJson(c) })) };
      case "break":
        return { type: "divider" };
    }
  });
}
