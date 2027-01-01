"use client";

import { useId, useState, type ReactNode } from "react";
import { Check, Plus, X } from "lucide-react";
import { IconButton, ToolButton, ToolInput, cn, kit } from "@robostage/stageui";
import { MILESTONE_CRITERIA_LIMITS } from "@/features/stagebook/types/labels";
import { LabelColorPicker } from "./color-picker";
import { MilestoneChip } from "./milestone-chip";
import { TagChip } from "./tag-chip";

/** Os mesmos limites das actions. */
const LIMITS = { tag: 40, milestone: 100, description: 1000 } as const;
export const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Campo com rótulo em cima, dica embaixo e contador opcional. */
function Field({
  label,
  hint,
  optional,
  count,
  max,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  optional?: boolean;
  count?: number;
  max?: number;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const near = count != null && max != null && count > max * 0.85;
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-bold text-base-content/80">
          {label}
          {optional ? (
            <span className="ml-1 font-normal text-base-content/75">(opcional)</span>
          ) : (
            <span className="ml-0.5 text-error" aria-hidden>
              *
            </span>
          )}
        </label>
        {count != null && max != null && (
          <span className={cn("text-xs tabular-nums", near ? "text-warning" : "text-base-content/75")}>
            {count}/{max}
          </span>
        )}
      </div>
      {children(id)}
      {hint && <p className="text-xs leading-4 text-base-content/75">{hint}</p>}
    </div>
  );
}

export type LabelDraft = { name: string; color: string | null; dueAt: string; description: string; criteria: { id?: string; text: string }[] };
export const EMPTY_LABEL: LabelDraft = { name: "", color: null, dueAt: "", description: "", criteria: [] };

export function LabelForm({
  kind,
  initial,
  submitLabel,
  existingNames,
  onSubmit,
  onCancel,
}: {
  kind: "tags" | "milestones";
  initial: LabelDraft;
  submitLabel: string;
  /** Nomes já usados (normalizados), para avisar sobre repetição. */
  existingNames: Set<string>;
  /** `reset` limpa o formulário: chame só depois de salvar, para um erro não apagar o que foi escrito. */
  onSubmit: (draft: LabelDraft, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const isTag = kind === "tags";
  const creating = initial.name === "";
  const max = isTag ? LIMITS.tag : LIMITS.milestone;
  const name = draft.name.trim();
  const duplicate = name !== "" && norm(name) !== norm(initial.name.trim()) && existingNames.has(norm(name));
  const set = (patch: Partial<LabelDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name || duplicate) return;
        onSubmit({ ...draft, criteria: draft.criteria.filter((c) => c.text.trim()) }, () => setDraft(EMPTY_LABEL));
      }}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_11rem]">
        <Field
          label="Nome"
          count={draft.name.length}
          max={max}
          hint={
            duplicate ? (
              <span className="text-error">Já existe {isTag ? "uma tag" : "uma meta"} com esse nome.</span>
            ) : isTag ? (
              "Curto e no singular: “garra”, “autônomo”, “pitch”."
            ) : (
              "Um resultado que dá para conferir: “Robô v2 pronto”, “Regional de março”."
            )
          }
        >
          {(id) => (
            <ToolInput
              id={id}
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={max}
              placeholder={isTag ? "Ex.: sensor de cor" : "Ex.: Regional de março"}
              aria-invalid={duplicate}
              className={cn("h-9", duplicate && "border-error")}
              autoComplete="off"
            />
          )}
        </Field>
        {!isTag && (
          <Field label="Prazo" optional hint="Passou da data, a meta fica marcada como atrasada.">
            {(id) => <ToolInput id={id} type="date" value={draft.dueAt} onChange={(e) => set({ dueAt: e.target.value })} className="h-9" />}
          </Field>
        )}
      </div>

      {!isTag && (
        <Field
          label="Descrição"
          optional
          count={draft.description.length}
          max={LIMITS.description}
          hint="Para que serve a meta."
        >
          {(id) => (
            <textarea
              id={id}
              rows={2}
              value={draft.description}
              maxLength={LIMITS.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="Ex.: robô fazendo as 5 missões principais em menos de 2:00, três rounds seguidos."
              className={cn(kit.field, "w-full resize-y py-2 leading-5")}
            />
          )}
        </Field>
      )}

      {!isTag && (
        <fieldset className="space-y-1.5">
          <legend className="text-[13px] font-bold">
            Critérios de conclusão <span className="font-normal text-base-content/75">(opcional)</span>
          </legend>
          {draft.criteria.map((c, i) => (
            <div key={c.id ?? `novo-${i}`} className="flex items-center gap-1.5">
              <ToolInput
                value={c.text}
                maxLength={MILESTONE_CRITERIA_LIMITS.text}
                autoFocus={!c.id && c.text === "" && i === draft.criteria.length - 1}
                placeholder="Ex.: 8 de 10 coletas em cinco rounds"
                aria-label={`Critério ${i + 1}`}
                onChange={(e) => set({ criteria: draft.criteria.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (c.text.trim() && draft.criteria.length < MILESTONE_CRITERIA_LIMITS.items) set({ criteria: [...draft.criteria, { text: "" }] });
                }}
                className="flex-1"
              />
              <IconButton label={`Tirar o critério ${i + 1}`} icon={<X />} onClick={() => set({ criteria: draft.criteria.filter((_, j) => j !== i) })} />
            </div>
          ))}
          {draft.criteria.length < MILESTONE_CRITERIA_LIMITS.items && (
            <ToolButton size="xs" variant="ghost" icon={<Plus />} onClick={() => set({ criteria: [...draft.criteria, { text: "" }] })}>
              Adicionar critério
            </ToolButton>
          )}
          <p className="text-xs text-base-content/75">O que precisa ser verdade para a meta estar cumprida. O que já foi marcado continua marcado.</p>
        </fieldset>
      )}

      <Field
        label="Cor"
        optional
        hint={draft.color ? "Cor escolhida por você." : "Sem escolha, a cor é gerada pelo nome e fica sempre a mesma."}
      >
        {() => (
          <LabelColorPicker
            compact
            value={draft.color}
            onChange={(hex) => set({ color: hex })}
            onReset={draft.color ? () => set({ color: null }) : undefined}
          />
        )}
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-3">
        <div className="flex min-w-0 items-center gap-2 text-[12px] text-base-content/75">
          <span className="font-semibold">Prévia:</span>
          {name ? (
            isTag ? (
              <TagChip tag={{ name, color: draft.color }} />
            ) : (
              <MilestoneChip milestone={{ name, color: draft.color, dueAt: draft.dueAt || null }} />
            )
          ) : (
            <span className="italic text-base-content/75">digite um nome</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onCancel && <ToolButton onClick={onCancel}>Cancelar</ToolButton>}
          <ToolButton type="submit" variant="primary" icon={creating ? <Plus /> : <Check />} disabled={!name || duplicate}>
            {submitLabel}
          </ToolButton>
        </div>
      </div>
    </form>
  );
}

