"use client";

/**
 * Pesquisa universal (combobox acessível): eventos são filtrados na hora a
 * partir da lista já carregada; equipes vêm do servidor, com debounce e
 * cancelamento da consulta anterior.
 */
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Loader2, Search, Users, X } from "lucide-react";
import { cn } from "@/components/stage";
import { eventPath, teamPath } from "@/features/quickscout/lib/constants";
import { countryLabel } from "@/features/quickscout/lib/event-types";
import { dateRange } from "@/features/quickscout/lib/format";
import { searchEvents, type SearchHit } from "@/features/quickscout/lib/search";
import type { EventListItem } from "@/features/quickscout/lib/types";
import { getJson } from "@/features/quickscout/lib/client/use-quickscout";
import { withDemo } from "@/features/quickscout/lib/client/demo";
import { CalendarPill } from "../shared/Bits";

type TeamHit = Extract<SearchHit, { kind: "team" }>;

export function UniversalSearch({
  season,
  events,
  onPickEvent,
  className,
}: {
  season: number;
  events: EventListItem[];
  onPickEvent?: (code: string) => void;
  className?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [teams, setTeams] = useState<TeamHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);

  const eventHits = useMemo(() => (q.trim().length >= 2 ? searchEvents(q, events, 8) : []), [q, events]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 && !/^\d{1,5}$/.test(term)) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      getJson<{ teams: TeamHit[] }>(`/api/quickscout/search?season=${season}&q=${encodeURIComponent(term)}`, ctrl.signal)
        .then((r) => setTeams(r.teams ?? []))
        .catch(() => setTeams([]))
        .finally(() => !ctrl.signal.aborted && setLoading(false));
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, season]);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const items = [
    ...eventHits.map((h) => ({ id: `e-${(h as Extract<SearchHit, { kind: "event" }>).event.code}`, hit: h })),
    ...(q.trim().length >= 2 || /^\d{1,5}$/.test(q.trim()) ? teams : []).map((h) => ({ id: `t-${h.team.number}`, hit: h as SearchHit })),
  ];

  const choose = (hit: SearchHit) => {
    setOpen(false);
    if (hit.kind === "event") {
      if (onPickEvent) onPickEvent(hit.event.code);
      else router.push(withDemo(eventPath(season, hit.event.code)));
    } else router.push(withDemo(teamPath(season, hit.team.number)));
  };

  return (
    <div ref={box} className={cn("relative", className)}>
      <label className="sr-only" htmlFor={`${listId}-input`}>
        Pesquisar evento, cidade, país ou equipe
      </label>
      <div className="stage-corner flex h-12 items-center gap-2 border-2 border-base-content bg-base-100 px-3 focus-within:border-primary">
        <Search aria-hidden className="size-5 shrink-0 text-base-content/50" />
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && items[active] ? `${listId}-${items[active].id}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value.slice(0, 60));
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(items.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && items[active]) {
              e.preventDefault();
              choose(items[active].hit);
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Evento, código, cidade, país ou nº da equipe"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-base-content/45"
          autoComplete="off"
          enterKeyHint="search"
        />
        {loading && <Loader2 aria-hidden className="size-4 animate-spin text-base-content/50" />}
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Limpar pesquisa" className="grid size-8 place-items-center rounded hover:bg-base-200">
            <X className="size-4" />
          </button>
        )}
      </div>
      {open && q.trim().length >= 1 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-40 mt-1 max-h-[60vh] overflow-auto rounded-lg border border-base-300 bg-base-100 py-1 shadow-xl">
          {items.length === 0 && !loading && <li className="px-3 py-3 text-sm text-base-content/60">Nada encontrado.</li>}
          {items.map((it, i) => (
            <li
              key={it.id}
              id={`${listId}-${it.id}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(it.hit);
              }}
              className={cn("flex cursor-pointer items-center gap-3 px-3 py-2", i === active && "bg-base-200")}
            >
              {it.hit.kind === "event" ? (
                <>
                  <CalendarPill status={it.hit.event.calendar} className="shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{it.hit.event.name}</span>
                    <span className="block truncate text-xs text-base-content/60">
                      {it.hit.event.code} · {dateRange(it.hit.event.dateStart, it.hit.event.dateEnd)} · {[it.hit.event.city, countryLabel(it.hit.event.country)].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <Users aria-hidden className="size-4 shrink-0 text-secondary" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      <span className="font-mono">{it.hit.team.number}</span> {it.hit.team.name}
                    </span>
                    <span className="block truncate text-xs text-base-content/60">{[it.hit.team.city, countryLabel(it.hit.team.country)].filter(Boolean).join(", ") || "Equipe"}</span>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
