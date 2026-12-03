"use client";

/**
 * QuickScout Radar — página inicial: pesquisa universal, mapa-múndi dos
 * eventos da temporada (carregado sob demanda), lista equivalente e filtros.
 */
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { ArrowRight, Globe2, List, Map as MapIcon, Star, X } from "lucide-react";

import { Chip, EmptyState, Segmented, SkeletonBlock, cn } from "@/components/stage";
import { CURRENT_SEASON, SEASONS, eventPath, teamPath } from "@/features/quickscout/lib/constants";
import { isLive } from "@/features/quickscout/lib/event-status";
import { TYPE_FILTERS, countryLabel, isBrazil, typeFilterOf, type TypeFilterKey } from "@/features/quickscout/lib/event-types";
import type { CalendarStatus, EventListResponse } from "@/features/quickscout/lib/types";
import { favoriteKey, usePrefs } from "@/features/quickscout/lib/client/storage";
import { useQuickScout } from "@/features/quickscout/lib/client/use-quickscout";
import { withDemo } from "@/features/quickscout/lib/client/demo";
import { Attribution } from "../shared/Attribution";
import { QsLink } from "../shared/Bits";
import { DataNotice, SimulatedBanner, UpdatedAt } from "../shared/DataNotice";
import { EventList } from "./EventList";
import { EventSheet } from "./EventSheet";
import type { RadarMapHandle } from "./RadarMap";
import { UniversalSearch } from "./UniversalSearch";

const RadarMap = dynamic(() => import("./RadarMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-base-content/50">Carregando mapa…</div>,
});

type StatusFilter = "todos" | "ao_vivo" | "em_breve" | "programado" | "encerrado";
const STATUS_FILTERS: { key: StatusFilter; label: string; match: (s: CalendarStatus) => boolean }[] = [
  { key: "todos", label: "Todos", match: () => true },
  { key: "ao_vivo", label: "Acontecendo", match: isLive },
  { key: "em_breve", label: "Próximas 48 h", match: (s) => s === "em_breve" },
  { key: "programado", label: "Programados", match: (s) => s === "programado" },
  { key: "encerrado", label: "Encerrados", match: (s) => s === "encerrado" },
];

export default function RadarApp() {
  const router = useRouter();
  const params = useSearchParams();
  const seasonParam = Number(params.get("season"));
  const season = SEASONS.some((s) => s.season === seasonParam) ? seasonParam : CURRENT_SEASON;

  const { prefs, update } = usePrefs();
  const res = useQuickScout<EventListResponse>(`/api/quickscout/events?season=${season}`, { offlineKey: `events:${season}`, refreshSec: 900 });
  const events = useMemo(() => res.data?.events ?? [], [res.data]);

  const [view, setView] = useState<"map" | "list">("map");
  const [status, setStatus] = useState<StatusFilter>("todos");
  const [type, setType] = useState<TypeFilterKey | "todos">("todos");
  const [country, setCountry] = useState<string | undefined>(params.get("country") ?? undefined);
  const [region, setRegion] = useState<string | undefined>(undefined);
  const [onlyFav, setOnlyFav] = useState(false);
  const [selected, setSelected] = useState<string | undefined>(params.get("event")?.toUpperCase() ?? undefined);
  const mapHandle = useRef<RadarMapHandle | null>(null);

  const favorites = useMemo(() => new Set(prefs.favorites.filter((f) => f.startsWith(`${season}:`)).map((f) => f.split(":")[1])), [prefs.favorites, season]);
  const countries = useMemo(() => [...new Set(events.map((e) => e.country).filter((c): c is string => !!c))].sort((a, b) => countryLabel(a).localeCompare(countryLabel(b), "pt-BR")), [events]);
  const regions = useMemo(() => [...new Set(events.filter((e) => !country || e.country === country).map((e) => e.regionCode).filter((c): c is string => !!c))].sort(), [events, country]);

  const filtered = useMemo(() => {
    const sf = STATUS_FILTERS.find((f) => f.key === status)!;
    return events.filter(
      (e) =>
        sf.match(e.calendar) &&
        (type === "todos" || typeFilterOf(e.typeLabel) === type) &&
        (!country || e.country === country) &&
        (!region || e.regionCode === region) &&
        (!onlyFav || favorites.has(e.code)),
    );
  }, [events, status, type, country, region, onlyFav, favorites]);

  const selectedEvent = selected ? events.find((e) => e.code === selected) : undefined;
  const liveCount = events.filter((e) => isLive(e.calendar)).length;
  const brCount = events.filter((e) => isBrazil(e.country)).length;

  const toggleFav = useCallback(
    (code: string) =>
      update((p) => {
        const key = favoriteKey(season, code);
        return { ...p, favorites: p.favorites.includes(key) ? p.favorites.filter((f) => f !== key) : [key, ...p.favorites] };
      }),
    [update, season],
  );

  const setSeason = (s: number) => {
    const q = new URLSearchParams(params.toString());
    q.set("season", String(s));
    router.replace(`?${q}`, { scroll: false });
    setSelected(undefined);
  };

  const focusBrazil = () => {
    const br = countries.find((c) => isBrazil(c));
    setCountry(br ?? "Brazil");
    setRegion(undefined);
    if (view === "map") mapHandle.current?.focusBrazil();
  };

  const clearFilters = () => {
    setStatus("todos");
    setType("todos");
    setCountry(undefined);
    setRegion(undefined);
    setOnlyFav(false);
    mapHandle.current?.focusWorld();
  };
  const anyFilter = status !== "todos" || type !== "todos" || !!country || !!region || onlyFav;

  return (
    <div className="space-y-5">
      {/* --------------------------------------------- cabeçalho */}
      <header className="relative isolate overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 px-5 py-6 shadow-[8px_8px_0_0_var(--color-secondary)] sm:px-8 sm:py-8">
        <RadarRings />
        <p className="stage-kicker font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-secondary">/ FTC · inteligência competitiva</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
          Quick<span className="inline-block -rotate-1 bg-primary px-2 text-primary-content italic">Scout</span>
        </h1>
        <p className="mt-2 text-lg font-bold">Seu radar competitivo da FTC.</p>
        <p className="mt-1 max-w-xl text-sm text-base-content/70">Encontre competições, acompanhe equipes e prepare sua próxima estratégia.</p>
        <UniversalSearch season={season} events={events} onPickEvent={(code) => setSelected(code)} className="mt-5 max-w-2xl" />
        <ContinueStrip season={season} prefs={prefs} />
      </header>

      <SimulatedBanner mode={res.data?.sync.mode} />
      {res.error?.state === "desativado" && !res.data && (
        <>
          <DisabledNotice />
          <Attribution />
        </>
      )}
      {!(res.error?.state === "desativado" && !res.data) && (
        <>
      <DataNotice sync={res.data?.sync} source={res.source} savedAt={res.savedAt} error={res.error} online={res.online} />

      {/* --------------------------------------------- filtros */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="qs-season">
            Temporada
          </label>
          <select id="qs-season" value={season} onChange={(e) => setSeason(Number(e.target.value))} className="select select-sm stage-corner-sm w-auto font-mono font-bold">
            {SEASONS.map((s) => (
              <option key={s.season} value={s.season}>
                {s.name} · {s.period}
              </option>
            ))}
          </select>
          <Chip onClick={focusBrazil} active={!!country && isBrazil(country)} tone="success" icon={<span aria-hidden>🇧🇷</span>}>
            Brasil {brCount > 0 && <span className="opacity-70">{brCount}</span>}
          </Chip>
          <Chip onClick={() => setOnlyFav((v) => !v)} active={onlyFav} tone="accent" icon={<Star className="size-3.5" />}>
            Favoritos
          </Chip>
          <div className="ml-auto">
            <Segmented
              label="Visualização"
              value={view}
              onChange={setView}
              options={[
                { value: "map", label: "Mapa", icon: <MapIcon /> },
                { value: "list", label: "Lista", icon: <List /> },
              ]}
            />
          </div>
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {STATUS_FILTERS.map((f) => (
            <Chip key={f.key} onClick={() => setStatus(f.key)} active={status === f.key} tone="ink" className="shrink-0">
              {f.label}
              {f.key === "ao_vivo" && liveCount > 0 && <span className="opacity-70">{liveCount}</span>}
            </Chip>
          ))}
          <span className="mx-1 w-px shrink-0 bg-base-300" aria-hidden />
          {TYPE_FILTERS.map((f) => (
            <Chip key={f.key} onClick={() => setType(type === f.key ? "todos" : f.key)} active={type === f.key} tone="secondary" className="shrink-0">
              {f.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="sr-only" htmlFor="qs-country">
            País
          </label>
          <select id="qs-country" value={country ?? ""} onChange={(e) => (setCountry(e.target.value || undefined), setRegion(undefined))} className="select select-sm w-44">
            <option value="">Todos os países</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryLabel(c)}
              </option>
            ))}
          </select>
          {regions.length > 1 && (
            <>
              <label className="sr-only" htmlFor="qs-region">
                Região
              </label>
              <select id="qs-region" value={region ?? ""} onChange={(e) => setRegion(e.target.value || undefined)} className="select select-sm w-48 font-mono">
                <option value="">Todas as regiões</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </>
          )}
          {anyFilter && (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-xs font-semibold text-base-content/60 hover:text-primary">
              <X className="size-3.5" /> Limpar filtros
            </button>
          )}
          <span className="ml-auto text-xs text-base-content/55" aria-live="polite">
            {filtered.length} de {events.length} eventos · <UpdatedAt iso={res.data?.sync.oldestFetchedAt ?? res.data?.sync.generatedAt} />
          </span>
        </div>
      </div>

      {/* --------------------------------------------- mapa / lista */}
      {res.loading && !res.data ? (
        <SkeletonBlock className="h-[460px] w-full rounded-tl-[2rem] rounded-br-[2rem]" />
      ) : events.length === 0 && res.data ? (
        <EmptyState title="Nenhum evento nesta temporada ainda" description="Quando a FIRST publicar o calendário, os eventos aparecem aqui." />
      ) : view === "map" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="relative h-[58vh] min-h-[380px] overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-200">
            <RadarMap events={filtered} selected={selected} country={country} onSelect={setSelected} onCountry={(c) => (setCountry(c), setRegion(undefined))} handleRef={mapHandle} />
            <MapLegend />
            <div className="absolute right-2 top-[84px] flex flex-col gap-1">
              <button type="button" onClick={() => mapHandle.current?.focusBrazil()} className="grid size-[29px] place-items-center rounded bg-base-100 text-[11px] font-bold shadow ring-1 ring-base-300" title="Centralizar no Brasil" aria-label="Centralizar no Brasil">
                BR
              </button>
              <button type="button" onClick={() => mapHandle.current?.focusWorld()} className="grid size-[29px] place-items-center rounded bg-base-100 shadow ring-1 ring-base-300" title="Visão mundial" aria-label="Visão mundial">
                <Globe2 className="size-4" />
              </button>
            </div>
            {selectedEvent && <EventSheet event={selectedEvent} favorite={favorites.has(selectedEvent.code)} onToggleFavorite={() => toggleFav(selectedEvent.code)} onClose={() => setSelected(undefined)} />}
          </div>
          <div className="hidden max-h-[58vh] overflow-y-auto pr-1 lg:block">
            <EventList events={filtered} favorites={favorites} selected={selected} onSelect={setSelected} onToggleFavorite={toggleFav} limit={40} />
          </div>
        </div>
      ) : (
        <div className="relative">
          <EventList events={filtered} favorites={favorites} selected={selected} onSelect={(code) => router.push(withDemo(eventPath(season, code)))} onToggleFavorite={toggleFav} limit={200} />
        </div>
      )}

      <Attribution />
        </>
      )}
    </div>
  );
}

function MapLegend() {
  const items = [
    { cls: "bg-primary", label: "Acontecendo" },
    { cls: "bg-accent", label: "Próximas 48 h" },
    { cls: "bg-secondary", label: "Programado" },
    { cls: "bg-base-content/35", label: "Encerrado" },
  ];
  return (
    <ul className="pointer-events-none absolute left-3 top-3 hidden flex-col gap-1 rounded-md bg-base-100/90 px-2.5 py-2 text-[11px] shadow ring-1 ring-base-300 backdrop-blur sm:flex" aria-label="Legenda do mapa">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-full ring-2 ring-base-100", i.cls)} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Anéis de radar decorativos (estáticos; nada pisca). */
function RadarRings() {
  return (
    <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -right-10 -top-24 -z-10 hidden h-[420px] w-[420px] text-secondary opacity-[0.13] sm:block">
      {[60, 110, 160, 200].map((r) => (
        <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={r === 200 ? "4 6" : undefined} />
      ))}
      <path d="M200 200 L200 0" stroke="currentColor" strokeWidth="1.5" />
      <path d="M200 200 L341 59" stroke="currentColor" strokeWidth="1" />
      <circle cx="262" cy="118" r="6" className="fill-primary" />
      <circle cx="150" cy="260" r="4" fill="currentColor" />
      <circle cx="300" cy="230" r="4" fill="currentColor" />
      <path d="M262 118 L300 230 M262 118 L150 260" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
    </svg>
  );
}

function ContinueStrip({ season, prefs }: { season: number; prefs: ReturnType<typeof usePrefs>["prefs"] }) {
  if (!prefs.lastEvent && !prefs.team) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2 text-sm">
      {prefs.lastEvent && (
        <QsLink href={eventPath(prefs.lastEvent.season, prefs.lastEvent.code)} className="stage-corner-sm inline-flex items-center gap-2 border border-base-300 bg-base-200/60 px-3 py-2 font-semibold hover:border-primary">
          Continuar: <span className="max-w-[16rem] truncate">{prefs.lastEvent.name}</span> <ArrowRight className="size-4" />
        </QsLink>
      )}
      {prefs.team && (
        <QsLink href={teamPath(season, prefs.team)} className="stage-corner-sm inline-flex items-center gap-2 border border-base-300 bg-base-200/60 px-3 py-2 font-semibold hover:border-primary">
          Minha equipe: <span className="font-mono">{prefs.team}</span> <ArrowRight className="size-4" />
        </QsLink>
      )}
    </div>
  );
}

function DisabledNotice() {
  return (
    <EmptyState
      title="QuickScout em preparação"
      description="A integração pública com a FIRST está aguardando autorização. Enquanto isso, você pode explorar a ferramenta com dados simulados."
      action={
        <a href="?demo=1" className="btn btn-primary btn-sm">
          Ver demonstração
        </a>
      }
    />
  );
}
