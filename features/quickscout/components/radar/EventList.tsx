"use client";

import { MapPinOff, Star } from "lucide-react";
import { cn } from "@/components/stage";
import { CALENDAR_LABEL, CALENDAR_ORDER } from "@/features/quickscout/lib/event-status";
import { countryLabel } from "@/features/quickscout/lib/event-types";
import { dateRange } from "@/features/quickscout/lib/format";
import type { CalendarStatus, EventListItem } from "@/features/quickscout/lib/types";
import { CalendarPill } from "../shared/Bits";

export function EventRow({
  event,
  favorite,
  selected,
  onSelect,
  onToggleFavorite,
}: {
  event: EventListItem;
  favorite: boolean;
  selected?: boolean;
  onSelect: (code: string) => void;
  onToggleFavorite: (code: string) => void;
}) {
  return (
    <li className={cn("group flex items-stretch border-b border-base-300 last:border-b-0", selected && "bg-secondary/5")}>
      <button
        type="button"
        onClick={() => onSelect(event.code)}
        className="flex min-w-0 flex-1 flex-col gap-1 px-3 py-3 text-left hover:bg-base-200/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-4"
        aria-current={selected ? "true" : undefined}
      >
        <span className="flex flex-wrap items-center gap-2">
          <CalendarPill status={event.calendar} />
          <span className="font-mono text-[11px] text-base-content/55">{event.code}</span>
          {!event.coordinates && (
            <span className="inline-flex items-center gap-1 text-[11px] text-base-content/50" title="Sem localização conhecida: disponível só na lista">
              <MapPinOff aria-hidden className="size-3" /> sem mapa
            </span>
          )}
        </span>
        <span className="line-clamp-2 font-bold leading-snug">{event.name}</span>
        <span className="text-xs text-base-content/65">
          {dateRange(event.dateStart, event.dateEnd)} · {[event.city, event.stateProv, countryLabel(event.country)].filter(Boolean).join(", ") || "Local a definir"} · {event.typeLabel}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onToggleFavorite(event.code)}
        aria-pressed={favorite}
        aria-label={favorite ? `Remover ${event.name} dos favoritos` : `Favoritar ${event.name}`}
        className="grid w-12 shrink-0 place-items-center text-base-content/40 hover:text-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <Star className={cn("size-5", favorite && "fill-accent text-accent")} />
      </button>
    </li>
  );
}

export function EventList({
  events,
  favorites,
  selected,
  onSelect,
  onToggleFavorite,
  limit = 60,
}: {
  events: EventListItem[];
  favorites: Set<string>;
  selected?: string;
  onSelect: (code: string) => void;
  onToggleFavorite: (code: string) => void;
  limit?: number;
}) {
  const groups = new Map<CalendarStatus, EventListItem[]>();
  for (const e of events) groups.set(e.calendar, [...(groups.get(e.calendar) ?? []), e]);
  const ordered = [...groups.entries()].sort((a, b) => CALENDAR_ORDER[a[0]] - CALENDAR_ORDER[b[0]]);
  const sections: { status: CalendarStatus; list: EventListItem[]; visible: EventListItem[] }[] = [];
  let shown = 0;
  for (const [status, list] of ordered) {
    const sorted = [...list].sort((a, b) =>
      status === "encerrado" ? (b.startUtc ?? "").localeCompare(a.startUtc ?? "") : (a.startUtc ?? "").localeCompare(b.startUtc ?? ""),
    );
    const visible = sorted.slice(0, Math.max(0, limit - shown));
    shown += visible.length;
    if (visible.length) sections.push({ status, list, visible });
  }
  return (
    <div className="space-y-4">
      {sections.map(({ status, list, visible }) => {
        return (
          <section key={status} aria-label={CALENDAR_LABEL[status]}>
            <h3 className="mb-1 flex items-baseline justify-between px-1 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-base-content/55">
              {CALENDAR_LABEL[status]}
              <span className="font-normal">{list.length}</span>
            </h3>
            <ul className="overflow-hidden rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100">
              {visible.map((e) => (
                <EventRow key={e.code} event={e} favorite={favorites.has(e.code)} selected={selected === e.code} onSelect={onSelect} onToggleFavorite={onToggleFavorite} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
