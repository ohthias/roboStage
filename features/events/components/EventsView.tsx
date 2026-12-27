"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { CalendarDays, CalendarSearch, ChevronLeft, ChevronRight, ExternalLink, List, Search, X } from "lucide-react";
import { IconButton, InlineAlert, Segmented, ToolButton, ToolEmpty, ToolInput, cn } from "@robostage/stageui";
import { ToolSelectBox, toolButton } from "@/components/kit";
import type { EventsState } from "../lib/events.server";
import { EVENT_FORMATS, EVENT_TYPES, FORMAT_LABEL, TYPE_LABEL, closingSoon, dateLabel, daysUntil, filterEvents, monthGrid, monthLabel, onDay, shiftMonth, upcoming, writeFilters, type EventFilters, type NectaEvent } from "../lib/event-core";
import AddToCalendar from "./AddToCalendar";
import { EventFacts, EventTags } from "./EventBits";

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEK_FULL = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const href = (e: NectaEvent) => `/news/${encodeURIComponent(e.slug)}`;

/** Mesmo corte do `md:` abaixo. O servidor não sabe a largura, então a tela corrige depois de hidratar. */
const query = "(max-width: 767px)";
const isMobile = () => window.matchMedia(query).matches;
const watchMobile = (cb: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export default function EventsView({ events, state, initial, today }: { events: NectaEvent[]; state: EventsState; initial: EventFilters; today: string }) {
  const [f, setF] = useState(initial);
  const [past, setPast] = useState(false);
  const mobile = useSyncExternalStore(watchMobile, isMobile, () => false);
  const set = (p: Partial<EventFilters>) => {
    const next = { ...f, ...p };
    setF(next);
    window.history.replaceState(null, "", `/eventos${writeFilters(next)}`);
  };
  const found = useMemo(() => filterEvents(events, f), [events, f]);
  const next = useMemo(() => upcoming(found, today), [found, today]);
  const closing = useMemo(() => closingSoon(found, today), [found, today]);
  // Sem mês na URL: o atual ou, se ele não tem mais nada, o do próximo evento.
  const month = f.month ?? [today.slice(0, 7), next[0]?.start.slice(0, 7) ?? ""].sort().at(-1)!;
  const older = useMemo(() => found.filter((e) => e.end < today).reverse(), [found, today]);
  const filtering = !!(f.q || f.league || f.type || f.uf || f.format);
  // Só oferece o que existe na lista, para nenhum filtro levar ao vazio de cara.
  const have = <K extends "league" | "uf" | "type" | "format">(k: K) => [...new Set([...events.map((e) => e[k]), f[k]])].filter((x): x is NonNullable<NectaEvent[K]> => !!x).sort();

  if (state === "error" || state === "off")
    return (
      <InlineAlert
        type="warning"
        title="Não conseguimos carregar os eventos agora"
        action={
          <ToolButton size="sm" onClick={() => window.location.reload()}>
            Tentar de novo
          </ToolButton>
        }
      >
        O NECTA, de onde vêm as datas, não respondeu. Os compromissos que você já guardou continuam no seu calendário.
      </InlineAlert>
    );
  if (!events.length)
    return (
      <ToolEmpty
        icon={<CalendarSearch />}
        title="Ainda não há eventos com data publicada"
        description="Assim que uma etapa ou inscrição for publicada no NECTA, ela aparece aqui."
        action={
          <Link href="/news" className={toolButton()}>
            Ver notícias
          </Link>
        }
      />
    );

  const list = (
    <div className="space-y-6">
      {!next.length ? (
        <ToolEmpty icon={<CalendarSearch />} title={filtering ? "Nenhum evento com esses filtros" : "Nenhum evento à frente"} description={filtering ? "Tire um filtro ou mude a busca." : "Os que já passaram estão logo abaixo."} />
      ) : (
        <ol className="space-y-3">
          {next.map((e) => (
            <EventRow key={e.slug} event={e} today={today} />
          ))}
        </ol>
      )}
      {older.length > 0 && (
        <div className="space-y-3">
          <ToolButton variant="ghost" aria-expanded={past} onClick={() => setPast(!past)}>
            {past ? "Esconder" : "Mostrar"} {older.length === 1 ? "1 que já passou" : `${older.length} que já passaram`}
          </ToolButton>
          {past && (
            <ol className="space-y-3">
              {older.map((e) => (
                <EventRow key={e.slug} event={e} today={today} />
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
  const grid = <Month month={month} today={today} events={found} onMonth={(m) => set({ month: m })} />;

  return (
    <div className="space-y-8">
      {closing.length > 0 && (
        <section aria-labelledby="fecham" className="rounded-tl-3xl rounded-br-3xl bg-accent p-5 text-accent-content sm:p-6">
          <h2 id="fecham" className="text-lg font-bold">
            Inscrições terminando
          </h2>
          <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {closing.slice(0, 6).map((e) => {
              const n = daysUntil(e.registrationDeadline!, today);
              return (
                <li key={e.slug} className="flex items-baseline justify-between gap-3">
                  <Link href={href(e)} className="min-w-0 truncate font-semibold underline-offset-4 hover:underline">
                    {e.title}
                  </Link>
                  <span className="shrink-0 text-sm tabular-nums">{n === 0 ? "hoje" : n === 1 ? "amanhã" : `${n} dias`}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div role="search" aria-label="Filtrar eventos" className="flex flex-wrap items-center gap-2">
        <ToolInput type="search" icon={<Search />} aria-label="Buscar evento" placeholder="Buscar por nome, cidade ou etapa" className="h-10 w-full sm:w-72" value={f.q} onChange={(e) => set({ q: e.target.value })} />
        <ToolSelectBox className="w-[calc(50%-0.25rem)] sm:w-auto" aria-label="Liga" value={f.league ?? ""} onChange={(e) => set({ league: (e.target.value || null) as EventFilters["league"] })}>
          <option value="">Todas as ligas</option>
          {have("league").map((l) => (
            <option key={l}>{l}</option>
          ))}
        </ToolSelectBox>
        <ToolSelectBox className="w-[calc(50%-0.25rem)] sm:w-auto" aria-label="Tipo" value={f.type ?? ""} onChange={(e) => set({ type: (e.target.value || null) as EventFilters["type"] })}>
          <option value="">Todos os tipos</option>
          {EVENT_TYPES.filter((t) => have("type").includes(t)).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </ToolSelectBox>
        <ToolSelectBox className="w-[calc(50%-0.25rem)] sm:w-auto" aria-label="Estado" value={f.uf ?? ""} onChange={(e) => set({ uf: e.target.value || null })}>
          <option value="">Todos os estados</option>
          {have("uf").map((u) => (
            <option key={u}>{u}</option>
          ))}
        </ToolSelectBox>
        <ToolSelectBox className="w-[calc(50%-0.25rem)] sm:w-auto" aria-label="Formato" value={f.format ?? ""} onChange={(e) => set({ format: (e.target.value || null) as EventFilters["format"] })}>
          <option value="">Qualquer formato</option>
          {EVENT_FORMATS.filter((x) => have("format").includes(x)).map((x) => (
            <option key={x} value={x}>
              {FORMAT_LABEL[x]}
            </option>
          ))}
        </ToolSelectBox>
        {filtering && (
          <ToolButton variant="ghost" icon={<X />} onClick={() => set({ q: "", league: null, type: null, uf: null, format: null })}>
            Limpar
          </ToolButton>
        )}
        <Segmented
          className="ml-auto"
          label="Visão"
          value={f.view ?? (mobile ? "lista" : "mes")}
          onChange={(view) => set({ view })}
          options={[
            { value: "mes", label: "Mês", icon: <CalendarDays /> },
            { value: "lista", label: "Lista", icon: <List /> },
          ]}
        />
      </div>
      <p role="status" className="sr-only">
        {found.length === 1 ? "1 evento encontrado" : `${found.length} eventos encontrados`}
      </p>

      {/* Sem escolha na URL, o CSS decide: Lista no celular, Mês em tela larga. Nada pisca ao carregar. */}
      {f.view === "lista" ? (
        list
      ) : f.view === "mes" ? (
        grid
      ) : (
        <>
          <div className="md:hidden">{list}</div>
          <div className="hidden md:block">{grid}</div>
        </>
      )}
    </div>
  );
}

function EventRow({ event: e, today }: { event: NectaEvent; today: string }) {
  const month = new Date(`${e.start}T00:00:00Z`).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");
  return (
    <li className={cn("flex gap-4 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4 sm:gap-6 sm:p-5", e.end < today && "opacity-75")}>
      <div aria-hidden className={cn("w-14 shrink-0 text-center", e.status === "cancelado" && "line-through opacity-60")}>
        <span className="block text-3xl font-black leading-none tabular-nums">{Number(e.start.slice(8))}</span>
        <span className="text-sm">{month}</span>
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <EventTags event={e} />
        <h3 className="break-words text-lg font-bold leading-snug">
          <Link href={href(e)} className="hover:text-primary">
            {e.title}
          </Link>
        </h3>
        <EventFacts event={e} today={today} />
        <div className="flex flex-wrap items-center gap-2">
          <AddToCalendar slug={e.slug} title={e.title} canceled={e.status === "cancelado"} />
          {e.url && (
            <a href={e.url} target="_blank" rel="noopener noreferrer" className={toolButton({ variant: "ghost" })}>
              <ExternalLink size={16} aria-hidden /> Página oficial
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

function Month({ month, today, events, onMonth }: { month: string; today: string; events: NectaEvent[]; onMonth: (m: string) => void }) {
  const [day, setDay] = useState<string | null>(null);
  const weeks = monthGrid(month);
  const count = events.filter((e) => e.start.slice(0, 7) <= month && e.end.slice(0, 7) >= month).length;
  const go = (m: string) => {
    setDay(null);
    onMonth(m);
  };
  const shown = day ? events.filter((e) => onDay(e, day)) : [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 aria-live="polite" className="min-w-52 text-2xl font-bold first-letter:uppercase">
          {monthLabel(month)}
        </h2>
        <IconButton label="Mês anterior" icon={<ChevronLeft />} onClick={() => go(shiftMonth(month, -1))} />
        <IconButton label="Próximo mês" icon={<ChevronRight />} onClick={() => go(shiftMonth(month, 1))} />
        {month !== today.slice(0, 7) && (
          <ToolButton variant="ghost" onClick={() => go(today.slice(0, 7))}>
            Hoje
          </ToolButton>
        )}
        <span className="text-sm text-base-content/70">{count === 0 ? "Nada neste mês" : count === 1 ? "1 evento" : `${count} eventos`}</span>
      </div>
      <div className="relative overflow-x-auto rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
        <table className="w-full min-w-[640px] table-fixed border-collapse">
          <thead>
            <tr>
              {WEEK.map((w, i) => (
                <th key={w} scope="col" abbr={WEEK_FULL[i]} className="border-b border-base-300 p-2 text-left text-xs font-semibold text-base-content/70">
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((d) => {
                  const here = events.filter((e) => onDay(e, d));
                  const out = d.slice(0, 7) !== month;
                  return (
                    <td key={d} className={cn("h-28 border-b border-r border-base-300 p-1.5 align-top last:border-r-0", out && "bg-base-200/50 text-base-content/60")}>
                      <span className={cn("inline-grid size-6 place-items-center rounded-md font-mono text-xs", d === today && "bg-primary font-bold text-primary-content")}>
                        {Number(d.slice(8))}
                        {d === today && <span className="sr-only">, hoje</span>}
                      </span>
                      <ul className="mt-1 space-y-1">
                        {here.slice(0, 2).map((e) => (
                          <li key={e.slug}>
                            <Link
                              href={href(e)}
                              title={`${e.title}, ${dateLabel(e)}`}
                              className={cn(
                                "block truncate rounded-md px-1.5 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                                e.status === "cancelado" ? "bg-base-200 line-through" : e.status === "confirmado" ? "bg-secondary text-secondary-content" : "border border-dashed border-secondary",
                              )}
                            >
                              {e.startTime && d === e.start ? `${e.startTime} ` : ""}
                              {e.title}
                              {e.status !== "confirmado" && <span className="sr-only"> ({e.status === "a_confirmar" ? "a confirmar" : e.status})</span>}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      {here.length > 0 && (
                        <button type="button" aria-pressed={day === d} onClick={() => setDay(day === d ? null : d)} className="mt-1 rounded px-1 text-xs underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                          {here.length > 2 ? `Ver os ${here.length}` : "Detalhes"}
                          <span className="sr-only"> do dia {Number(d.slice(8))}</span>
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {day && shown.length > 0 && (
        <section aria-label={`Eventos de ${dateLabel({ start: day, end: day })}`} className="space-y-3">
          <h3 className="text-lg font-bold">{dateLabel({ start: day, end: day })}</h3>
          <ol className="space-y-3">
            {shown.map((e) => (
              <EventRow key={e.slug} event={e} today={today} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
