"use client";

import { useEffect, useRef } from "react";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { cpp } from "@codemirror/lang-cpp";
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, drawSelection, EditorView, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { CompileError } from "../lib/lang/compiler";

const setLine = StateEffect.define<number>();
const runningLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects)
      if (e.is(setLine)) return e.value >= 1 && e.value <= tr.state.doc.lines ? Decoration.set([Decoration.line({ class: "cm-running" }).range(tr.state.doc.line(e.value).from)]) : Decoration.none;
    return deco.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

// cores do tema do site: valem no claro e no escuro
const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "13px", backgroundColor: "var(--color-base-100)", color: "var(--color-base-content)" },
  ".cm-scroller": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", lineHeight: "1.55" },
  ".cm-gutters": { backgroundColor: "var(--color-base-200)", color: "color-mix(in oklab, var(--color-base-content) 50%, transparent)", border: "none" },
  ".cm-activeLineGutter": { backgroundColor: "var(--color-base-300)" },
  ".cm-content": { caretColor: "var(--color-base-content)" },
  ".cm-cursor": { borderLeftColor: "var(--color-base-content)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "color-mix(in oklab, var(--color-info) 30%, transparent) !important" },
  ".cm-running": { backgroundColor: "color-mix(in oklab, var(--color-warning) 28%, transparent)" },
  ".cm-tooltip": { backgroundColor: "var(--color-base-100)", color: "var(--color-base-content)", border: "1px solid var(--color-base-300)" },
  "&.cm-focused": { outline: "2px solid var(--color-primary)", outlineOffset: "-2px" },
});
const colors = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword, t.modifier], color: "var(--color-primary)", fontWeight: "600" },
    { tag: [t.typeName, t.standard(t.typeName)], color: "var(--color-secondary)", fontWeight: "600" },
    { tag: [t.comment], color: "color-mix(in oklab, var(--color-base-content) 58%, transparent)", fontStyle: "italic" },
    { tag: [t.string], color: "var(--color-success)" },
    { tag: [t.number, t.bool], color: "color-mix(in oklab, var(--color-warning) 60%, var(--color-base-content))" },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], fontWeight: "600" },
  ]),
);

export default function CodeEditor({
  value,
  onChange,
  errors,
  line,
  readOnly = false,
  label,
}: {
  value: string;
  onChange?: (v: string) => void;
  errors: CompileError[];
  /** linha em execução; 0 = nenhuma */
  line: number;
  readOnly?: boolean;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  const lock = useRef(new Compartment());
  useEffect(() => {
    change.current = onChange;
  });

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          history(),
          drawSelection(),
          indentOnInput(),
          indentUnit.of("  "),
          bracketMatching(),
          cpp(),
          colors,
          lintGutter(),
          runningLine,
          // Tab recua; Esc e depois Tab sai do editor pelo teclado
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ "aria-label": label }),
          lock.current.of(EditorState.readOnly.of(readOnly)),
          theme,
          EditorView.updateListener.of((u) => {
            if (u.docChanged) change.current?.(u.state.doc.toString());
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
    view.current?.dispatch({ effects: setLine.of(line) });
  }, [line]);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
