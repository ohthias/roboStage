"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { IconButton, ToolButton } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";
import { TagList } from "@/features/stagebook/components/labels/tag-chip";
import { addDays, formatDay } from "@/lib/day";
import { onDay, type Item } from "../lib/layout";
import type { CalendarEventClient } from "../types";
import { DeadlineLink, EventIcon, EventMarks, eventName, statusNote, timeLabel } from "./event-parts";
import type { EventHandlers } from "./month-grid";

/** Uma linha de evento: painel do dia e lista. */
export function EventRow({ event, colorFor, canEdit, onOpen, highlight }: EventHandlers & { event: CalendarEventClient; highlight?: boolean }) {
  const editable = canEdit(event);
  const note = statusNote(event);
  return (
    <button
      type="button"
      aria-label={eventName(event, editable)}
      onClick={() => onOpen(event)}
      className={cn("flex w-full items-start gap-3 rounded-md px-2 py-2 text-left hover:bg-base-200/70 focus-visible:outline-2 focus-visible:outline-primary", highlight && "bg-base-200/70")}
    >
      <span className="mt-0.5 w-1 shrink-0 self-stretch rounded-full" style={{ backgroundColor: colorFor(event) }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className={cn("flex items-center gap-1.5 text-sm font-semibold", event.status === "cancelado" && "line-through")}>
          <EventIcon event={event} size={15} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{event.title}</span>
          <EventMarks event={event} editable={editable} />
        </span>
        <span className="block text-[13px] text-base-content/80">{[timeLabel(event), note, event.location, event.teamName].filter(Boolean).join(", ")}</span>
        {((event.tags?.length ?? 0) > 0 || event.milestone) && (
          <span className="mt-1 flex flex-wrap items-center gap-1">
            {event.milestone && <MilestoneChip milestone={event.milestone} size="xs" showDate={false} />}
            <TagList tags={event.tags ?? []} />
          </span>
        )}
      </span>
    </button>
  );
}

function DayItems({ items, ...handlers }: EventHandlers & { items: Item[] }) {
  return (
    <ul className="space-y-0.5">
      {items.map((i) => (
        <li key={i.key}>{i.event ? <EventRow event={i.event} {...handlers} /> : <DeadlineRow item={i} />}</li>
      ))}
    </ul>
  );
}
const DeadlineRow = ({ item }: { item: Item }) => (
  <div className="px-2 py-1">
    <DeadlineLink deadline={item.deadline!} className="py-1 text-[13px]" />
    {item.deadline!.context && <p className="mt-0.5 text-xs text-base-content/75">{item.deadline!.context}</p>}
  </div>
);

export function DayPanel({ day, today, items, onCreate, onClose, className, ...handlers }: EventHandlers & { day: string; today: string; items: Item[]; onCreate: () => void; onClose: () => void; className?: string }) {
  const mine = onDay(items, day);
  return (
    <aside className={cn("w-full shrink-0 rounded-xl border border-base-300 bg-base-100 lg:w-80", className)} aria-labelledby="calendar-day-title">
      <div className="flex items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
        <h2 id="calendar-day-title" className="text-base font-bold leading-tight first-letter:uppercase">
          {day === today ? "Hoje, " : ""}
          {formatDay(day, { weekday: day === today ? undefined : "long", day: "numeric", month: "long" })}
        </h2>
        <IconButton label="Fechar o painel do dia" icon={<X />} onClick={onClose} className="max-sm:hidden" />
      </div>
      <div className="p-2">
        {mine.length ? <DayItems items={mine} {...handlers} /> : <p className="px-2 py-3 text-sm text-base-content/80">Nada marcado neste dia.</p>}
        <ToolButton size="sm" variant="ghost" icon={<Plus />} onClick={onCreate} className="mt-1">
          Novo evento
        </ToolButton>
      </div>
    </aside>
  );
}

/** Lista do mês, dia a dia. No mês atual começa em hoje; o que passou abre num botão. */
export function AgendaList({ items, from, to, today, onCreate, ...handlers }: EventHandlers & { items: Item[]; from: string; to: string; today: string; onCreate: () => void }) {
  const [past, setPast] = useState(false);
  const current = from <= today && today <= to;
  const begin = current && !past ? today : from;
  const days: { day: string; items: Item[] }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    // Evento de vários dias entra uma vez: no começo, ou no primeiro dia à vista.
    const list = items.filter((i) => (i.from === d && i.to >= begin) || (d === begin && i.from < d && i.to >= d));
    if (d >= begin && list.length) days.push({ day: d, items: list });
  }
  const before = current ? items.filter((i) => i.to < today && i.to >= from).length : 0;
  return (
    <div>
      {before > 0 && (
        <ToolButton size="sm" variant="ghost" onClick={() => setPast((v) => !v)} aria-expanded={past} className="mb-2">
          {past ? "Esconder o que já passou" : `Mostrar o que já passou (${before})`}
        </ToolButton>
      )}
      {days.length === 0 ? (
        <div className="border-y border-base-300 py-8">
          <p className="text-sm text-base-content/80">Nada {current ? "daqui até o fim do mês" : "marcado neste mês"}.</p>
          <ToolButton className="mt-3" icon={<Plus />} onClick={onCreate}>
            Novo evento
          </ToolButton>
        </div>
      ) : (
        <div className="divide-y divide-base-300 border-y border-base-300">
          {days.map(({ day, items: list }) => (
            <section key={day} className="grid gap-x-6 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]" aria-label={formatDay(day, { weekday: "long", day: "numeric", month: "long" })}>
              <h3 className={cn("px-2 pt-2 text-sm font-bold first-letter:uppercase sm:px-0", day === today && "text-primary")}>
                {day === today ? "Hoje, " : ""}
                {formatDay(day, { weekday: day === today ? undefined : "short", day: "numeric", month: "short" }).replace(/\./g, "")}
              </h3>
              <DayItems items={list} {...handlers} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

