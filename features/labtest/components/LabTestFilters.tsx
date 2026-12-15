"use client";

import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp,
  CalendarDays,
  Check,
  ChevronDown,
  Grid2X2,
  List,
  ListFilter,
  Search,
  Trophy,
  X,
} from "lucide-react";
import { Segmented, ToolButton, ToolInput, ToolSwitch } from "@/components/stage/tool/Tool";
import { Kbd } from "@/components/stage/core/Typography";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { MODE_META, STATUS_META } from "@/features/labtest/lib/catalog";
import { LABTEST_MODES } from "@/features/labtest/modes";
import { allModalities, getModality } from "@/features/labtest/competitions/registry";
import {
  LIST_SORT_LABEL,
  activeListFilterCount,
  listHref,
  type ListFilters,
  type ListParams,
  type ListSort,
} from "@/features/labtest/lib/list-filters";
import { closeDropdown, filterMenu, filterMenuTitle, filterOption, filterPill } from "./filter-styles";

type ModeChoice = "" | "runs" | "calibrabot" | "custom";

const MODE_OPTIONS: { value: ModeChoice; label: string }[] = [
  { value: "", label: "Todos" },
  ...LABTEST_MODES.map((m) => ({ value: m.filter as ModeChoice, label: m.label })),
];

/** Valor do modo na URL: "runs" é o identificador legado do Competitivo. */
const modeParam = (v: ModeChoice) => (v === "" ? undefined : v === "runs" ? "competitivo" : v);

const fmtDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

/**
 * Barra de filtros da lista do LabTest. Cada escolha vira parâmetro na URL
 * (a página filtra no servidor); a busca espera o usuário parar de digitar.
 * O status fica nas abas acima da lista (`StatusTabs`).
 */
export function LabTestFilters({
  filters,
  params,
  seasons,
  shown,
  total,
  viewMode,
}: {
  filters: ListFilters;
  /** Parâmetros atuais da URL (para preservar visualização etc.). */
  params: ListParams;
  seasons: string[];
  shown: number;
  total: number;
  viewMode: "grid" | "list";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const count = activeListFilterCount(filters);
  const invalidDateRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const extraActive = (filters.from || filters.to ? 1 : 0) + (filters.neverRun ? 1 : 0);
  const [moreOpen, setMoreOpen] = useState(extraActive > 0);
  const searchRef = useRef<HTMLInputElement>(null);
  // "/" leva direto para a busca.
  useHotkey("/", () => searchRef.current?.focus());

  const go = (patch: ListParams) => {
    // Qualquer filtro novo volta para a primeira página.
    start(() => router.replace(listHref(params, { ...patch, pagina: undefined }), { scroll: false }));
  };

  // Busca com espera curta; ignora quando o valor já é o da URL.
  const search = useEffectEvent((value: string) => go({ q: value.trim() || undefined }));
  useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => search(q), 300);
    return () => clearTimeout(t);
  }, [q, filters.q]);

  const pick = (patch: ListParams) => {
    go(patch);
    closeDropdown();
  };

  const modeValue: ModeChoice =
    filters.mode === "individual" ? "calibrabot" : ((filters.mode ?? "") as ModeChoice);
  const showCompetition = modeValue === "" || modeValue === "runs";
  const competitionName = filters.competition
    ? getModality(...(filters.competition.split("/") as [string, string]))?.name
    : null;

  // Chips do que está aplicado (status fica nas abas, mas também aparece aqui).
  const chips: { key: string; label: string; clear: ListParams }[] = [
    ...(filters.q ? [{ key: "q", label: `“${filters.q}”`, clear: { q: undefined } }] : []),
    ...(filters.mode ? [{ key: "modo", label: `Modo: ${MODE_META[filters.mode].label}`, clear: { modo: undefined } }] : []),
    ...(competitionName ? [{ key: "comp", label: competitionName, clear: { competicao: undefined } }] : []),
    ...(filters.status ? [{ key: "status", label: `Status: ${STATUS_META[filters.status].label}`, clear: { status: undefined } }] : []),
    ...(filters.season ? [{ key: "season", label: `Temporada ${filters.season.toUpperCase()}`, clear: { temporada: undefined } }] : []),
    ...(filters.from || filters.to
      ? [
          {
            key: "period",
            label: `${filters.dateField === "conclusao" ? "Concluídos" : "Criados"} ${
              filters.from && filters.to
                ? `de ${fmtDay(filters.from)} a ${fmtDay(filters.to)}`
                : filters.from
                  ? `desde ${fmtDay(filters.from)}`
                  : `até ${fmtDay(filters.to!)}`
            }`,
            clear: { de: undefined, ate: undefined, data: undefined },
          },
        ]
      : []),
    ...(filters.neverRun ? [{ key: "never", label: "Nunca executados", clear: { novos: undefined } }] : []),
  ];

  const clearAll = () => {
    setQ("");
    go({
      q: undefined,
      modo: undefined,
      status: undefined,
      temporada: undefined,
      novos: undefined,
      data: undefined,
      de: undefined,
      ate: undefined,
      competicao: undefined,
    });
  };

  return (
    <div
      role="toolbar"
      aria-label="Filtrar testes"
      aria-busy={pending}
      className={`flex flex-col gap-2.5 transition-opacity ${pending ? "opacity-70" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ToolInput
          ref={searchRef}
          type="search"
          aria-label="Buscar testes"
          icon={<Search />}
          suffix={<Kbd>/</Kbd>}
          className="w-full sm:w-64"
          placeholder="Buscar por nome, descrição ou temporada"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.blur(), setQ(""))}
        />

        <Segmented<ModeChoice>
          label="Modo"
          value={modeValue}
          onChange={(v) => go({ modo: modeParam(v), ...(v === "runs" || v === "" ? {} : { competicao: undefined }) })}
          options={MODE_OPTIONS}
          className="max-w-full overflow-x-auto"
        />

        {/* Competição (Competitivo) */}
        {showCompetition && (
          <div className="dropdown">
            <button type="button" tabIndex={0} className={filterPill(Boolean(filters.competition))}>
              <Trophy size={13} className="opacity-70" />
              {competitionName ?? "Competição"}
              <ChevronDown size={12} className="opacity-50" />
            </button>
            <ul tabIndex={0} className={`${filterMenu} w-60`}>
              <li className={filterMenuTitle}>Competição</li>
              <li>
                <button type="button" className={filterOption(!filters.competition)} onClick={() => pick({ competicao: undefined })}>
                  Todas {!filters.competition && <Check size={14} />}
                </button>
              </li>
              {allModalities().map(({ competition, modality }) => {
                const key = `${competition.id}/${modality.id}`;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      className={filterOption(filters.competition === key)}
                      onClick={() => pick({ competicao: key, modo: "competitivo" })}
                    >
                      {modality.name}
                      {filters.competition === key && <Check size={14} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Temporada (só aparece se algum teste tiver) */}
        {seasons.length > 0 && (
          <div className="dropdown">
            <button type="button" tabIndex={0} className={filterPill(Boolean(filters.season))}>
              <CalendarDays size={13} className="opacity-70" />
              <span className={filters.season ? "font-mono uppercase" : ""}>{filters.season ?? "Temporada"}</span>
              <ChevronDown size={12} className="opacity-50" />
            </button>
            <ul tabIndex={0} className={`${filterMenu} max-h-72 w-56 overflow-y-auto`}>
              <li className={filterMenuTitle}>Temporada</li>
              <li>
                <button type="button" className={filterOption(!filters.season)} onClick={() => pick({ temporada: undefined })}>
                  Todas {!filters.season && <Check size={14} />}
                </button>
              </li>
              {seasons.map((s) => (
                <li key={s}>
                  <button type="button" className={filterOption(filters.season === s)} onClick={() => pick({ temporada: s })}>
                    <span className="font-mono text-xs uppercase tracking-wide">{s}</span>
                    {filters.season === s && <Check size={14} />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          className={filterPill(moreOpen || extraActive > 0)}
          aria-expanded={moreOpen}
          aria-controls="labtest-more-filters"
          onClick={() => setMoreOpen((o) => !o)}
        >
          <ListFilter size={13} className="opacity-70" />
          Mais filtros
          {extraActive > 0 && <span className="rounded bg-primary px-1 font-mono text-[10px] text-primary-content">{extraActive}</span>}
        </button>

        <div className="ml-auto flex items-center gap-2">
          {/* Ordem */}
          <div className="dropdown dropdown-end">
            <button type="button" tabIndex={0} className={filterPill(filters.sort !== "recente")}>
              <ArrowDownUp size={13} className="opacity-70" />
              <span className="hidden sm:inline">{LIST_SORT_LABEL[filters.sort]}</span>
              <span className="sm:hidden">Ordem</span>
              <ChevronDown size={12} className="opacity-50" />
            </button>
            <ul tabIndex={0} className={`${filterMenu} w-60`}>
              <li className={filterMenuTitle}>Ordenar por</li>
              {(Object.keys(LIST_SORT_LABEL) as ListSort[]).map((key) => (
                <li key={key}>
                  <button type="button" className={filterOption(filters.sort === key)} onClick={() => pick({ ordem: key })}>
                    {LIST_SORT_LABEL[key]}
                    {filters.sort === key && <Check size={14} />}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <Segmented
            label="Exibição"
            value={viewMode}
            onChange={(v) => router.replace(listHref(params, { visualizacao: v === "grid" ? "grid" : undefined }), { scroll: false })}
            options={[
              { value: "list", icon: <List />, title: "Lista" },
              { value: "grid", icon: <Grid2X2 />, title: "Grade" },
            ]}
          />
        </div>
      </div>

      {moreOpen && (
        <div
          id="labtest-more-filters"
          className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-base-300 bg-base-200/30 p-2 motion-safe:animate-rise"
        >
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-base-300 bg-base-100 px-2 py-1">
            <CalendarDays size={14} className="text-base-content/55" />
            <select
              aria-label="Filtrar pela data de criação ou conclusão"
              className="h-7 bg-transparent text-xs text-base-content outline-none"
              value={filters.dateField}
              onChange={(event) => go({ data: event.target.value })}
            >
              <option value="criacao">Criação</option>
              <option value="conclusao">Conclusão</option>
            </select>
            <input
              type="date"
              aria-label="Data inicial"
              className="h-7 w-[8.5rem] rounded border border-base-300 bg-base-100 px-1.5 text-xs"
              value={filters.from ?? ""}
              onChange={(event) => go({ de: event.target.value || undefined })}
            />
            <span className="text-xs text-base-content/45">até</span>
            <input
              type="date"
              aria-label="Data final"
              className="h-7 w-[8.5rem] rounded border border-base-300 bg-base-100 px-1.5 text-xs"
              value={filters.to ?? ""}
              onChange={(event) => go({ ate: event.target.value || undefined })}
            />
            {invalidDateRange && (
              <span className="w-full text-[11px] text-error">A data inicial deve vir antes da data final.</span>
            )}
          </div>
          <ToolSwitch
            label="Nunca executados"
            checked={filters.neverRun}
            onChange={(on) => go({ novos: on ? "1" : undefined })}
            className="flex-row-reverse rounded-md border border-base-300 bg-base-100 px-2.5"
          />
        </div>
      )}

      <div className="flex min-h-7 flex-wrap items-center gap-1.5" aria-live="polite">
        <span className="mr-1 text-xs text-base-content/55">
          <b className="font-mono font-semibold text-base-content">{shown}</b>
          <span className="font-mono">/{total}</span> {total === 1 ? "teste" : "testes"}
        </span>
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => {
              if (chip.key === "q") setQ("");
              go(chip.clear);
            }}
            className="inline-flex h-6 items-center gap-1 rounded-full border border-primary/30 bg-primary/5 pl-2.5 pr-1.5 text-[11px] font-medium text-primary transition-colors hover:border-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary"
            aria-label={`Remover filtro ${chip.label}`}
          >
            {chip.label}
            <X size={12} />
          </button>
        ))}
        {count > 1 && (
          <ToolButton variant="ghost" size="xs" className="text-base-content/60 hover:text-error" onClick={clearAll}>
            Limpar tudo
          </ToolButton>
        )}
      </div>
    </div>
  );
}
