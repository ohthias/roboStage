"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, snippetCompletion, type Completion, type CompletionContext } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, undo } from "@codemirror/commands";
import { cpp } from "@codemirror/lang-cpp";
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, hoverTooltip, keymap, lineNumbers } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { API, CONSTANTS, type ApiFn } from "../lib/lang/api";
import type { CompileError } from "../lib/lang/compiler";

const setLines = StateEffect.define<readonly number[]>();
const runningLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects)
      if (e.is(setLines)) {
        const at = [...new Set(e.value)].filter((n) => n >= 1 && n <= tr.state.doc.lines).sort((a, b) => a - b);
        return Decoration.set(at.map((n) => Decoration.line({ class: "cm-running" }).range(tr.state.doc.line(n).from)));
      }
    return deco.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

/* ---------------------------- ajuda ao digitar ---------------------------- */

const signature = (a: ApiFn) => `${a.returns === "void" ? "" : `${a.returns} `}${a.name}(${a.args.map((x) => x.name).join(", ")})`;
const FUNCTIONS: Completion[] = API.map((a) => snippetCompletion(`${a.name}(${a.args.map((x) => `\${${x.name}}`).join(", ")})`, { label: a.name, type: "function", detail: `(${a.args.map((x) => x.name).join(", ")})`, info: a.doc, boost: a.name.startsWith("robo.") ? 2 : 0 }));
const WORDS: Completion[] = [
  ...Object.keys(CONSTANTS).map((label) => ({ label, type: "constant" })),
  ...["int", "float", "bool", "void", "const", "return", "break", "continue", "true", "false"].map((label) => ({ label, type: "keyword" })),
  snippetCompletion("if (${condição}) {\n  ${}\n}", { label: "if", type: "keyword", detail: "se" }),
  snippetCompletion("while (${condição}) {\n  ${}\n}", { label: "while", type: "keyword", detail: "enquanto" }),
  snippetCompletion("for (int ${i} = 0; ${i} < ${10}; ${i}++) {\n  ${}\n}", { label: "for", type: "keyword", detail: "repetir" }),
];

/** funções do robô, palavras do C++ e os nomes que a pessoa já usou no programa */
function complete(ctx: CompletionContext) {
  const word = ctx.matchBefore(/[\w.]+/);
  if (!word && !ctx.explicit) return null;
  const line = ctx.state.doc.lineAt(ctx.pos).text.slice(0, ctx.pos - ctx.state.doc.lineAt(ctx.pos).from);
  if (line.includes("//")) return null;
  const known = new Set([...API.map((a) => a.name), ...WORDS.map((w) => w.label), "robo", "Serial"]);
  const own = new Set(ctx.state.doc.toString().replace(/\/\/.*|"[^"\n]*"/g, "").match(/\b[A-Za-z_]\w{2,}\b/g) ?? []);
  if (word) own.delete(word.text);
  return {
    from: word?.from ?? ctx.pos,
    options: [...FUNCTIONS, ...WORDS, ...[...own].filter((w) => !known.has(w) && !API.some((a) => a.name.split(".").includes(w))).map((label) => ({ label, type: "variable", boost: -1 }))],
    validFor: /^[\w.]*$/,
  };
}

/** explica a função sob o ponteiro */
const help = hoverTooltip((view, pos) => {
  const line = view.state.doc.lineAt(pos);
  for (const m of line.text.matchAll(/[A-Za-z_][\w.]*/g)) {
    const from = line.from + m.index;
    if (pos < from || pos > from + m[0].length) continue;
    const a = API.find((x) => x.name === m[0]);
    if (!a) return null;
    return {
      pos: from,
      end: from + m[0].length,
      above: true,
      create: () => {
        const dom = document.createElement("div");
        dom.className = "cm-api";
        const code = document.createElement("code");
        code.textContent = signature(a);
        const text = document.createElement("p");
        text.textContent = a.doc;
        dom.append(code, text);
        return { dom };
      },
    };
  }
  return null;
});

const PT = {
  Find: "Buscar",
  Replace: "Trocar por",
  next: "próximo",
  previous: "anterior",
  all: "todos",
  "match case": "maiúsculas",
  "by word": "palavra inteira",
  regexp: "expressão",
  replace: "trocar",
  "replace all": "trocar todos",
  close: "fechar",
  "current match": "resultado atual",
  "replaced $ matches": "$ trocas feitas",
  "replaced match on line $": "troca feita na linha $",
  "on line": "na linha",
  "Go to line": "Ir para a linha",
  go: "ir",
  Completions: "Sugestões",
  "Fold line": "Recolher",
  "Unfold line": "Abrir",
  "folded code": "código recolhido",
  unfold: "abrir",
};

/* --------------------------------- tema --------------------------------- */

const faint = (n: number) => `color-mix(in oklab, var(--color-base-content) ${n}%, transparent)`;
const control = { border: "1px solid var(--color-base-300)", borderRadius: "6px", backgroundColor: "var(--color-base-100)", backgroundImage: "none", color: "var(--color-base-content)", fontSize: "12px", padding: "3px 8px" };
// cores do tema do site: valem no claro e no escuro
const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "var(--code-size, 13px)", backgroundColor: "var(--color-base-100)", color: "var(--color-base-content)" },
  ".cm-scroller": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", lineHeight: "1.6" },
  ".cm-gutters": { backgroundColor: "var(--color-base-200)", color: faint(55), border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 6px 0 12px", minWidth: "36px" },
  ".cm-foldGutter .cm-gutterElement": { cursor: "pointer" },
  ".cm-activeLine": { backgroundColor: faint(4) },
  ".cm-activeLineGutter": { backgroundColor: "var(--color-base-300)", color: "var(--color-base-content)" },
  ".cm-content": { caretColor: "var(--color-base-content)", padding: "8px 0" },
  ".cm-cursor": { borderLeftColor: "var(--color-base-content)", borderLeftWidth: "2px" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "color-mix(in oklab, var(--color-info) 30%, transparent) !important" },
  ".cm-selectionMatch": { backgroundColor: "color-mix(in oklab, var(--color-info) 16%, transparent)" },
  ".cm-running": { backgroundColor: "color-mix(in oklab, var(--color-warning) 28%, transparent) !important" },
  ".cm-tooltip": { backgroundColor: "var(--color-base-100)", color: "var(--color-base-content)", border: "1px solid var(--color-base-300)", borderRadius: "8px", boxShadow: "0 8px 24px rgb(0 0 0 / .16)", overflow: "hidden" },
  ".cm-tooltip-autocomplete > ul": { fontFamily: "inherit", fontSize: "12.5px", maxHeight: "15rem" },
  ".cm-tooltip-autocomplete > ul > li": { padding: "4px 10px !important" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--color-primary)", color: "var(--color-primary-content)" },
  ".cm-completionInfo": { maxWidth: "20rem", padding: "8px 10px", fontSize: "12px", lineHeight: "1.5" },
  ".cm-api": { maxWidth: "22rem", padding: "8px 10px", fontSize: "12px", lineHeight: "1.5" },
  ".cm-api code": { fontWeight: "700" },
  ".cm-panels": { backgroundColor: "var(--color-base-200)", color: "var(--color-base-content)", borderColor: "var(--color-base-300) !important" },
  ".cm-search": { fontSize: "12px", padding: "8px 32px 8px 8px !important" },
  ".cm-search label": { fontSize: "12px !important" },
  ".cm-textfield": control,
  ".cm-button": control,
  ".cm-foldPlaceholder": { backgroundColor: "var(--color-base-300)", border: "none", color: "inherit", padding: "0 6px" },
  "&.cm-focused": { outline: "2px solid var(--color-primary)", outlineOffset: "-2px" },
});
const colors = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword, t.modifier], color: "var(--color-primary)", fontWeight: "600" },
    { tag: [t.typeName, t.standard(t.typeName)], color: "var(--color-secondary)", fontWeight: "600" },
    { tag: [t.comment], color: faint(62), fontStyle: "italic" },
    { tag: [t.string], color: "var(--color-success)" },
    { tag: [t.number, t.bool], color: "color-mix(in oklab, var(--color-warning) 60%, var(--color-base-content))" },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], fontWeight: "600" },
  ]),
);

export interface CodeEditorHandle {
  undo: () => void;
  redo: () => void;
  search: () => void;
  /** põe o cursor na linha e a traz para o meio da tela */
  goTo: (line: number, col?: number) => void;
}

export default function CodeEditor({
  value,
  onChange,
  errors,
  lines,
  readOnly = false,
  label,
  fontSize = 13,
  status,
  ref,
}: {
  value: string;
  onChange?: (v: string) => void;
  errors: CompileError[];
  /** linhas em execução: uma por tarefa */
  lines: readonly number[];
  readOnly?: boolean;
  label: string;
  fontSize?: number;
  /** texto à direita na barra de baixo */
  status?: React.ReactNode;
  ref?: Ref<CodeEditorHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  const lock = useRef(new Compartment());
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  useEffect(() => {
    change.current = onChange;
  });

  const goTo = (n: number, col = 1) => {
    const v = view.current;
    if (!v) return;
    const l = v.state.doc.line(Math.max(1, Math.min(v.state.doc.lines, n)));
    v.dispatch({ selection: { anchor: Math.min(l.to, l.from + col - 1) }, effects: EditorView.scrollIntoView(l.from, { y: "center" }) });
    v.focus();
  };
  useImperativeHandle(ref, () => ({
    undo: () => view.current && undo(view.current),
    redo: () => view.current && redo(view.current),
    search: () => view.current && openSearchPanel(view.current),
    goTo,
  }));

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          EditorState.phrases.of(PT),
          lintGutter(),
          lineNumbers(),
          foldGutter(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          highlightSelectionMatches(),
          history(),
          drawSelection(),
          indentOnInput(),
          indentUnit.of("  "),
          bracketMatching(),
          closeBrackets(),
          autocompletion({ override: [complete], icons: false }),
          search({ top: true }),
          help,
          cpp(),
          colors,
          runningLine,
          // Tab recua; Esc e depois Tab sai do editor pelo teclado
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...searchKeymap, ...foldKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ "aria-label": label }),
          lock.current.of(EditorState.readOnly.of(readOnly)),
          theme,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) change.current?.(u.state.doc.toString());
            if (u.docChanged || u.selectionSet) {
              const at = u.state.selection.main.head;
              const l = u.state.doc.lineAt(at);
              setCursor({ line: l.number, col: at - l.from + 1 });
            }
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // o editor é criado uma vez; mudanças de fora entram pelos efeitos abaixo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: lock.current.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  useEffect(() => {
    view.current?.requestMeasure();
  }, [fontSize]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const list = errors
      .filter((e) => e.line >= 1 && e.line <= v.state.doc.lines)
      .map((e) => {
        const l = v.state.doc.line(e.line);
        const from = Math.min(l.to, l.from + Math.max(0, e.col - 1));
        const word = /^\w+/.exec(l.text.slice(from - l.from))?.[0].length ?? 1;
        return { from, to: Math.min(l.to, from + word), severity: "error" as const, message: e.message };
      });
    v.dispatch(setDiagnostics(v.state, list));
  }, [errors, value]);

  useEffect(() => {
    view.current?.dispatch({ effects: setLines.of(lines) });
  }, [lines]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={host} className="min-h-0 flex-1 overflow-hidden" style={{ "--code-size": `${fontSize}px` } as React.CSSProperties} />
      <div className="flex h-7 shrink-0 items-center gap-3 border-t border-base-300 bg-base-200/60 px-3 text-[11px] text-base-content/70">
        <span className="tabular-nums">{`Linha ${cursor.line}, coluna ${cursor.col}`}</span>
        {!readOnly && <span className="hidden xl:inline">Ctrl+Espaço mostra as funções</span>}
        <span className="ml-auto">{status}</span>
      </div>
    </div>
  );
}
