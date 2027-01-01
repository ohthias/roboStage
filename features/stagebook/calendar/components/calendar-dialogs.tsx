"use client";

import { useState, useTransition } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { IconButton, ToolButton, ToolDialog, ToolInput } from "@robostage/stageui/tool/Tool";
import { InlineAlert } from "@robostage/stageui";
import { cn } from "@robostage/stageui/lib";
import type { ActionResult } from "@/lib/action-result";
import { TagList } from "@/features/stagebook/components/labels/tag-chip";
import { formatDay } from "@/lib/day";
import { createCalendarCategory, deleteCalendarCategory, updateCalendarCategory } from "../engrena-actions";
import { CATEGORY_COLORS, EVENT_TYPES } from "../lib/constants";
import { spanOf } from "../lib/layout";
import { cleanEventRecurrence, describeEventRecurrence } from "../lib/recurrence";
import type { CalendarCategory, CalendarEventClient } from "../types";
import { statusNote, timeLabel } from "./event-parts";

export type SeriesScope = "one" | "following" | "all";

/** Pergunta o alcance ao mudar, mover ou excluir um evento que se repete. */
export function SeriesDialog({ verb, day, busy, onPick, onClose }: { verb: "Mudar" | "Excluir"; day: string; busy?: boolean; onPick: (scope: SeriesScope) => void; onClose: () => void }) {
  const date = formatDay(day, { day: "numeric", month: "long" });
  const options: { scope: SeriesScope; title: string; detail: string }[] = [
    { scope: "one", title: `Só o de ${date}`, detail: "Os outros continuam como estão." },
    { scope: "following", title: "Este e os próximos", detail: `O que aconteceu antes de ${date} não muda.` },
    { scope: "all", title: "Todos", detail: "A série inteira, inclusive o que já passou." },
  ];
  return (
    <ToolDialog open onClose={onClose} size="sm" title={`${verb} evento que se repete`}>
      <ul className="divide-y divide-base-300 pb-2">
        {options.map((o) => (
          <li key={o.scope}>
            <button type="button" disabled={busy} onClick={() => onPick(o.scope)} className="w-full rounded-md px-2 py-3 text-left hover:bg-base-200/70 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60">
              <span className="block text-sm font-semibold">{o.title}</span>
              <span className="block text-[13px] text-base-content/80">{o.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </ToolDialog>
  );
}

/** Evento de outra equipe: dá para ler tudo, não para mudar. */
export function EventDetails({ event, onClose }: { event: CalendarEventClient; onClose: () => void }) {
  const rule = cleanEventRecurrence(event.recurrence);
  const facts: [string, string | null | undefined | false][] = [
    ["Quando", `${formatDay(spanOf(event).from, { weekday: "long", day: "numeric", month: "long" })}, ${timeLabel(event).toLowerCase()}`],
    ["Repete", rule && describeEventRecurrence(rule)],
    ["Local", event.location],
    ["Tipo", EVENT_TYPES.find((t) => t.value === event.type)?.label],
    ["Situação", statusNote(event)],
    ["Descrição", event.description],
  ];
  return (
    <ToolDialog open onClose={onClose} size="sm" title={event.title} description={`${event.teamName ?? "Outra equipe"}. Para editar, troque para o espaço dela.`}>
      <dl className="space-y-3 pb-3 text-sm">
        {facts.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt className="font-semibold">{label}</dt>
                <dd className="whitespace-pre-line text-base-content/85 [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ),
        )}
        {!!event.tags?.length && <TagList tags={event.tags} size="sm" />}
      </dl>
    </ToolDialog>
  );
}

export function CategoriesDialog({ categories, onClose, onChanged }: { categories: CalendarCategory[]; onClose: () => void; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (action: () => Promise<ActionResult<unknown>>, done?: () => void) =>
    start(async () => {
      setError(null);
      const r = await action().catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      done?.();
      onChanged();
    });
  return (
    <ToolDialog open onClose={onClose} size="md" title="Categorias do calendário" description="Um jeito seu de separar eventos do mesmo tipo. A cor da categoria vale no lugar da cor do tipo.">
      <div className="space-y-4 pb-3">
        {error && <InlineAlert type="error">{error}</InlineAlert>}
        {categories.length > 0 && (
          <ul className="divide-y divide-base-300 border-y border-base-300">
            {categories.map((c) => (
              <li key={c.id} className="space-y-2 py-2.5">
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const value = String(new FormData(e.currentTarget).get("nome") ?? "").trim();
                    if (value && value !== c.name) run(() => updateCalendarCategory(c.id, { name: value }));
                  }}
                >
                  <ToolInput name="nome" defaultValue={c.name} maxLength={40} aria-label={`Nome da categoria ${c.name}`} className="flex-1" />
                  <IconButton type="submit" label={`Salvar o nome de ${c.name}`} icon={<Check />} disabled={busy} />
                  <IconButton label={`Excluir ${c.name}`} icon={<Trash2 />} disabled={busy} onClick={() => setRemoving(c.id)} />
                </form>
                <Colors value={c.color} label={`Cor de ${c.name}`} onChange={(hex) => run(() => updateCalendarCategory(c.id, { color: hex }))} />
                {removing === c.id && (
                  <p className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="mr-auto">Os eventos continuam, sem categoria.</span>
                    <ToolButton size="xs" onClick={() => setRemoving(null)}>
                      Cancelar
                    </ToolButton>
                    <ToolButton size="xs" variant="primary" disabled={busy} onClick={() => run(() => deleteCalendarCategory(c.id), () => setRemoving(null))}>
                      Excluir categoria
                    </ToolButton>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) run(() => createCalendarCategory(name, color), () => setName(""));
          }}
        >
          <label htmlFor="nova-categoria" className="block text-sm font-semibold">
            Nova categoria
          </label>
          <div className="flex gap-2">
            <ToolInput id="nova-categoria" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Mentoria" className="flex-1" />
            <ToolButton type="submit" variant="primary" icon={<Plus />} disabled={busy || !name.trim()}>
              Criar
            </ToolButton>
          </div>
          <Colors value={color} label="Cor da nova categoria" onChange={setColor} />
        </form>
      </div>
    </ToolDialog>
  );
}

function Colors({ value, label, onChange }: { value: string; label: string; onChange: (hex: string) => void }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label={label}>
      {CATEGORY_COLORS.map((hex, i) => (
        <button
          key={hex}
          type="button"
          aria-label={`Cor ${i + 1}`}
          aria-pressed={value.toLowerCase() === hex}
          onClick={() => onChange(hex)}
          className={cn("size-6 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary", value.toLowerCase() === hex && "ring-2 ring-base-content ring-offset-2 ring-offset-base-100")}
          style={{ backgroundColor: hex }}
        />
      ))}
    </div>
  );
}
