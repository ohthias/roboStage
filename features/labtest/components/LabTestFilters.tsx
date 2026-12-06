"use client";

import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownUp, CalendarDays, Check, ChevronDown, Layers, Search, Trophy, X } from "lucide-react";
import { ToolButton, ToolInput, ToolSwitch } from "@/components/stage/tool/Tool";
import { Kbd } from "@/components/stage/core/Typography";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { MODE_META, STATUS_META, type ModeKey } from "@/features/labtest/lib/catalog";
import {
  LIST_SORT_LABEL,
  activeListFilterCount,
  listHref,
  type ListFilters,
  type ListParams,
  type ListSort,
  type ListStatus,
} from "@/features/labtest/lib/list-filters";
import { closeDropdown, filterMenu, filterMenuTitle, filterOption, filterPill } from "./filter-styles";


/**
 * Barra de filtros da lista do LabTest. Cada escolha vira parâmetro na URL
 * (a página filtra no servidor); a busca espera o usuário parar de digitar.
 */
export function LabTestFilters({
  filters,
  params,
  seasons,
  shown,
  total,
}: {
  filters: ListFilters;
  /** Parâmetros atuais da URL (para preservar visualização etc.). */
  params: ListParams;
  seasons: string[];
  shown: number;
  total: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(filters.q);
  const count = activeListFilterCount(filters);
  const invalidDateRange = Boolean(filters.from && filters.to && filters.from > filters.to);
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

  const ModeIcon = filters.mode ? MODE_META[filters.mode].icon : Layers;

  return (
    <div
      role="toolbar"
      aria-label="Filtrar testes"
      aria-busy={pending}
      className={`flex flex-wrap items-center gap-2 border-y border-base-300/70 py-2.5 transition-opacity ${pending ? "opacity-70" : ""}`}
    >
      <ToolInput
        ref={searchRef}
        type="search"
        aria-label="Buscar testes"
        icon={<Search />}
        suffix={<Kbd>/</Kbd>}
        className="w-full sm:w-64"
        placeholder="Buscar testes"
        title="Busca por nome, descrição ou temporada"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.blur(), setQ(""))}
      />

      {/* Modo */}
      <div className="dropdown">
        <button type="button" tabIndex={0} className={filterPill(Boolean(filters.mode))}>
          <ModeIcon size={13} className="opacity-70" />
          {filters.mode ? MODE_META[filters.mode].label : "Modo"}
          <ChevronDown size={12} className="opacity-50" />
        </button>
        <ul tabIndex={0} className={`${filterMenu} w-60`}>
          <li className={filterMenuTitle}>Modo</li>
          <li>
            <button type="button" className={filterOption(!filters.mode)} onClick={() => pick({ modo: undefined })}>
              Todos os modos {!filters.mode && <Check size={14} />}
            </button>
          </li>
          {(Object.entries(MODE_META) as [ModeKey, (typeof MODE_META)[ModeKey]][]).map(([key, meta]) => {
            const Icon = meta.icon;
            const active = filters.mode === key;
            return (
              <li key={key}>
                <button type="button" className={filterOption(active)} onClick={() => pick({ modo: key })}>
                  <span className="inline-flex items-center gap-2">
                    <Icon size={14} className="opacity-70" /> {meta.label}
                  </span>
                  {active && <Check size={14} />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Status */}
      <div className="dropdown">
        <button type="button" tabIndex={0} className={filterPill(Boolean(filters.status))}>
          {filters.status ? STATUS_META[filters.status].label : "Status"}
          <ChevronDown size={12} className="opacity-50" />
        </button>
        <ul tabIndex={0} className={`${filterMenu} w-48`}>
          <li className={filterMenuTitle}>Status</li>
          <li>
            <button type="button" className={filterOption(!filters.status)} onClick={() => pick({ status: undefined })}>
              Todos {!filters.status && <Check size={14} />}
            </button>
          </li>
          {(Object.entries(STATUS_META) as [ListStatus, (typeof STATUS_META)[ListStatus]][]).map(([key, meta]) => (
            <li key={key}>
              <button type="button" className={filterOption(filters.status === key)} onClick={() => pick({ status: key })}>
                {meta.label}
                {filters.status === key && <Check size={14} />}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Temporada (só aparece se algum teste tiver) */}
      {seasons.length > 0 && (
        <div className="dropdown">
          <button type="button" tabIndex={0} className={filterPill(Boolean(filters.season))}>
            <Trophy size={13} className="opacity-70" />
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

      {/* Período */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-base-300 bg-base-100 px-2 py-1">
        <CalendarDays size={14} className="text-base-content/55" />
        <label className="sr-only" htmlFor="test-date-field">Data usada no filtro</label>
        <select
          id="test-date-field"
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

      {/* Nunca executados */}
      <ToolSwitch
        label="Nunca executados"
        checked={filters.neverRun}
        onChange={(on) => go({ novos: on ? "1" : undefined })}
        className="flex-row-reverse rounded-md border border-base-300 bg-base-100 px-2.5"
      />

      {count > 0 && (
        <ToolButton
          variant="ghost"
          size="xs"
          icon={<X />}
          className="text-base-content/60 hover:text-error"
          onClick={() => {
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
            });
          }}
        >
          Limpar ({count})
        </ToolButton>
      )}

      <div className="ml-auto flex items-center gap-3">
        <span className="text-xs text-base-content/50" aria-live="polite">
          <b className="font-mono font-semibold text-base-content">{shown}</b>
          <span className="font-mono">/{total}</span> testes
        </span>

        {/* Ordem */}
        <div className="dropdown dropdown-end">
          <button type="button" tabIndex={0} className={filterPill(filters.sort !== "recente")}>
            <ArrowDownUp size={13} className="opacity-70" />
            {LIST_SORT_LABEL[filters.sort]}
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
      </div>
    </div>
  );
}
