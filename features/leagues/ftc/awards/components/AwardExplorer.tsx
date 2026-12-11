"use client";

import { useCallback, useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { Crown, Info, RotateCcw, Search, ShieldCheck, Sparkles, X } from "lucide-react";

import { IconButton, InlineAlert, Panel, Segmented, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput, ToolScope, cn, useToolConfirm } from "@/components/stage";
import {
  AWARD_CATEGORIES,
  CATEGORY_ORDER,
  countByCategory,
  filterAwards,
  getAwardSeason,
  type Award,
  type AwardSeason,
  type CategoryFilter,
} from "@/features/leagues/ftc/awards/lib/awards";
import { resetAllChecklists, useAllChecklists } from "@/features/leagues/ftc/awards/lib/storage";

import { AwardDetail, OfficialMark, SuggestionMark } from "./AwardDetail";
import { AWARD_ICONS, CATEGORY_TILE, PORTFOLIO_LABEL } from "./meta";

const DESKTOP = "(min-width: 1024px)";
const PARAM = "premio";

function useMediaQuery(query: string): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => null,
  );
}

export default function AwardExplorer({ seasonKey }: { seasonKey: string }) {
  const found = getAwardSeason(seasonKey);
  if (!found) throw new Error(`Temporada de prêmios desconhecida: ${seasonKey}`);
  const season: AwardSeason = found;
  const awards = season.awards;

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** null = ainda não sabemos (servidor / antes de hidratar). */
  const isDesktop = useMediaQuery(DESKTOP);

  const progress = useAllChecklists(season.key, awards);
  const { confirm, dialog } = useToolConfirm();
  const searchId = useId();
  const headingId = useId();

  const results = useMemo(() => filterAwards(awards, query, category), [awards, query, category]);
  const counts = useMemo(() => countByCategory(awards), [awards]);
  const selected = awards.find((a) => a.id === selectedId) ?? null;
  const anyProgress = Object.values(progress).some((n) => n > 0);

  // Prêmio do link (?premio=), lido depois de montar para não divergir do servidor.
  useEffect(() => {
    const openFromUrl = () => {
      const fromUrl = new URLSearchParams(window.location.search).get(PARAM);
      if (fromUrl && awards.some((a) => a.id === fromUrl)) setSelectedId(fromUrl);
    };
    openFromUrl();
  }, [awards]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    try {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set(PARAM, id);
      else url.searchParams.delete(PARAM);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* sem history: segue sem o link */
    }
  }, []);

  async function handleResetAll() {
    const ok = await confirm({
      title: "Redefinir todos os checklists?",
      message: `Os itens marcados em todos os prêmios da temporada ${season.name} serão apagados deste aparelho.`,
      confirmLabel: "Redefinir tudo",
    });
    if (ok) resetAllChecklists(season.key);
  }

  const filters: { value: CategoryFilter; label: string }[] = [
    { value: "all", label: "Todos" },
    ...CATEGORY_ORDER.map((c) => ({ value: c, label: AWARD_CATEGORIES[c].short })),
  ];

  return (
    <ToolScope className="space-y-4 bg-transparent">
      {/* ------------------------------------------------ busca e filtros */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={searchId} className="sr-only">
            Buscar prêmio
          </label>
          <ToolInput
            id={searchId}
            type="text"
            inputMode="search"
            role="searchbox"
            icon={<Search />}
            placeholder="Buscar prêmio (ex.: Inspire, portfólio, robô)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full text-sm sm:w-auto sm:min-w-72 sm:max-w-md sm:flex-1"
            autoComplete="off"
            enterKeyHint="search"
            suffix={query ? <IconButton label="Limpar busca" icon={<X />} size="xs" onClick={() => setQuery("")} className="-mr-1.5" /> : undefined}
          />
          <span className="hidden flex-1 sm:block" aria-hidden />
          <ToolButton variant="ghost" icon={<RotateCcw />} onClick={handleResetAll} disabled={!anyProgress}>
            Redefinir checklists
          </ToolButton>
        </div>

        <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:px-0">
          <Segmented<CategoryFilter>
            label="Filtrar por categoria"
            value={category}
            onChange={setCategory}
            className="w-max"
            options={filters.map((f) => ({
              value: f.value,
              title: f.value === "all" ? undefined : AWARD_CATEGORIES[f.value].description,
              label: (
                <>
                  {f.label}
                  <span className={cn("font-mono text-[10px]", category === f.value ? "text-base-content/55" : "text-base-content/45")}>{counts[f.value]}</span>
                </>
              ),
            }))}
          />
        </div>

        <InlineAlert type="info" title="Como ler este catálogo">
          <p className="mt-0.5 leading-relaxed">
            <span className="mr-3 inline-flex align-middle"><OfficialMark>Oficial</OfficialMark></span>
            vem do Competition Manual ({season.manual.version}, seção {season.manual.section}), em tradução livre.{" "}
            <span className="mx-1 inline-flex align-middle"><SuggestionMark /></span>
            é material educativo, com borda tracejada. A oferta de prêmios varia conforme o tamanho e o tipo do evento, e o
            checklist não é avaliação oficial nem garantia de premiação.
          </p>
        </InlineAlert>
      </div>

      {/* ----------------------------------------------- grade + painel */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <section aria-labelledby={`${headingId}-list`}>
          <h2 id={`${headingId}-list`} className="sr-only">
            Prêmios
          </h2>
          <p aria-live="polite" className="mb-2 text-[12px] text-base-content/55">
            {results.length === awards.length ? `${awards.length} prêmios` : `${results.length} de ${awards.length} prêmios`}
          </p>

          {results.length === 0 ? (
            <ToolEmpty
              icon={<Search />}
              title="Nenhum prêmio encontrado"
              description="Tente outro termo ou volte para todas as categorias."
              action={
                <ToolButton
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                >
                  Limpar filtros
                </ToolButton>
              }
            />
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {results.map((award) => (
                <li key={award.id}>
                  <AwardCard award={award} selected={award.id === selectedId} checked={progress[award.id] ?? 0} onSelect={() => select(award.id)} />
                </li>
              ))}
            </ul>
          )}

          <GeneralRules season={season} />
        </section>

        {/* Painel lateral (desktop). No celular o detalhe abre em diálogo. */}
        <aside aria-labelledby={selected ? headingId : undefined} aria-label={selected ? undefined : "Detalhes do prêmio"} className="hidden lg:block">
          <div className="sticky top-[calc(var(--stage-nav-h)+1rem)] max-h-[calc(100dvh-var(--stage-nav-h)-2rem)] overflow-y-auto rounded-lg border border-base-300 bg-base-100 p-4 [scrollbar-width:thin]">
            {selected ? (
              <>
                <div className="mb-1 flex justify-end">
                  <IconButton label="Fechar detalhes" icon={<X />} size="xs" onClick={() => select(null)} />
                </div>
                <AwardDetail key={selected.id} award={selected} season={season} headingId={headingId} />
              </>
            ) : (
              <ToolEmpty
                icon={<Info />}
                title="Escolha um prêmio"
                description="Veja o que ele reconhece, os critérios oficiais, exemplos de evidências, o checklist e perguntas para ensaiar."
                action={
                  <ToolButton variant="primary" icon={<Crown />} onClick={() => select("inspire")}>
                    Começar pelo Inspire
                  </ToolButton>
                }
                className="border-0 py-12"
              />
            )}
          </div>
        </aside>
      </div>

      {selected && isDesktop === false && (
        <ToolDialog open onClose={() => select(null)} title={selected.name} size="lg">
          <AwardDetail award={selected} season={season} hideTitle />
        </ToolDialog>
      )}

      {dialog}
    </ToolScope>
  );
}

/* ------------------------------------------------------------- card */

function AwardCard({ award, selected, checked, onSelect }: { award: Award; selected: boolean; checked: number; onSelect: () => void }) {
  const Icon = AWARD_ICONS[award.icon];
  const category = AWARD_CATEGORIES[award.category];
  const total = award.checklist.length;
  const portfolio = PORTFOLIO_LABEL[award.portfolio];

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "group flex h-full w-full flex-col gap-2.5 rounded-lg border bg-base-100 p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:transition-[border-color,box-shadow,transform] motion-safe:duration-150",
        selected ? "border-primary ring-2 ring-primary/20" : "border-base-300 hover:border-base-content/25 hover:shadow-sm motion-safe:hover:-translate-y-px",
      )}
    >
      <span className="flex items-start gap-2.5">
        <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm", CATEGORY_TILE[award.category])}>
          <Icon size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-bold leading-tight tracking-tight">{award.name}</span>
          <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wider text-base-content/50">{category.short}</span>
        </span>
      </span>
      <span className="line-clamp-2 text-[12.5px] leading-relaxed text-base-content/70">{award.summary}</span>
      <span className="mt-auto flex flex-wrap items-center gap-1.5">
        {portfolio && award.portfolio === "required" && <ToolBadge tone="primary">{portfolio}</ToolBadge>}
        {award.optional && <ToolBadge tone="warning">Opcional</ToolBadge>}
        <span className="flex-1" aria-hidden />
        <span className={cn("font-mono text-[11px] tabular-nums", checked === total && total > 0 ? "text-success" : "text-base-content/50")}>
          <span className="sr-only">Checklist: </span>
          {checked}/{total}
        </span>
      </span>
    </button>
  );
}

/* ---------------------------------------------------- regras gerais */

function GeneralRules({ season }: { season: AwardSeason }) {
  return (
    <Panel title="Regras gerais da entrevista e do portfólio" icon={<ShieldCheck />} collapsible defaultOpen={false} className="mt-4">
      <ul className="space-y-2">
        {season.rules.map((r) => (
          <li key={r.code} className="flex gap-2.5 text-[13px] leading-relaxed">
            <span className="w-11 shrink-0 font-mono text-[11px] font-semibold leading-[1.6rem] text-secondary">{r.code}</span>
            <span>{r.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-base-content/55">
        <Sparkles size={12} className="mt-0.5 shrink-0" aria-hidden />
        Resumo em tradução livre da seção 6.2 ({season.manual.version}). O manual recebe Team Updates ao longo da temporada: confira a revisão
        mais recente antes de cada evento.
      </p>
    </Panel>
  );
}
