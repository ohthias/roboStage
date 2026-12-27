"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolInput } from "@robostage/stageui";
import { ToolRadio, ToolSelectBox, ToolTextarea } from "@/components/kit";
import { MAX_OPTIONS, MIN_OPTIONS, questionProblem, type QuestionInput } from "../lib/exam-core";
import { LETTERS, Labeled } from "./ui";

export const THEMES = ["Robótica", "Programação", "Matemática", "Ciências", "Linguagens", "Regras", "Segurança"];
export const LEVELS = [
  { id: "facil", label: "Fácil" },
  { id: "medio", label: "Médio" },
  { id: "dificil", label: "Difícil" },
] as const;
export const EMPTY_QUESTION: QuestionInput = { theme: "Robótica", difficulty: "medio", statement: "", options: ["", "", "", "", ""], correct: 0, explanation: "" };

/** Escrever ou corrigir uma questão. `extra` recebe o que só existe no banco (pasta). */
export default function QuestionForm({ initial, onSave, onCancel, saveLabel = "Salvar questão", busy, extra }: { initial: QuestionInput; onSave: (q: QuestionInput) => void; onCancel: () => void; saveLabel?: string; busy?: boolean; extra?: React.ReactNode }) {
  const [q, setQ] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const uid = useId();
  const set = (p: Partial<QuestionInput>) => setQ((c) => ({ ...c, ...p }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const clean = { ...q, statement: q.statement.trim(), options: q.options.map((o) => o.trim()) };
        const p = questionProblem(clean);
        setProblem(p);
        if (!p) onSave(clean);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Labeled label="Tema">
          <ToolInput className="w-full" list={`${uid}-themes`} maxLength={40} required value={q.theme} onChange={(e) => set({ theme: e.target.value })} />
          <datalist id={`${uid}-themes`}>
            {THEMES.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Labeled>
        <Labeled label="Dificuldade">
          <ToolSelectBox className="w-full" value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as QuestionInput["difficulty"] })}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </ToolSelectBox>
        </Labeled>
      </div>
      <Labeled label="Enunciado">
        <ToolTextarea className="w-full" rows={4} maxLength={3000} value={q.statement} onChange={(e) => set({ statement: e.target.value })} />
      </Labeled>
      <details open={!!q.code}>
        <summary className="cursor-pointer text-xs font-semibold text-base-content/75">Código ou dados abaixo do enunciado (opcional)</summary>
        <ToolTextarea aria-label="Código ou dados" className="mt-2 w-full font-mono text-sm" rows={4} maxLength={3000} spellCheck={false} value={q.code ?? ""} onChange={(e) => set({ code: e.target.value || undefined })} />
      </details>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-semibold text-base-content/75">Alternativas. Marque a certa.</legend>
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <ToolRadio name={`${uid}-correct`} checked={q.correct === i} onChange={() => set({ correct: i })} aria-label={`A alternativa ${LETTERS[i]} é a certa`} />
            <span aria-hidden className="w-4 font-mono text-sm font-bold">
              {LETTERS[i]}
            </span>
            <ToolInput className="min-w-0 flex-1" maxLength={500} value={o} aria-label={`Alternativa ${LETTERS[i]}`} onChange={(e) => set({ options: q.options.map((x, j) => (j === i ? e.target.value : x)) })} />
            <IconButton
              type="button"
              variant="ghost"
              label={`Remover alternativa ${LETTERS[i]}`}
              icon={<X />}
              disabled={q.options.length <= MIN_OPTIONS}
              onClick={() => set({ options: q.options.filter((_, j) => j !== i), correct: q.correct === i ? -1 : q.correct > i ? q.correct - 1 : q.correct })}
            />
          </div>
        ))}
        {q.options.length < MAX_OPTIONS && (
          <ToolButton type="button" size="xs" variant="ghost" icon={<Plus />} onClick={() => set({ options: [...q.options, ""] })}>
            Alternativa
          </ToolButton>
        )}
      </fieldset>
      <Labeled label="Explicação" hint="Aparece na correção, junto com o gabarito.">
        <ToolTextarea className="w-full" rows={3} maxLength={2000} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} />
      </Labeled>
      {extra}
      {problem && <InlineAlert type="warning">Não dá para salvar: {problem}.</InlineAlert>}
      <div className="flex justify-end gap-2">
        <ToolButton type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </ToolButton>
        <ToolButton type="submit" variant="primary" disabled={busy}>
          {saveLabel}
        </ToolButton>
      </div>
    </form>
  );
}
