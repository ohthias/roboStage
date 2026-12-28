"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Segmented, ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolTextarea } from "@/components/kit";
import type { OutlineMode } from "../../types";
import { OUTLINE_EXAMPLES } from "../../lib/outline";
import { WIDE } from "../bits";

const HELP: Record<OutlineMode, string[]> = {
  flow: ["Uma linha por passo.", "Termine com “?” para perguntar e recue as respostas: “sim: Seguir”.", "“-> Passo” volta para um passo que já existe."],
  map: ["A primeira linha é o assunto.", "Recue com espaços ou Tab para abrir ramos."],
  timeline: ["Uma linha por momento: “Março: Regional”.", "Recue para listar o que entra nele."],
};

/** Escrever e ver o diagrama nascer na folha, linha a linha. */
export function OutlinePanel({ mode, text, onChange }: { mode: OutlineMode; text: string; onChange: (mode: OutlineMode, text: string) => void }) {
  const [value, setValue] = useState(text);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => area.current?.focus(), []);
  // Posição do cursor depois de uma tecla que o painel tratou: aplicada antes da próxima letra.
  const caret = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    if (caret.current) area.current?.setSelectionRange(...caret.current);
    caret.current = null;
  }, [value]);

  const change = (next: string, m = mode) => {
    setValue(next);
    onChange(m, next);
  };

  const tab = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const { selectionStart: a, selectionEnd: b } = el;
    // Tab recua. Esc e depois Tab sai do campo, para quem navega pelo teclado.
    if (e.key === "Tab" && el.dataset.free !== "1") {
      e.preventDefault();
      const from = value.lastIndexOf("\n", a - 1) + 1;
      const block = value.slice(from, b);
      const next = e.shiftKey ? block.replace(/^ {1,2}/gm, "") : block.replace(/^/gm, "  ");
      const shift = next.length - block.length;
      caret.current = [Math.max(from, a + (e.shiftKey ? Math.max(-2, shift) : 2)), b + shift];
      change(value.slice(0, from) + next + value.slice(b));
      return;
    }
    if (e.key === "Escape") {
      e.stopPropagation();
      el.dataset.free = "1";
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && a === b) {
      // A linha nova mantém o recuo; depois de uma pergunta, já recua.
      e.preventDefault();
      const lineStart = value.lastIndexOf("\n", a - 1) + 1;
      const current = value.slice(lineStart, a);
      const indent = /^\s*/.exec(current)![0] + (mode === "flow" && current.trimEnd().endsWith("?") ? "  " : "");
      caret.current = [a + 1 + indent.length, a + 1 + indent.length];
      change(`${value.slice(0, a)}\n${indent}${value.slice(a)}`);
    }
    delete el.dataset.free;
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <Segmented<OutlineMode>
        className={WIDE}
        label="Tipo de diagrama"
        options={[
          { value: "flow", label: "Fluxo" },
          { value: "map", label: "Mapa" },
          { value: "timeline", label: "Linha do tempo" },
        ]}
        value={mode}
        onChange={(m) => change(Object.values(OUTLINE_EXAMPLES).includes(value) ? OUTLINE_EXAMPLES[m] : value, m)}
      />
      <ToolTextarea
        ref={area}
        aria-label="Texto do diagrama"
        value={value}
        maxLength={8000}
        spellCheck={false}
        placeholder={OUTLINE_EXAMPLES[mode]}
        onChange={(e) => change(e.target.value)}
        onKeyDown={tab}
        className="min-h-48 flex-1 resize-none text-[14px] leading-6"
      />
      {!value.trim() && (
        <ToolButton onClick={() => change(OUTLINE_EXAMPLES[mode])} className="self-start">
          Começar pelo exemplo
        </ToolButton>
      )}
      <ul className="space-y-1 text-xs leading-relaxed text-base-content/70">
        {HELP[mode].map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </div>
  );
}
