"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import { cn } from "@robostage/stageui/lib";
import { addDays, daysBetween, formatDay, formatTime, monthOf } from "@/lib/day";
import { fitRow, onDay, placeRow, type Item, type Segment } from "../lib/layout";
import type { CalendarEventClient } from "../types";
import { DeadlineLink, EventIcon, eventName, eventStyle } from "./event-parts";

export const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const LANES = 4;

export type EventHandlers = {
  colorFor: (e: CalendarEventClient) => string;
  canEdit: (e: CalendarEventClient) => boolean;
  onOpen: (e: CalendarEventClient) => void;
};

/** Uma faixa colorida: mês e topo da semana. */
export function EventBar({ seg, colorFor, canEdit, onOpen, onDragStart, showTime = true, className, style }: EventHandlers & { seg: Segment; onDragStart?: (e: DragEvent, event: CalendarEventClient) => void; showTime?: boolean; className?: string; style?: React.CSSProperties }) {
  const event = seg.event!;
  const editable = canEdit(event);
  const look = eventStyle(event, colorFor(event));
  return (
    <button
      type="button"
      title={eventName(event, editable)}
      aria-label={eventName(event, editable)}
      draggable={editable && !!onDragStart}
      onDragStart={(e) => onDragStart?.(e, event)}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(event);
      }}
      className={cn(
        "z-[1] flex h-[1.375rem] min-w-0 items-center gap-1 self-center px-1.5 text-left text-xs font-semibold focus-visible:z-[2] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
        seg.starts ? "ml-1 rounded-l-[4px]" : "",
        seg.ends ? "mr-1 rounded-r-[4px]" : "",
        editable && onDragStart && "cursor-grab active:cursor-grabbing",
        look.className,
        className,
      )}
      style={{ ...look.style, ...style }}
    >
      <EventIcon event={event} />
      <span className="truncate">
        {showTime && seg.starts && !event.allDay && <span className="font-normal tabular-nums">{formatTime(event.startAt)} </span>}
        {event.title}
      </span>
    </button>
  );
}

/** Setas, Home, End e PageUp/Down entre os dias. */
function stepOf(e: KeyboardEvent, col: number): number | null {
  const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -col, End: 6 - col };
  return step[e.key] ?? null;
}

export function MonthGrid({
  first,
  month,
  items,
  today,
  selected,
  onSelect,
  onCreate,
  onMove,
  onLeave,
  ...handlers
}: EventHandlers & {
  /** Domingo da primeira semana. */
  first: string;
  /** "AAAA-MM" em destaque. */
  month: string;
  items: Item[];
  today: string;
  selected: string | null;
  onSelect: (day: string) => void;
  onCreate: (day: string) => void;
  /** Soltou o evento `days` dias para a frente ou para trás. */
  onMove: (event: CalendarEventClient, days: number) => void;
  /** As setas saíram da grade. */
  onLeave: (day: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ event: CalendarEventClient; from: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // A sexta semana só aparece quando tem dia do mês.
  const weeks = Array.from({ length: 6 }, (_, w) => addDays(first, w * 7)).filter((w) => monthOf(w) === month || monthOf(addDays(w, 6)) === month);
  const focusDay = selected && monthOf(selected) === month ? selected : monthOf(today) === month ? today : `${month}-01`;

  const dayAt = (e: DragEvent<HTMLElement>, week: string) => {
    const box = e.currentTarget.getBoundingClientRect();
    return addDays(week, Math.min(6, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * 7))));
  };
  const start = (week: string) => (e: DragEvent, event: CalendarEventClient) => {
    const row = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-week]");
    if (!row) return;
    drag.current = { event, from: dayAt({ currentTarget: row, clientX: e.clientX } as DragEvent<HTMLElement>, week) };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", event.title);
  };

  return (
    <div ref={root} className="overflow-hidden rounded-xl border border-base-300 bg-base-100" onDragEnd={() => setOver(null)}>
      <div className="grid grid-cols-7 border-b border-base-300">
        {WEEKDAYS.map((d) => (
          <p key={d} className="py-2 text-center text-[13px] font-medium text-base-content/75">
            <span className="sr-only">{d}</span>
            <span aria-hidden>{d.slice(0, 3)}</span>
          </p>
        ))}
      </div>
      {weeks.map((week, w) => {
        const segments = placeRow(items, week);
        const { shown, hidden } = fitRow(segments, LANES);
        return (
          <div
            key={week}
            data-week={week}
            className={cn("relative grid grid-cols-7 grid-rows-[3.25rem] sm:grid-rows-[2rem_repeat(4,1.5rem)_0.375rem]", w > 0 && "border-t border-base-300")}
            onDragOver={(e) => {
              if (!drag.current) return;
              e.preventDefault();
              setOver(dayAt(e, week));
            }}
            onDrop={(e) => {
              const d = drag.current;
              if (!d) return;
              e.preventDefault();
              drag.current = null;
              setOver(null);
              const days = daysBetween(d.from, dayAt(e, week));
              if (days) onMove(d.event, days);
            }}
          >
            {Array.from({ length: 7 }, (_, col) => {
              const day = addDays(week, col);
              const inMonth = monthOf(day) === month;
              const mine = onDay(items, day);
              const count = mine.length;
              const name = formatDay(day, { weekday: "long", day: "numeric", month: "long" });
              return (
                <div
                  key={day}
                  style={{ gridColumn: col + 1, gridRow: "1 / -1" }}
                  className={cn(
                    "group/day relative cursor-pointer transition-colors",
                    col > 0 && "border-l border-base-300",
                    inMonth ? "hover:bg-base-200/50" : "bg-base-200/50",
                    day === selected && "bg-primary/[0.07] ring-2 ring-inset ring-primary",
                    day === over && "bg-secondary/15",
                  )}
                  onClick={() => onSelect(day)}
                  onDoubleClick={() => onCreate(day)}
                >
                  <div className="flex items-center justify-between p-1">
                    <button
                      type="button"
                      data-day={day}
                      tabIndex={day === focusDay ? 0 : -1}
                      aria-pressed={day === selected}
                      aria-current={day === today ? "date" : undefined}
                      aria-label={`${name}, ${count === 0 ? "nada marcado" : count === 1 ? "1 item" : `${count} itens`}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(day);
                      }}
                      onKeyDown={(e) => {
                        const step = stepOf(e, col);
                        if (step === null || e.altKey || e.ctrlKey || e.metaKey) return;
                        e.preventDefault();
                        e.stopPropagation();
                        const next = addDays(day, step);
                        const target = root.current?.querySelector<HTMLElement>(`[data-day="${next}"]`);
                        if (target && monthOf(next) === month) target.focus();
                        else onLeave(next);
                      }}
                      className={cn(
                        "grid h-7 min-w-7 cursor-pointer place-items-center rounded-md px-1 text-[13px] tabular-nums focus-visible:outline-2 focus-visible:outline-primary",
                        day === today ? "bg-primary font-bold text-primary-content" : inMonth ? "font-medium" : "text-base-content/70",
                      )}
                    >
                      {Number(day.slice(8))}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      title="Novo evento neste dia"
                      className="grid size-6 place-items-center rounded opacity-0 transition-opacity hover:bg-base-content/10 group-hover/day:opacity-100 max-sm:hidden"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCreate(day);
                      }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  {/* Celular: pontos; a lista do dia fica embaixo da grade. */}
                  <span className="flex justify-center gap-0.5 sm:hidden" aria-hidden>
                    {mine.slice(0, 4).map((i) => (
                      <span key={i.key} className={cn("size-1.5 rounded-full", i.deadline && "border border-base-content/60")} style={i.event ? { backgroundColor: handlers.colorFor(i.event) } : undefined} />
                    ))}
                  </span>
                </div>
              );
            })}
            {shown.map((seg) => {
              const place = { gridColumn: `${seg.col + 1} / span ${seg.span}`, gridRow: seg.lane + 2 };
              return seg.event ? (
                <EventBar key={seg.key} seg={seg} {...handlers} onDragStart={start(week)} className="max-sm:hidden" style={place} />
              ) : (
                <div key={seg.key} style={place} className="z-[1] flex min-w-0 items-center px-1 max-sm:hidden">
                  <DeadlineLink deadline={seg.deadline!} className="h-[1.375rem] w-full" />
                </div>
              );
            })}
            {hidden.map(
              (n, col) =>
                n > 0 && (
                  <button
                    key={col}
                    type="button"
                    style={{ gridColumn: col + 1, gridRow: LANES + 1 }}
                    className="z-[1] mx-1 truncate rounded-[4px] px-1.5 text-left text-xs font-medium text-base-content/80 hover:bg-base-content/10 focus-visible:outline-2 focus-visible:outline-primary max-sm:hidden"
                    aria-label={`Ver mais ${n} em ${formatDay(addDays(week, col), { day: "numeric", month: "long" })}`}
                    onClick={() => onSelect(addDays(week, col))}
                  >
                    mais {n}
                  </button>
                ),
            )}
          </div>
        );
      })}
    </div>
  );
}
