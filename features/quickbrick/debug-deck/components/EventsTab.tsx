"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, FilterX, Lightbulb, Layers, Search, Star, X } from "lucide-react";
import { Segmented, ToolButton, ToolEmpty, ToolInput, ToolSelect, ToolSwitch, cn } from "@/components/stage";
import { messageSignature } from "../lib/analysis";
import { applyFilter, isFiltered, type EventFilter } from "../lib/filter";
import { SEVERITIES, SEVERITY_LABEL, SEVERITY_RANK } from "../lib/severity";
import { formatTime } from "../lib/time";
import type { Analysis, LogRecord, ParseResult, Severity } from "../types";
import EventDetail from "./EventDetail";
import Timeline from "./Timeline";
import { Mono, SEVERITY_META, SeverityIcon, fmtInt } from "./ui";

const ROW = 34;
const VIEW_HEIGHT = 560;

export default function EventsTab({
  file,
  analysis,
  filter,
  onFilter,
  marked,
  onToggleMark,
  selectedId,
  onSelect,
}: {
  file: ParseResult;
  analysis: Analysis;
  filter: EventFilter;
  onFilter: (f: EventFilter) => void;
  marked: Set<number>;
  onToggleMark: (id: number) => void;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}) {
  const [grouped, setGrouped] = useState(false);
  const [query, setQuery] = useState(filter.query);
  const deferredQuery = useDeferredValue(query);
  const set = (patch: Partial<EventFilter>) => onFilter({ ...filter, ...patch });

  // a busca digitada vai para o filtro sem travar a digitação
  useEffect(() => {
    if (deferredQuery !== filter.query) onFilter({ ...filter, query: deferredQuery });
  }, [deferredQuery]); // eslint-disable-line react-hooks/exhaustive-deps
  // filtro trocado por fora (ex.: clique na Visão geral): o campo acompanha
  const [externalQuery, setExternalQuery] = useState(filter.query);
  if (filter.query !== externalQuery) {
    setExternalQuery(filter.query);
    setQuery(filter.query);
  }

  const visible = useMemo(() => applyFilter(file.records, filter, marked), [file.records, filter, marked]);
  const groups = useMemo(() => {
    if (!grouped) return [];
    const map = new Map<string, { key: string; sample: LogRecord; ids: number[]; severity: Severity }>();
    for (const r of visible) {
      const key = `${r.tag ?? ""}|${messageSignature(r.message)}`;
      const g = map.get(key);
      if (g) {
        g.ids.push(r.id);
        if (SEVERITY_RANK[r.severity] > SEVERITY_RANK[g.severity]) g.severity = r.severity;
      } else map.set(key, { key, sample: r, ids: [r.id], severity: r.severity });
    }
    return [...map.values()].sort((a, b) => b.ids.length - a.ids.length);
  }, [grouped, visible]);

  const rows = grouped ? groups.length : visible.length;
  const selected = selectedId != null ? file.records[selectedId] ?? null : null;

  /* ------------------------------------------- lista virtualizada */
  const scroller = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  // novos filtros voltam a lista para o topo (a chave remonta o contêiner rolável)
  const [listVersion, setListVersion] = useState(0);
  const [lastView, setLastView] = useState({ filter, grouped });
  if (lastView.filter !== filter || lastView.grouped !== grouped) {
    setLastView({ filter, grouped });
    setListVersion((v) => v + 1);
    setScrollTop(0);
  }
  const first = Math.max(0, Math.floor(scrollTop / ROW) - 8);
  const last = Math.min(rows, Math.ceil((scrollTop + VIEW_HEIGHT) / ROW) + 8);

  const indexOfSelected = selected && !grouped ? visible.findIndex((r) => r.id === selected.id) : -1;
  const scrollIntoView = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const top = i * ROW;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW - el.clientHeight;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (grouped || !visible.length) return;
    let i = indexOfSelected;
    if (e.key === "ArrowDown") i = Math.min(visible.length - 1, i + 1);
    else if (e.key === "ArrowUp") i = Math.max(0, i - 1);
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = visible.length - 1;
    else if (e.key === "PageDown") i = Math.min(visible.length - 1, i + Math.floor(VIEW_HEIGHT / ROW));
    else if (e.key === "PageUp") i = Math.max(0, i - Math.floor(VIEW_HEIGHT / ROW));
    else if ((e.key === "m" || e.key === "M") && selected) {
      e.preventDefault();
      onToggleMark(selected.id);
      return;
    } else if (e.key === "Escape" && selected) {
      onSelect(null);
      return;
    } else return;
    e.preventDefault();
    if (i < 0) i = 0;
    onSelect(visible[i].id);
    scrollIntoView(i);
  };

  const toggleSeverity = (s: Severity) => set({ severities: filter.severities.includes(s) ? filter.severities.filter((x) => x !== s) : [...filter.severities, s] });
  const sevPresent = SEVERITIES.filter((s) => analysis.bySeverity[s] > 0);
  const range = analysis.timeRange;
  const fmt = (t: number) => formatTime(t, file.logClock, file.logTimeUnit);

  return (
    <div className="space-y-3">
      {/* ------------------------------------------- filtros */}
      <div className="space-y-2 rounded-lg border border-base-300 bg-base-100 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <ToolInput
            icon={<Search />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar mensagem, tag ou componente"
            aria-label="Pesquisar nos registros"
            className="min-w-56 flex-1"
            type="search"
          />
          <ToolSelect value={filter.tag ?? ""} onChange={(e) => set({ tag: e.target.value || null })} aria-label="Filtrar por tag" className="w-44">
            <option value="">Todas as tags</option>
            {analysis.topTags.map((t) => (
              <option key={t.tag} value={t.tag}>
                {t.tag} ({fmtInt(t.count)})
              </option>
            ))}
          </ToolSelect>
          <Segmented
            size="xs"
            label="Ordem cronológica"
            value={filter.order}
            onChange={(order) => set({ order })}
            options={[
              { value: "asc", icon: <ArrowDownWideNarrow />, title: "Mais antigos primeiro" },
              { value: "desc", icon: <ArrowUpNarrowWide />, title: "Mais recentes primeiro" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por severidade">
          {sevPresent.map((s) => {
            const on = filter.severities.includes(s);
            const Icon = SEVERITY_META[s].icon;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSeverity(s)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                  on ? "border-base-content/40 bg-base-content/[0.06]" : "border-base-300 bg-base-100 text-base-content/70 hover:border-base-content/30",
                )}
              >
                <Icon aria-hidden className={cn("size-3.5", SEVERITY_META[s].text)} />
                {SEVERITY_LABEL[s]}
                <span className="font-mono text-[11px] text-base-content/45">{fmtInt(analysis.bySeverity[s])}</span>
              </button>
            );
          })}
          <span className="flex-1" />
          <ToolSwitch label="Agrupar repetidas" checked={grouped} onChange={setGrouped} className="py-0" />
          <ToolSwitch label={`Só marcados (${marked.size})`} checked={filter.markedOnly} onChange={(markedOnly) => set({ markedOnly })} className="py-0" />
        </div>

        {range && (
          <details className="group" open={!!filter.range}>
            <summary className="cursor-pointer list-none text-[12px] font-semibold text-base-content/65 hover:text-base-content [&::-webkit-details-marker]:hidden">
              <span className="underline decoration-dotted underline-offset-2">Filtrar por intervalo de tempo</span>
            </summary>
            <div className="pt-2">
              <Timeline key={filter.range ? "r" : "all"} records={file.records} range={range} clock={file.logClock} unit={file.logTimeUnit} height={110} brush onPickRange={(r) => set({ range: r })} />
            </div>
          </details>
        )}

        {isFiltered(filter) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {filter.range && (
              <Chip onRemove={() => set({ range: null })}>
                Intervalo: <Mono>{fmt(filter.range[0])}</Mono> – <Mono>{fmt(filter.range[1])}</Mono>
              </Chip>
            )}
            {filter.ids && <Chip onRemove={() => set({ ids: null, idsLabel: null })}>{filter.idsLabel ?? `${fmtInt(filter.ids.length)} registros selecionados`}</Chip>}
            {filter.tag && <Chip onRemove={() => set({ tag: null })}>Tag: {filter.tag}</Chip>}
            <ToolButton size="xs" variant="ghost" icon={<FilterX />} onClick={() => onFilter({ ...filter, query: "", severities: [], tag: null, range: null, ids: null, idsLabel: null, markedOnly: false })}>
              Limpar filtros
            </ToolButton>
          </div>
        )}
      </div>

      <p className="text-[12px] text-base-content/60" aria-live="polite">
        {grouped ? `${fmtInt(groups.length)} mensagens distintas em ${fmtInt(visible.length)} registros` : `${fmtInt(visible.length)} de ${fmtInt(file.records.length)} registros`}
        {!grouped && visible.length > 0 && " · ↑ ↓ navegam, M marca"}
      </p>

      {/* ------------------------------------------- lista + painel */}
      <div className={cn("grid gap-3", selected && "lg:grid-cols-[minmax(0,1fr)_26rem]")}>
        <div className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
          {rows === 0 ? (
            <ToolEmpty className="m-3" icon={<Search />} title="Nenhum registro com esses filtros" description="Remova algum filtro ou pesquise outro termo." />
          ) : (
            <div
              key={listVersion}
              ref={scroller}
              role="listbox"
              aria-label={grouped ? "Mensagens agrupadas" : "Registros do log"}
              aria-activedescendant={!grouped && selected ? `dd-row-${selected.id}` : undefined}
              tabIndex={0}
              onKeyDown={onKeyDown}
              onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
              className="relative overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              style={{ height: Math.min(VIEW_HEIGHT, rows * ROW + 2) }}
            >
              <div style={{ height: rows * ROW }} className="relative">
                {grouped
                  ? groups.slice(first, last).map((g, k) => (
                      <button
                        key={g.key}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          setGrouped(false);
                          set({ ids: g.ids, idsLabel: `${fmtInt(g.ids.length)}× ${g.sample.message.split("\n", 1)[0].slice(0, 60)}` });
                        }}
                        style={{ top: (first + k) * ROW, height: ROW }}
                        className="absolute inset-x-0 flex items-center gap-2 border-b border-base-300/70 px-2.5 text-left hover:bg-base-content/[0.03]"
                      >
                        <SeverityIcon severity={g.severity} />
                        <span className="w-12 shrink-0 rounded bg-base-200 px-1 text-center font-mono text-[11px] font-bold tabular-nums">{fmtInt(g.ids.length)}×</span>
                        <Mono className="w-28 shrink-0 truncate text-base-content/55">{g.sample.tag ?? "—"}</Mono>
                        <Mono className="min-w-0 flex-1 truncate">{g.sample.message.split("\n", 1)[0]}</Mono>
                      </button>
                    ))
                  : visible.slice(first, last).map((r, k) => {
                      const isSel = r.id === selected?.id;
                      const isMarked = marked.has(r.id);
                      const extra = r.lineEnd - r.line;
                      return (
                        <div
                          key={r.id}
                          id={`dd-row-${r.id}`}
                          role="option"
                          aria-selected={isSel}
                          onClick={() => onSelect(r.id)}
                          style={{ top: (first + k) * ROW, height: ROW }}
                          className={cn(
                            "absolute inset-x-0 flex cursor-pointer items-center gap-2 border-b border-l-2 border-b-base-300/70 px-2 text-left",
                            isSel ? "border-l-primary bg-primary/[0.08]" : "border-l-transparent hover:bg-base-content/[0.03]",
                            !r.parsed && "bg-base-200/40",
                          )}
                        >
                          <span
                            aria-hidden
                            title={isMarked ? "Desmarcar" : "Marcar"}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleMark(r.id);
                            }}
                            className={cn("grid size-5 shrink-0 place-items-center rounded hover:bg-base-content/10", isMarked ? "text-warning" : "text-base-content/20")}
                          >
                            <Star className={cn("size-3.5", isMarked && "fill-current")} />
                          </span>
                          <SeverityIcon severity={r.severity} />
                          <span className="sr-only">{SEVERITY_LABEL[r.severity]}{isMarked ? ", marcado" : ""}</span>
                          <Mono className="hidden w-[9.5rem] shrink-0 truncate text-base-content/55 sm:block">{r.timeText ?? `linha ${r.line}`}</Mono>
                          <Mono className="hidden w-32 shrink-0 truncate text-base-content/65 md:block">{r.tag ?? (r.parsed ? "—" : "bruto")}</Mono>
                          <Mono className={cn("min-w-0 flex-1 truncate", (r.severity === "error" || r.severity === "fatal") && "text-error")}>{r.message.split("\n", 1)[0]}</Mono>
                          {extra > 0 && <span className="hidden shrink-0 rounded bg-base-200 px-1 font-mono text-[10px] text-base-content/55 sm:inline">+{extra} linhas</span>}
                          {r.rules.length > 0 && <Lightbulb aria-label="Há pistas do assistente" className="size-3.5 shrink-0 text-info" />}
                        </div>
                      );
                    })}
              </div>
            </div>
          )}
          {grouped && (
            <p className="flex items-center gap-1.5 border-t border-base-300 px-3 py-1.5 text-[11px] text-base-content/50">
              <Layers size={12} /> Clique numa mensagem para ver todas as ocorrências.
            </p>
          )}
        </div>

        {selected && (
          <aside aria-label="Detalhes do registro" className="fixed inset-x-0 bottom-0 z-40 h-[75vh] overflow-hidden rounded-t-xl border border-base-300 bg-base-100 shadow-2xl lg:static lg:z-auto lg:h-[562px] lg:rounded-lg lg:shadow-none">
            <EventDetail record={selected} records={file.records} marked={marked.has(selected.id)} onToggleMark={() => onToggleMark(selected.id)} onSelect={(id) => onSelect(id)} onClose={() => onSelect(null)} />
          </aside>
        )}
      </div>
    </div>
  );
}

function Chip({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <span className="inline-flex h-6 max-w-full items-center gap-1 rounded-md border border-primary/30 bg-primary/[0.07] pl-2 pr-0.5 text-[11px] font-semibold">
      <span className="truncate">{children}</span>
      <button type="button" onClick={onRemove} aria-label="Remover filtro" className="grid size-5 place-items-center rounded hover:bg-base-content/10">
        <X size={12} />
      </button>
    </span>
  );
}
