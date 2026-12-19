import {
  $createParagraphNode,
  $getRoot,
  $isElementNode,
  ElementNode,
  type DOMConversionMap,
  type DOMConversionOutput,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedElementNode,
  type Spread,
} from "lexical";
import { mergeRegister } from "@lexical/utils";

/* ------------------------------------------------------------------ */
/* Container (grid) + colunas, no estilo "seção de colunas" do Notion  */
/* ------------------------------------------------------------------ */

export type SerializedLayoutContainerNode = Spread<
  { templateColumns: string },
  SerializedElementNode
>;

export class LayoutContainerNode extends ElementNode {
  __templateColumns: string;

  constructor(templateColumns = "1fr 1fr", key?: NodeKey) {
    super(key);
    this.__templateColumns = templateColumns;
  }

  static getType(): string {
    return "layout-container";
  }

  static clone(node: LayoutContainerNode): LayoutContainerNode {
    return new LayoutContainerNode(node.__templateColumns, node.__key);
  }

  createDOM(config: EditorConfig): HTMLElement {
    const dom = document.createElement("div");
    dom.style.gridTemplateColumns = this.__templateColumns;
    dom.setAttribute("data-layout-container", "true");
    const cls = config.theme.layoutContainer;
    dom.className = typeof cls === "string" ? cls : "editor-layout";
    return dom;
  }

  updateDOM(prev: LayoutContainerNode, dom: HTMLElement): boolean {
    if (prev.__templateColumns !== this.__templateColumns) {
      dom.style.gridTemplateColumns = this.__templateColumns;
    }
    return false;
  }

  static importJSON(json: SerializedLayoutContainerNode): LayoutContainerNode {
    return $createLayoutContainerNode(json.templateColumns);
  }

  // Copiar e colar (HTML): a seção de colunas sobrevive ao clipboard.
  static importDOM(): DOMConversionMap | null {
    return {
      div: (dom: HTMLElement) =>
        dom.hasAttribute("data-lexical-layout-container")
          ? {
              conversion: (el: HTMLElement): DOMConversionOutput => ({
                node: $createLayoutContainerNode(el.style.gridTemplateColumns || "1fr 1fr"),
              }),
              priority: 2,
            }
          : null,
    };
  }

  exportDOM(): DOMExportOutput {
    const el = document.createElement("div");
    el.setAttribute("data-lexical-layout-container", "true");
    el.style.display = "grid";
    el.style.gridTemplateColumns = this.__templateColumns;
    el.style.gap = "1rem";
    return { element: el };
  }

  exportJSON(): SerializedLayoutContainerNode {
    return {
      ...super.exportJSON(),
      type: "layout-container",
      version: 1,
      templateColumns: this.__templateColumns,
    };
  }

  getTemplateColumns(): string {
    return this.getLatest().__templateColumns;
  }

  setTemplateColumns(templateColumns: string): this {
    const self = this.getWritable();
    self.__templateColumns = templateColumns;
    return self;
  }

  isShadowRoot(): boolean {
    return true;
  }

  canBeEmpty(): boolean {
    return false;
  }

  canIndent(): boolean {
    return false;
  }
}

export class LayoutItemNode extends ElementNode {
  static getType(): string {
    return "layout-item";
  }

  static clone(node: LayoutItemNode): LayoutItemNode {
    return new LayoutItemNode(node.__key);
  }

  createDOM(config: EditorConfig): HTMLElement {
    const dom = document.createElement("div");
    dom.setAttribute("data-layout-item", "true");
    const cls = config.theme.layoutItem;
    dom.className = typeof cls === "string" ? cls : "editor-layout-item";
    return dom;
  }

  updateDOM(): boolean {
    return false;
  }

  static importJSON(): LayoutItemNode {
    return $createLayoutItemNode();
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (dom: HTMLElement) =>
        dom.hasAttribute("data-lexical-layout-item")
          ? { conversion: (): DOMConversionOutput => ({ node: $createLayoutItemNode() }), priority: 2 }
          : null,
    };
  }

  exportDOM(): DOMExportOutput {
    const el = document.createElement("div");
    el.setAttribute("data-lexical-layout-item", "true");
    return { element: el };
  }

  exportJSON(): SerializedElementNode {
    return { ...super.exportJSON(), type: "layout-item", version: 1 };
  }

  isShadowRoot(): boolean {
    return true;
  }

  // Coluna vazia continua existindo (a normalização põe um parágrafo nela).
  // Com `false`, apagar todo o conteúdo de uma coluna fazia a coluna sumir
  // e a seção perdia colunas ou se desfazia sozinha.
  canBeEmpty(): boolean {
    return true;
  }

  canIndent(): boolean {
    return false;
  }
}

export function $createLayoutContainerNode(templateColumns = "1fr 1fr") {
  return new LayoutContainerNode(templateColumns);
}
export function $createLayoutItemNode() {
  return new LayoutItemNode();
}
export function $isLayoutContainerNode(
  node: LexicalNode | null | undefined,
): node is LayoutContainerNode {
  return node instanceof LayoutContainerNode;
}
export function $isLayoutItemNode(
  node: LexicalNode | null | undefined,
): node is LayoutItemNode {
  return node instanceof LayoutItemNode;
}

/** Colunas com larguras iguais: "1fr 1fr 1fr". */
export const equalColumns = (n: number) => Array(n).fill("1fr").join(" ");

/** Distribuições de largura oferecidas na barra da seção. */
export type LayoutColumns = 2 | 3 | 4;
export const MAX_LAYOUT_COLUMNS = 4;

export const LAYOUT_PRESETS: Record<LayoutColumns, { label: string; value: string }[]> = {
  2: [
    { label: "1 : 1", value: "1fr 1fr" },
    { label: "1 : 2", value: "1fr 2fr" },
    { label: "2 : 1", value: "2fr 1fr" },
    { label: "1 : 3", value: "1fr 3fr" },
    { label: "3 : 1", value: "3fr 1fr" },
  ],
  3: [
    { label: "1 : 1 : 1", value: "1fr 1fr 1fr" },
    { label: "2 : 1 : 1", value: "2fr 1fr 1fr" },
    { label: "1 : 2 : 1", value: "1fr 2fr 1fr" },
    { label: "1 : 1 : 2", value: "1fr 1fr 2fr" },
  ],
  4: [
    { label: "1 : 1 : 1 : 1", value: "1fr 1fr 1fr 1fr" },
    { label: "2 : 1 : 1 : 1", value: "2fr 1fr 1fr 1fr" },
    { label: "1 : 1 : 1 : 2", value: "1fr 1fr 1fr 2fr" },
  ],
};

/** Insere uma seção de N colunas no lugar do bloco atual (se vazio) ou logo abaixo. */
export function $insertLayout(columns: LayoutColumns, anchor: LexicalNode): LayoutContainerNode {
  // Nunca aninha: sobe até o bloco de primeiro nível.
  let top: LexicalNode = anchor;
  while (top.getParent() && top.getParent() !== $getRoot()) {
    top = top.getParent() as LexicalNode;
  }

  const container = $createLayoutContainerNode(equalColumns(columns));
  for (let i = 0; i < columns; i++) {
    const item = $createLayoutItemNode();
    item.append($createParagraphNode());
    container.append(item);
  }

  const isEmptyParagraph =
    top.getType() === "paragraph" &&
    "getTextContentSize" in top &&
    (top as ElementNode).getTextContentSize() === 0;

  if (isEmptyParagraph && top.getParent() === $getRoot()) {
    top.replace(container);
  } else {
    top.insertAfter(container);
  }
  container.getFirstDescendant()?.selectStart?.();
  const firstPara = container.getFirstChild<LayoutItemNode>()?.getFirstChild<ElementNode>();
  firstPara?.selectStart();
  return container;
}

/** Muda o número de colunas preservando o conteúdo. */
export function $setLayoutColumns(container: LayoutContainerNode, columns: LayoutColumns) {
  const items = container.getChildren<LayoutItemNode>();
  if (items.length === columns) return;
  if (items.length < columns) {
    for (let i = items.length; i < columns; i++) {
      const item = $createLayoutItemNode();
      item.append($createParagraphNode());
      container.append(item);
    }
  } else {
    // Junta o conteúdo das colunas excedentes na última coluna que sobra.
    const keep = items[columns - 1];
    for (let i = columns; i < items.length; i++) {
      items[i].getChildren().forEach((c) => keep.append(c));
      items[i].remove();
    }
  }
  container.setTemplateColumns(equalColumns(columns));
}

/** Desfaz a seção: o conteúdo das colunas vira blocos normais, em sequência. */
export function $unwrapLayout(container: LayoutContainerNode) {
  const blocks: LexicalNode[] = [];
  container.getChildren<LayoutItemNode>().forEach((item) => {
    item.getChildren().forEach((c) => blocks.push(c));
  });
  let anchor: LexicalNode = container;
  blocks.forEach((b) => {
    anchor.insertAfter(b);
    anchor = b;
  });
  container.remove();
}

/** Adiciona uma coluna vazia depois de `after` (ou no fim), até o máximo. */
export function $addLayoutColumn(container: LayoutContainerNode, after?: LayoutItemNode | null) {
  const items = container.getChildren<LayoutItemNode>();
  if (items.length >= MAX_LAYOUT_COLUMNS) return null;
  const item = $createLayoutItemNode();
  const p = $createParagraphNode();
  item.append(p);
  if (after) after.insertAfter(item);
  else container.append(item);
  container.setTemplateColumns(equalColumns(items.length + 1));
  p.select();
  return item;
}

/**
 * Remove uma coluna; o conteúdo dela vai para a coluna vizinha. Com uma
 * coluna só, a seção vira blocos normais.
 */
export function $removeLayoutColumn(container: LayoutContainerNode, item: LayoutItemNode) {
  const items = container.getChildren<LayoutItemNode>();
  if (items.length <= 2) {
    item.getChildren().forEach((c) => {
      const keep = items.find((i) => !i.is(item));
      if (c.getTextContentSize() > 0 || c.getType() !== "paragraph") keep?.append(c);
    });
    item.remove();
    $unwrapLayout(container);
    return;
  }
  const neighbor = (item.getPreviousSibling() ?? item.getNextSibling()) as LayoutItemNode | null;
  item.getChildren().forEach((c) => {
    if (c.getTextContentSize() > 0 || c.getType() !== "paragraph") neighbor?.append(c);
  });
  item.remove();
  container.setTemplateColumns(equalColumns(items.length - 1));
  neighbor?.selectEnd();
}

/**
 * Normalização das seções de colunas (registrada pelo LayoutPlugin e usada
 * nos testes). Corrige estrutura quebrada por colar, desfazer ou apagar:
 *  - coluna fora de uma seção vira blocos normais;
 *  - conteúdo solto dentro da seção vai para a coluna vizinha (não some);
 *  - coluna vazia ganha um parágrafo (o cursor sempre tem onde ficar);
 *  - seção com uma coluna só vira blocos normais;
 *  - a proporção acompanha o número de colunas;
 *  - sempre há um parágrafo depois da seção, para sair dela.
 */
export function registerLayoutTransforms(editor: LexicalEditor): () => void {
  return mergeRegister(
    editor.registerNodeTransform(LayoutItemNode, (node) => {
      if (!$isLayoutContainerNode(node.getParent())) {
        node.getChildren().forEach((c) => node.insertBefore(c));
        node.remove();
        return;
      }
      if (node.getChildrenSize() === 0) node.append($createParagraphNode());
    }),
    editor.registerNodeTransform(LayoutContainerNode, (node) => {
      // Nada além de colunas dentro da seção: o que estiver solto entra na coluna
      // anterior (ou na próxima, se for o primeiro).
      for (const child of node.getChildren()) {
        if ($isLayoutItemNode(child)) continue;
        let block: LexicalNode = child;
        // Texto/inline solto precisa de um parágrafo em volta.
        if (!$isElementNode(child) && child.isInline()) {
          const p = $createParagraphNode();
          child.replace(p);
          p.append(child);
          block = p;
        }
        const prev = block.getPreviousSibling();
        const next = block.getNextSibling();
        if ($isLayoutItemNode(prev)) {
          prev.append(block);
        } else if ($isLayoutItemNode(next)) {
          const first = next.getFirstChild();
          if (first) first.insertBefore(block);
          else next.append(block);
        } else {
          const item = $createLayoutItemNode();
          block.replace(item);
          item.append(block);
        }
      }
      const items = node.getChildren().filter($isLayoutItemNode);
      if (items.length === 0) {
        node.remove();
        return;
      }
      if (items.length === 1) {
        $unwrapLayout(node);
        return;
      }
      if (node.getTemplateColumns().split(" ").length !== items.length) {
        node.setTemplateColumns(equalColumns(items.length));
      }
      if (!node.getNextSibling()) node.insertAfter($createParagraphNode());
    }),
  );
}
