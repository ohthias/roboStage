"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@robostage/stageui/lib";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolTextarea } from "@/components/kit";
import type { OutlineMode } from "../../types";
import { OUTLINE_EXAMPLES } from "../../lib/outline";

const MODES: { id: OutlineMode; label: string; d: string }[] = [
  { id: "flow", label: "Fluxo", d: "M8 2.5h8v4H8zM12 6.5v2.5M12 9l4 3.5-4 3.5-4-3.5zM12 16v2M8 18h8v3.5H8z" },
  { id: "map", label: "Mapa", d: "M9 9.5h6v5H9zM15 11c3 0 2-5 5-5M15 13c3 0 2 5 5 5M9 11C6 11 7 6 4 6M9 13c-3 0-2 5-5 5" },
  { id: "timeline", label: "Tempo", d: "M2 12h20M6 9v6M12 9v6M18 9v6M3.5 5h5M9.5 19h5M15.5 5h5" },
  { id: "tree", label: "Árvore", d: "M8.5 3h7v4h-7zM12 7v4M5 15v-4h14v4M2 15h6v4H2zM16 15h6v4h-6z" },
  { id: "cycle", label: "Ciclo", d: "M5.5 9A7.5 7.5 0 0 1 18.5 8M19 4v4.5h-4.5M18.5 15A7.5 7.5 0 0 1 5.5 16M5 20v-4.5h4.5" },
  { id: "columns", label: "Colunas", d: "M3 4h5v16H3zM9.5 4h5v11h-5zM16 4h5v7h-5zM3 8h5M9.5 8h5" },
  { id: "stairs", label: "Escada", d: "M2.5 20.5v-5h5v-4.5h5V6.5h5V3h4v17.5z" },
  { id: "fish", label: "Causas", d: "M2 12h15M17 9h5v6h-5zM5 5l3.5 7M11 5l3.5 7M5 19l3.5-7M11 19l3.5-7" },
];

const HELP: Record<OutlineMode, string[]> = {
  flow: ["Uma linha por passo.", "Termine com “?” para perguntar e recue as respostas: “sim: Seguir”.", "“-> Passo” volta para um passo que já existe."],
  map: ["A primeira linha é o assunto.", "Recue com espaços ou Tab para abrir ramos."],
  timeline: ["Uma linha por momento: “Março: Regional”.", "Recue para listar o que entra nele."],
  tree: ["A primeira linha é a raiz.", "Recue para abrir os galhos. “Capitã: Ana” escreve em duas linhas."],
  cycle: ["A primeira linha é o nome do ciclo.", "As recuadas são as etapas, na ordem em que giram."],
  columns: ["Sem recuo é uma coluna.", "Recuado é um cartão dentro dela."],
  stairs: ["Uma linha por degrau, do mais baixo ao mais alto: “Base: Robô anda reto”."],
  fish: ["A primeira linha é o problema.", "Recue as causas e, dentro delas, os detalhes."],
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
      <div role="group" aria-label="Tipo de diagrama" className="grid grid-cols-4 gap-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            // Exemplo intocado troca de exemplo; texto da pessoa muda só de desenho.
            onClick={() => change(Object.values(OUTLINE_EXAMPLES).includes(value) ? OUTLINE_EXAMPLES[m.id] : value, m.id)}
            className={cn("flex flex-col items-center gap-0.5 rounded-md py-1.5 text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-primary", mode === m.id ? "bg-primary/10 font-semibold text-primary" : "text-base-content/80 hover:bg-base-content/[0.06]")}
          >
            <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" className="size-6">
              <path d={m.d} />
            </svg>
            {m.label}
          </button>
        ))}
      </div>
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
