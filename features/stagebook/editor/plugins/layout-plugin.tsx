"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $findMatchingParent, mergeRegister } from "@lexical/utils";
import {
  $createParagraphNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $createNodeSelection,
  $getSelection,
  $isDecoratorNode,
  $isElementNode,
  $setSelection,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_LOW,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  type LexicalEditor,
  type LexicalNode,
  type RangeSelection,
} from "lexical";
import { Columns2, Columns3, Columns4, Minus, Plus, Rows3, Trash2 } from "lucide-react";
import {
  $addLayoutColumn,
  $isLayoutContainerNode,
  $isLayoutItemNode,
  $removeLayoutColumn,
  $setLayoutColumns,
  MAX_LAYOUT_COLUMNS,
  type LayoutColumns,
  $unwrapLayout,
  LAYOUT_PRESETS,
  LayoutContainerNode,
  registerLayoutTransforms,
} from "../nodes/layout-nodes";

/** Põe o cursor no bloco vizinho; imagem/embed (decorator) fica selecionado inteiro. */
function selectSibling(node: LexicalNode, edge: "start" | "end") {
  if ($isElementNode(node)) {
    if (edge === "start") node.selectStart();
    else node.selectEnd();
  } else if ($isDecoratorNode(node)) {
    const ns = $createNodeSelection();
    ns.add(node.getKey());
    $setSelection(ns);
  } else if (edge === "start") {
    node.selectPrevious();
  } else {
    node.selectNext();
  }
}

/** O cursor está no começo do bloco (primeiro texto, posição 0)? */
function atBlockStart(node: LexicalNode, block: LexicalNode) {
  if (node.is(block)) return true;
  let cur: LexicalNode | null = node;
  while (cur && !cur.is(block)) {
    if (cur.getPreviousSibling()) return false;
    cur = cur.getParent();
  }
  return true;
}

/** O cursor está no fim do bloco (último texto, última posição)? */
function atBlockEnd(sel: RangeSelection, block: LexicalNode) {
  const node = sel.anchor.getNode();
  if ($isTextNode(node) && sel.anchor.offset < node.getTextContentSize()) return false;
  if ($isElementNode(node) && !node.is(block) && sel.anchor.offset < node.getChildrenSize()) return false;
  if (node.is(block)) return $isElementNode(block) ? sel.anchor.offset >= block.getChildrenSize() : true;
  let cur: LexicalNode | null = node;
  while (cur && !cur.is(block)) {
    if (cur.getNextSibling()) return false;
    cur = cur.getParent();
  }
  return true;
}

type Info = {
  key: string;
  rect: DOMRect;
  template: string;
  columns: LayoutColumns;
  itemKey: string | null;
};

/** Mini ícone que mostra a proporção das colunas. */
function Ratio({ value }: { value: string }) {
  const parts = value.split(" ").map((p) => parseFloat(p));
  const total = parts.reduce((a, b) => a + b, 0);
  return (
    <span className="flex h-3.5 w-8 gap-0.5">
      {parts.map((p, i) => (
        <span
          key={i}
          className="rounded-[2px] bg-current opacity-60"
          style={{ width: `${(p / total) * 100}%` }}
        />
      ))}
    </span>
  );
}

/**
 * ↑ no começo da 1ª linha de uma coluna vai para o bloco acima da seção (e
 * cria um, se a seção for o primeiro bloco da página); ↓ no fim da última
 * linha vai para o bloco abaixo. Sem isso o cursor ficava preso nas colunas.
 */
export function registerLayoutKeyboard(editor: LexicalEditor) {
  return mergeRegister(
    editor.registerCommand(
      KEY_ARROW_UP_COMMAND,
      (event) => {
        const sel = $getSelection();
        if (!$isRangeSelection(sel) || !sel.isCollapsed()) return false;
        const item = $findMatchingParent(sel.anchor.getNode(), $isLayoutItemNode);
        const container = item?.getParent();
        if (!item || !$isLayoutContainerNode(container)) return false;
        const first = item.getFirstChild();
        const block = $findMatchingParent(sel.anchor.getNode(), (n) => n.getParent()?.is(item) ?? false);
        if (
          !first ||
          !block?.is(first) ||
          sel.anchor.offset !== 0 ||
          !atBlockStart(sel.anchor.getNode(), first)
        )
          return false;
        event?.preventDefault();
        let prev = container.getPreviousSibling();
        if (!prev) {
          prev = $createParagraphNode();
          container.insertBefore(prev);
        }
        selectSibling(prev, "end");
        return true;
      },
      COMMAND_PRIORITY_LOW,
    ),
    editor.registerCommand(
      KEY_ARROW_DOWN_COMMAND,
      (event) => {
        const sel = $getSelection();
        if (!$isRangeSelection(sel) || !sel.isCollapsed()) return false;
        const item = $findMatchingParent(sel.anchor.getNode(), $isLayoutItemNode);
        const container = item?.getParent();
        if (!item || !$isLayoutContainerNode(container)) return false;
        const last = item.getLastChild();
        const block = $findMatchingParent(sel.anchor.getNode(), (n) => n.getParent()?.is(item) ?? false);
        if (!last || !block?.is(last) || !atBlockEnd(sel, last)) return false;
        event?.preventDefault();
        let next = container.getNextSibling();
        if (!next) {
          next = $createParagraphNode();
          container.insertAfter(next);
        }
        selectSibling(next, "start");
        return true;
      },
      COMMAND_PRIORITY_LOW,
    ),
  );
}

export function LayoutPlugin() {
  const [editor] = useLexicalComposerContext();
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [caretKey, setCaretKey] = useState<string | null>(null);
  const [caretItemKey, setCaretItemKey] = useState<string | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---------- normalização da estrutura ---------- */
  useEffect(() => registerLayoutTransforms(editor), [editor]);

  /* ---------- sair da seção com as setas ---------- */
  useEffect(() => registerLayoutKeyboard(editor), [editor]);

  /* ---------- qual seção mostra a barra ---------- */
  useEffect(() => {
    const root = editor.getRootElement();
    if (!root) return;
    const onMove = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const el = t.closest<HTMLElement>("[data-layout-container]");
      if (el && root.contains(el)) {
        if (hideTimer.current) clearTimeout(hideTimer.current);
        let key: string | null = null;
        editor.read(() => {
          key = $getNearestNodeFromDOMNode(el)?.getKey() ?? null;
        });
        setHoverKey(key);
      } else if (!t.closest("[data-layout-bar]")) {
        if (hideTimer.current) clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setHoverKey(null), 250);
      }
    };
    root.addEventListener("mousemove", onMove);
    return () => {
      root.removeEventListener("mousemove", onMove);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [editor]);

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            const c = $findMatchingParent(sel.anchor.getNode(), $isLayoutContainerNode);
            setCaretKey(c ? c.getKey() : null);
            const item = $findMatchingParent(sel.anchor.getNode(), $isLayoutItemNode);
            setCaretItemKey(c && item ? item.getKey() : null);
          } else {
            setCaretKey(null);
            setCaretItemKey(null);
          }
        });
      }),
    [editor],
  );

  const activeKey = hoverKey ?? caretKey;

  const measure = useCallback(() => {
    if (!activeKey) return setInfo(null);
    const el = editor.getElementByKey(activeKey);
    if (!el) return setInfo(null);
    let template = "";
    let columns: LayoutColumns = 2;
    let itemKey: string | null = null;
    editor.read(() => {
      const n = $getNodeByKey(activeKey);
      if (n && $isLayoutContainerNode(n)) {
        template = n.getTemplateColumns();
        columns = Math.min(MAX_LAYOUT_COLUMNS, Math.max(2, n.getChildrenSize())) as LayoutColumns;
        const item = caretItemKey ? $getNodeByKey(caretItemKey) : null;
        if (item && item.getParent()?.is(n)) itemKey = caretItemKey;
      }
    });
    if (!template) return setInfo(null);
    setInfo({
      key: activeKey,
      rect: el.getBoundingClientRect(),
      template,
      columns,
      itemKey,
    });
  }, [editor, activeKey, caretItemKey]);

  useEffect(() => {
    // Primeira medida no próximo quadro (o DOM da seção já existe).
    let frameId: number | null = requestAnimationFrame(() => {
      frameId = null;
      measure();
    });

    const on = () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }

      frameId = requestAnimationFrame(() => {
        frameId = null;
        measure();
      });
    };

    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);

    const unregister = editor.registerUpdateListener(on);

    return () => {
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);

      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }

      if (typeof unregister === "function") {
        unregister();
      }
    };
  }, [editor, measure]);

  if (!info || typeof document === "undefined") return null;
  if (info.rect.bottom < 0 || info.rect.top > window.innerHeight) return null;

  const act = (fn: (c: LayoutContainerNode) => void) =>
    editor.update(() => {
      const n = $getNodeByKey(info.key);
      if ($isLayoutContainerNode(n)) fn(n);
    });

  const top = info.rect.top - 40 < 8 ? info.rect.top + 6 : info.rect.top - 40;
  const btn = (active: boolean) =>
    `btn btn-ghost btn-xs h-8 min-h-8 gap-1 px-2 font-normal ${active ? "bg-primary/15 text-primary" : ""}`;

  return createPortal(
    <div
      data-layout-bar
      role="toolbar"
      aria-label="Seção de colunas"
      className="fixed z-[55] flex items-center gap-0.5 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg"
      style={{ top, left: Math.max(8, info.rect.left) }}
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={() => {
        if (hideTimer.current) clearTimeout(hideTimer.current);
        setHoverKey(info.key);
      }}
      onMouseLeave={() => setHoverKey(null)}
    >
      {([2, 3, 4] as const).map((n) => {
        const Icon = n === 2 ? Columns2 : n === 3 ? Columns3 : Columns4;
        return (
          <button
            key={n}
            type="button"
            className={btn(info.columns === n)}
            title={`${n} colunas`}
            aria-pressed={info.columns === n}
            onClick={() => act((c) => $setLayoutColumns(c, n))}
          >
            <Icon size={15} /> {n}
          </button>
        );
      })}
      <span className="mx-1 h-5 w-px bg-base-300" />
      <button
        type="button"
        className={btn(false)}
        title="Adicionar coluna ao lado"
        disabled={info.columns >= MAX_LAYOUT_COLUMNS}
        onClick={() =>
          act((c) => {
            const item = info.itemKey ? $getNodeByKey(info.itemKey) : null;
            $addLayoutColumn(c, $isLayoutItemNode(item) ? item : null);
          })
        }
      >
        <Plus size={15} /> Coluna
      </button>
      {info.itemKey && (
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square h-8 min-h-8 w-8"
          title="Remover esta coluna (o conteúdo vai para a vizinha)"
          aria-label="Remover esta coluna"
          onClick={() =>
            act((c) => {
              const item = info.itemKey ? $getNodeByKey(info.itemKey) : null;
              if ($isLayoutItemNode(item)) $removeLayoutColumn(c, item);
            })
          }
        >
          <Minus size={15} />
        </button>
      )}
      <span className="mx-1 h-5 w-px bg-base-300" />
      {LAYOUT_PRESETS[info.columns].map((p) => (
        <button
          key={p.value}
          type="button"
          title={`Proporção ${p.label}`}
          aria-label={`Proporção ${p.label}`}
          aria-pressed={info.template === p.value}
          className={btn(info.template === p.value)}
          onClick={() => act((c) => c.setTemplateColumns(p.value))}
        >
          <Ratio value={p.value} />
        </button>
      ))}
      <span className="mx-1 h-5 w-px bg-base-300" />
      <button
        type="button"
        className={btn(false)}
        title="Desfazer colunas"
        onClick={() => act($unwrapLayout)}
      >
        <Rows3 size={15} /> Desfazer
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square h-8 min-h-8 w-8 text-error hover:bg-error/10"
        title="Excluir seção"
        aria-label="Excluir seção"
        onClick={() => act((c) => c.remove())}
      >
        <Trash2 size={15} />
      </button>
    </div>,
    document.body,
  );
}
