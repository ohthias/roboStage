"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Bold, Eye, Heading2, Italic, PenLine, Quote } from "lucide-react";
import { cn } from "@/components/stage";
import { STORY_LIMITS, countWords } from "../../lib/story-rules";
import { StoryBody } from "../StoryBody";

type Wrap = { before: string; after?: string; line?: boolean; placeholder: string };

const TOOLS: { label: string; icon: ReactNode; wrap: Wrap; shortcut?: string }[] = [
  { label: "Negrito", icon: <Bold size={16} />, wrap: { before: "**", after: "**", placeholder: "texto" }, shortcut: "b" },
  { label: "Itálico", icon: <Italic size={16} />, wrap: { before: "*", after: "*", placeholder: "texto" }, shortcut: "i" },
  { label: "Intertítulo", icon: <Heading2 size={16} />, wrap: { before: "## ", line: true, placeholder: "Intertítulo" } },
  { label: "Citação", icon: <Quote size={16} />, wrap: { before: "> ", line: true, placeholder: "Uma frase que ficou" } },
];

/**
 * Editor de texto do relato: escrita livre com uma barra pequena (negrito,
 * itálico, intertítulo, citação) e pré-visualização. O texto é guardado
 * puro e mostrado pelo `StoryBody`, sem HTML vindo de quem escreve.
 */
export function StoryEditor({
  value,
  onChange,
  error,
  describedBy,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  describedBy?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const chars = value.length;
  const words = countWords(value);
  const short = chars < STORY_LIMITS.bodyMin;

  const apply = (w: Wrap) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = value.slice(s, e) || w.placeholder;
    let next: string;
    let caret: [number, number];
    if (w.line) {
      // Intertítulo e citação valem para a linha inteira (ou as linhas) da seleção.
      const lineStart = value.lastIndexOf("\n", s - 1) + 1;
      const nextBreak = value.indexOf("\n", e);
      const lineEnd = nextBreak === -1 ? value.length : nextBreak;
      const block = value.slice(lineStart, lineEnd) || w.placeholder;
      const insert = block
        .split("\n")
        .map((l) => (l.startsWith(w.before) ? l : `${w.before}${l.replace(/^(>\s?|##\s)/, "")}`))
        .join("\n");
      next = value.slice(0, lineStart) + insert + value.slice(lineEnd);
      caret = [lineStart + w.before.length, lineStart + insert.length];
    } else {
      next = value.slice(0, s) + w.before + selected + (w.after ?? "") + value.slice(e);
      caret = [s + w.before.length, s + w.before.length + selected.length];
    }
    onChange(next.slice(0, STORY_LIMITS.body));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret[0], caret[1]);
    });
  };

  return (
    <div className={cn("overflow-hidden rounded-tl-2xl rounded-br-2xl border bg-base-100", error ? "border-error" : "border-base-300 focus-within:border-base-content")}>
      <div role="toolbar" aria-label="Formatação" aria-controls={id} className="flex flex-wrap items-center gap-1 border-b border-base-300 bg-base-200/50 px-2 py-1.5">
        {TOOLS.map((t) => (
          <button
            key={t.label}
            type="button"
            disabled={preview}
            onClick={() => apply(t.wrap)}
            className="grid size-8 place-items-center rounded-md text-base-content/70 hover:bg-base-300/60 hover:text-base-content disabled:opacity-30"
            title={t.shortcut ? `${t.label} (Ctrl+${t.shortcut.toUpperCase()})` : t.label}
            aria-label={t.label}
          >
            {t.icon}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-base-300" aria-hidden="true" />
        <div className="ml-auto flex rounded-md border border-base-300 bg-base-100 p-0.5 text-xs font-semibold" role="group" aria-label="Modo do editor">
          <button
            type="button"
            aria-pressed={!preview}
            onClick={() => setPreview(false)}
            className={cn("inline-flex items-center gap-1 rounded px-2 py-1", !preview ? "bg-base-content text-base-100" : "text-base-content/60")}
          >
            <PenLine size={13} aria-hidden /> Escrever
          </button>
          <button
            type="button"
            aria-pressed={preview}
            onClick={() => setPreview(true)}
            className={cn("inline-flex items-center gap-1 rounded px-2 py-1", preview ? "bg-base-content text-base-100" : "text-base-content/60")}
          >
            <Eye size={13} aria-hidden /> Pré-visualizar
          </button>
        </div>
      </div>

      {preview ? (
        <div className="min-h-80 px-5 py-6 sm:px-8">
          {value.trim() ? <StoryBody body={value} className="text-base" /> : <p className="text-base-content/50">Nada escrito ainda.</p>}
        </div>
      ) : (
        <textarea
          id={id}
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, STORY_LIMITS.body))}
          onKeyDown={(e) => {
            if (!(e.ctrlKey || e.metaKey)) return;
            const tool = TOOLS.find((t) => t.shortcut === e.key.toLowerCase());
            if (tool) {
              e.preventDefault();
              apply(tool.wrap);
            }
          }}
          rows={16}
          aria-label="História"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          placeholder={"Comece por onde fizer sentido. Um momento, uma pessoa, uma sensação…\n\nDeixe uma linha em branco entre os parágrafos."}
          className="block min-h-80 w-full resize-y bg-transparent px-5 py-5 text-lg leading-8 outline-none placeholder:text-base-content/40 sm:px-8"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300 px-4 py-2 text-xs text-base-content/60">
        <span>
          **negrito** · *itálico* · ## intertítulo · &gt; citação
        </span>
        <span aria-live="polite" className={cn(short && chars > 0 && "font-semibold text-warning")}>
          {words} {words === 1 ? "palavra" : "palavras"} · {chars.toLocaleString("pt-BR")}/{STORY_LIMITS.body.toLocaleString("pt-BR")}
          {short && ` · mínimo ${STORY_LIMITS.bodyMin} caracteres para enviar`}
        </span>
      </div>
    </div>
  );
}
