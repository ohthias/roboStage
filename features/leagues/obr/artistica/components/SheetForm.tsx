"use client";

import { useId, useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { InlineAlert, ToolBadge, ToolButton, ToolInput, ToolSwitch, cn } from "@robostage/stageui";
import { ToolRange, ToolTextarea } from "@/components/kit";
import Counter from "@/features/leagues/obr/score/components/Counter";
import type { Etapa } from "../lib/rules";
import { OCCURRENCE_PENALTY, SHEETS, cleanPoints, emptyDraft, evaluateSheet, fmtPts, sheetCriteria, type Criterion, type Draft, type SheetId } from "../lib/sheets";

interface SheetFormProps {
  sheet: SheetId;
  etapa: Etapa;
  draft?: Draft;
  onChange: (draft: Draft) => void;
  /** Nomes dos recursos da equipe, no lugar de "Recurso 1", "Recurso 2"… */
  featureNames?: string[];
}

export function criterionLabel(c: Criterion, featureNames?: string[]) {
  const m = /^recurso(\d)$/.exec(c.id);
  const name = m && featureNames?.[Number(m[1]) - 1];
  return name ? `${c.label}: ${name}` : c.label;
}

/** A ficha de avaliação. A mesma para a equipe, o técnico e a organização. */
export default function SheetForm({ sheet, etapa, draft = emptyDraft(), onChange, featureNames }: SheetFormProps) {
  const def = SHEETS[sheet];
  const result = evaluateSheet(sheet, draft);
  const criteria = sheetCriteria(sheet, etapa);
  const scores = criteria.filter((c) => c.kind === "score");
  const others = criteria.filter((c) => c.kind !== "score");
  const row = (c: Criterion) => (
    <CriterionRow
      key={c.id}
      c={c}
      label={criterionLabel(c, featureNames)}
      value={cleanPoints(c, draft.points[c.id])}
      note={draft.notes[c.id] ?? ""}
      onValue={(v) => onChange({ ...draft, points: { ...draft.points, [c.id]: v } })}
      onNote={(v) => onChange({ ...draft, notes: { ...draft.notes, [c.id]: v } })}
    />
  );

  return (
    <div>
      {def.stage && (
        <div className="mb-2 rounded-md border border-base-300 bg-base-200/40 px-3 py-2">
          <ToolSwitch
            label="Durou menos de 1:30 (nota zero)"
            checked={!!draft.belowMinimum}
            onChange={(v) => onChange({ ...draft, belowMinimum: v || undefined })}
          />
        </div>
      )}
      {draft.belowMinimum && def.stage && (
        <InlineAlert type="warning" className="mb-2">
          As notas abaixo ficam registradas, mas esta apresentação vale zero.
        </InlineAlert>
      )}
      <ul className="divide-y divide-base-300">{scores.map(row)}</ul>
      {others.length > 0 && (
        <>
          <p className="mt-3 border-t border-base-300 pt-3 text-[11px] font-semibold uppercase tracking-wider text-base-content/60">
            {def.stage ? `Descontos · −${OCCURRENCE_PENALTY} pontos cada` : "Descontos e extra"}
          </p>
          <ul className="divide-y divide-base-300">{others.map(row)}</ul>
        </>
      )}
      <p className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-base-300 pt-3 text-[13px]" aria-live="polite">
        <span className="text-base-content/60">
          {result.filled} de {result.required} notas
          {result.deduction > 0 && ` · −${result.deduction} de desconto`}
          {result.bonus > 0 && ` · +${result.bonus} de extra`}
        </span>
        <span className="font-mono text-base font-bold tabular-nums">
          {fmtPts(result.total)}
          <span className="text-xs font-semibold text-base-content/60"> / {def.max}</span>
        </span>
      </p>
    </div>
  );
}

function CriterionRow({
  c, label, value, note, onValue, onNote,
}: {
  c: Criterion;
  label: string;
  value: number | null;
  note: string;
  onValue: (v: number | null) => void;
  onNote: (v: string) => void;
}) {
  const id = useId();
  const [noteOpen, setNoteOpen] = useState(false);
  const showNote = noteOpen || !!note;

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-[1_1_15rem]">
          <p id={id} className="text-[13px] font-semibold leading-snug">{label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-base-content/60">{c.help}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {c.kind === "occurrence" ? (
            <Counter label={label} value={value ?? 0} onChange={onValue} />
          ) : c.choices ? (
            <ToolSwitch label={value ? `+${c.max}` : "Não"} checked={!!value} onChange={(v) => onValue(v ? c.max : 0)} />
          ) : (
            <ToolInput
              type="number"
              inputMode="numeric"
              min={0}
              max={c.max ?? undefined}
              className="w-24"
              suffix={c.max !== null && c.kind !== "deduction" ? `/ ${c.max}` : "pts"}
              aria-labelledby={id}
              placeholder="–"
              value={value ?? ""}
              onChange={(e) => onValue(e.target.value === "" ? null : cleanPoints(c, Number(e.target.value)))}
            />
          )}
          <ToolButton
            variant="ghost"
            size="xs"
            icon={<MessageSquarePlus />}
            aria-label={`Anotação: ${label}`}
            aria-expanded={showNote}
            title="Anotar o motivo da nota"
            onClick={() => setNoteOpen((o) => !o)}
          />
        </div>
      </div>
      {c.kind === "score" && !c.choices && (
        <ToolRange
          aria-labelledby={id}
          min={0}
          max={c.max ?? 10}
          value={value ?? 0}
          onChange={(e) => onValue(Number(e.target.value))}
          className={cn("mt-2", value === null && "opacity-40")}
        />
      )}
      {showNote && (
        <ToolTextarea
          className="mt-2"
          rows={2}
          maxLength={500}
          aria-label={`Motivo da nota: ${label}`}
          placeholder="O que justifica esta nota?"
          value={note}
          onChange={(e) => onNote(e.target.value)}
        />
      )}
    </li>
  );
}

/** Situação da ficha em uma etiqueta. */
export function SheetStatus({ sheet, draft }: { sheet: SheetId; draft?: Draft }) {
  const r = evaluateSheet(sheet, draft);
  if (!r.filled && !draft?.belowMinimum) return <ToolBadge>vazia</ToolBadge>;
  return (
    <ToolBadge tone={r.complete ? "success" : "warning"}>
      {fmtPts(r.total)}/{SHEETS[sheet].max}
      {!r.complete && " parcial"}
    </ToolBadge>
  );
}
