"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Plus } from "lucide-react";
import { IconButton } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { addDays, formatDay, minutesOfDay } from "@/lib/day";
import { isStrip, placeDay, placeRow, type Item } from "../lib/layout";
import type { CalendarEventClient } from "../types";
import { DeadlineLink, EventIcon, EventMarks, eventName, eventStyle, timeLabel } from "./event-parts";
import { EventBar, WEEKDAYS, type EventHandlers } from "./month-grid";

const HOUR = 48;
const SNAP = 15;
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Semana ou dia, com as horas. Dia inteiro e prazos ficam na faixa de cima. */
export function TimeGrid({
  first,
  days,
  items,
  now,
  today,
  onCreate,
  onMoveTo,
  onOpenDay,
  ...handlers
}: EventHandlers & {
  first: string;
  days: 1 | 7;
  items: Item[];
  now: Date;
  today: string;
  /** "AAAA-MM-DD" e, quando clicou numa hora, "HH:mm". */
  onCreate: (day: string, time?: string) => void;
  onMoveTo: (event: CalendarEventClient, day: string, time: string | null) => void;
  onOpenDay: (day: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ event: CalendarEventClient; grab: number } | null>(null);
  const [ghost, setGhost] = useState<{ day: string; top: number } | null>(null);
  const list = Array.from({ length: days }, (_, i) => addDays(first, i));
  const strip = useMemo(() => placeRow(items.filter((i) => i.deadline || isStrip(i.event!)), first, days), [items, first, days]);
  const stripRows = Math.max(1, ...strip.map((s) => s.lane + 1));
  const events = useMemo(() => items.flatMap((i) => (i.event ? [i.event] : [])), [items]);

  // Abre no começo do dia útil, não à meia-noite.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 7 * HOUR - 8 });
  }, [days]);

  const cols = { gridTemplateColumns: `3.25rem repeat(${days}, minmax(0, 1fr))` };
  const minuteAt = (e: { clientY: number }, el: HTMLElement, grab = 0) => {
    const raw = ((e.clientY - el.getBoundingClientRect().top) / HOUR) * 60 - grab;
    return Math.max(0, Math.min(1440 - SNAP, Math.round(raw / SNAP) * SNAP));
  };
  const grabStart = (e: DragEvent, event: CalendarEventClient) => {
    drag.current = { event, grab: isStrip(event) ? 0 : ((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR) * 60 };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", event.title);
  };
  const end = () => {
    drag.current = null;
    setGhost(null);
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-base-300 bg-base-100">
      <div className={cn(days === 7 && "min-w-[46rem]")} onDragEnd={end}>
        <div className="grid border-b border-base-300" style={cols}>
          <span />
          {list.map((day, i) => (
            <div key={day} className="flex items-center justify-between gap-1 border-l border-base-300 px-2 py-1.5">
              <button
                type="button"
                onClick={() => onOpenDay(day)}
                aria-current={day === today ? "date" : undefined}
                aria-label={`Abrir ${formatDay(day, { weekday: "long", day: "numeric", month: "long" })}`}
                className="flex items-center gap-1.5 rounded-md text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="text-base-content/75">{WEEKDAYS[(i + (days === 1 ? new Date(`${first}T00:00:00Z`).getUTCDay() : 0)) % 7].slice(0, days === 1 ? undefined : 3)}</span>
                <span className={cn("grid h-7 min-w-7 place-items-center rounded-md px-1 text-base font-bold tabular-nums", day === today && "bg-primary text-primary-content")}>{Number(day.slice(8))}</span>
              </button>
              <IconButton size="xs" label={`Novo evento em ${formatDay(day, { day: "numeric", month: "long" })}`} icon={<Plus />} onClick={() => onCreate(day)} />
            </div>
          ))}
        </div>

        <div className="relative grid border-b border-base-300 py-1" style={{ ...cols, gridTemplateRows: `repeat(${stripRows}, 1.625rem)` }}>
          <span className="px-1 pt-1 text-right text-[11px] leading-tight text-base-content/75" style={{ gridRow: "1 / -1" }}>
            Dia todo
          </span>
          {list.map((day, i) => (
            <span
              key={day}
              className="border-l border-base-300"
              style={{ gridColumn: i + 2, gridRow: "1 / -1" }}
              onDragOver={(e) => drag.current && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (drag.current) onMoveTo(drag.current.event, day, null);
                end();
              }}
            />
          ))}
          {strip.map((seg) => {
            const place = { gridColumn: `${seg.col + 2} / span ${seg.span}`, gridRow: seg.lane + 1 };
            return seg.event ? (
              <EventBar key={seg.key} seg={seg} {...handlers} onDragStart={grabStart} style={place} />
            ) : (
              <div key={seg.key} className="flex min-w-0 items-center px-1" style={place}>
                <DeadlineLink deadline={seg.deadline!} className="h-[1.375rem] w-full" />
              </div>
            );
          })}
        </div>

        <div ref={scroller} className="max-h-[calc(100dvh-20rem)] min-h-96 overflow-y-auto" tabIndex={0} role="region" aria-label="Horas do dia">
          <div className="grid" style={{ ...cols, height: 24 * HOUR }}>
            <div className="relative" aria-hidden>
              {Array.from({ length: 23 }, (_, h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-base-content/75" style={{ top: (h + 1) * HOUR }}>
                  {h + 1}h
                </span>
              ))}
            </div>
            {list.map((day) => (
              <div
                key={day}
                className="relative border-l border-base-300"
                style={{ backgroundImage: "linear-gradient(var(--color-base-300) 1px, transparent 1px)", backgroundSize: `100% ${HOUR}px`, backgroundPosition: "0 -1px" }}
                title="Clique numa hora para criar um evento"
                onClick={(e) => e.target === e.currentTarget && onCreate(day, hhmm(Math.floor(minuteAt(e, e.currentTarget) / 30) * 30))}
                onDragOver={(e) => {
                  if (!drag.current) return;
                  e.preventDefault();
                  setGhost({ day, top: minuteAt(e, e.currentTarget, drag.current.grab) });
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag.current) onMoveTo(drag.current.event, day, hhmm(minuteAt(e, e.currentTarget, drag.current.grab)));
                  end();
                }}
              >
                {placeDay(events, day).map((b) => {
                  const editable = handlers.canEdit(b.event);
                  const look = eventStyle(b.event, handlers.colorFor(b.event));
                  const tall = b.end - b.top >= 45;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      aria-label={eventName(b.event, editable)}
                      title={eventName(b.event, editable)}
                      draggable={editable}
                      onDragStart={(e) => grabStart(e, b.event)}
                      onClick={() => handlers.onOpen(b.event)}
                      className={cn("absolute flex flex-col overflow-hidden rounded-md px-1.5 py-1 text-left text-xs font-semibold leading-tight focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary", editable && "cursor-grab active:cursor-grabbing", look.className)}
                      style={{
                        ...look.style,
                        top: (b.top / 60) * HOUR + 1,
                        height: ((b.end - b.top) / 60) * HOUR - 2,
                        left: `calc(${(b.col / b.cols) * 100}% + 2px)`,
                        width: `calc(${100 / b.cols}% - 4px)`,
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-1">
                        <EventIcon event={b.event} />
                        <span className="truncate">{b.event.title}</span>
                        <EventMarks event={b.event} editable={editable} size={10} />
                      </span>
                      {tall && <span className="block truncate font-normal tabular-nums">{timeLabel(b.event)}</span>}
                      {tall && b.end - b.top >= 75 && b.event.location && <span className="block truncate font-normal">{b.event.location}</span>}
                    </button>
                  );
                })}
                {ghost?.day === day && (
                  <span className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-secondary" style={{ top: (ghost.top / 60) * HOUR }}>
                    <span className="absolute -top-5 left-1 rounded bg-secondary px-1 text-[11px] font-semibold text-secondary-content">{hhmm(ghost.top)}</span>
                  </span>
                )}
                {day === today && (
                  <span className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-primary" style={{ top: (minutesOfDay(now) / 60) * HOUR }} aria-hidden>
                    <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-primary" />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
