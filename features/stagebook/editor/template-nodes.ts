/** Peças para montar modelos (use dentro de editor.update()). */
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  type ElementNode,
  type LexicalNode,
} from "lexical";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $createListItemNode, $createListNode } from "@lexical/list";
import { $createCodeNode } from "@lexical/code";
import {
  $createTableCellNode,
  $createTableNode,
  $createTableRowNode,
  TableCellHeaderStates,
} from "@lexical/table";
import {
  $createLayoutContainerNode,
  $createLayoutItemNode,
} from "./nodes/layout-nodes";
import { $createDividerNode, type DividerStyle } from "./nodes/divider-node";
import { bgVar, textVar } from "./editor-colors";

/* ---------- helpers de construção (também usados pelos modelos por liga) ---------- */
export const p = (text = "", style?: string) => {
  const node = $createParagraphNode();
  if (text) {
    const t = $createTextNode(text);
    if (style) t.setStyle(style);
    node.append(t);
  }
  return node;
};
export const h = (tag: "h1" | "h2" | "h3", text: string) => {
  const n = $createHeadingNode(tag);
  n.append($createTextNode(text));
  return n;
};
export const quote = (text: string) => {
  const q = $createQuoteNode();
  q.append($createTextNode(text));
  return q;
};
export const list = (type: "bullet" | "number" | "check", items: string[]) => {
  const l = $createListNode(type);
  items.forEach((text) => {
    const li = $createListItemNode(type === "check" ? false : undefined);
    li.append($createTextNode(text));
    l.append(li);
  });
  return l;
};
export const divider = (style: DividerStyle = "solid", color?: string) => $createDividerNode(style, color);
export const code = (lang: string, text: string) => {
  const c = $createCodeNode(lang);
  c.append($createTextNode(text));
  return c;
};
export const highlight = (text: string, hue: string) =>
  p(text, `color: ${textVar(hue)}; background-color: ${bgVar(hue)}`);

export const columns = (template: string, cols: LexicalNode[][]) => {
  const c = $createLayoutContainerNode(template);
  cols.forEach((nodes) => {
    const item = $createLayoutItemNode();
    nodes.forEach((n) => item.append(n));
    c.append(item);
  });
  return c;
};

export const table = (rows: string[][]) => {
  const t = $createTableNode();
  rows.forEach((row, ri) => {
    const r = $createTableRowNode();
    row.forEach((text) => {
      const cell = $createTableCellNode(ri === 0 ? TableCellHeaderStates.ROW : TableCellHeaderStates.NO_STATUS);
      cell.append(p(text));
      r.append(cell);
    });
    t.append(r);
  });
  return t;
};
