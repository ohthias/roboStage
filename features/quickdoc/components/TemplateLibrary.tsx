"use client";

import { useId, useMemo, useState } from "react";
import { ArrowRight, FileClock, Search, X } from "lucide-react";

import { IconButton, PlainCard, ToolBadge, ToolButton, ToolEmpty, ToolInput, cn, toneSoft } from "@/components/stage";
import type { Competicao } from "@/features/leagues/shared/lib/routes";
import type { DocCategory, DocModality, DocTemplate } from "@/features/quickdoc/types";
import { CATEGORIES, CATEGORY_LABEL, getTemplatesForCompetition, MODALITIES, MODALITY_LABEL } from "@/features/quickdoc/lib/templates";
import { filterTemplates } from "@/features/quickdoc/lib/search";
import { CATEGORY_TONE, DOC_ICONS } from "./icons";

function ChipGroup<T extends string>({ label, value, onChange, options }: { label: string; value: T | "all"; onChange: (v: T | "all") => void; options: { id: T; label: string }[] }) {
  const all = [{ id: "all" as const, label: "Todas" }, ...options];
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50" aria-hidden>
        {label}
      </span>
      {all.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "h-8 rounded-md border px-2.5 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
              on ? "border-base-content bg-base-content text-base-100" : "border-base-300 bg-base-100 text-base-content/70 hover:border-base-content/30 hover:text-base-content",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function TemplateCard({ template, hasDraft, onOpen }: { template: DocTemplate; hasDraft: boolean; onOpen: () => void }) {
  const Icon = DOC_ICONS[template.icon];
  const tone = CATEGORY_TONE[template.category];
  const fields = template.sections.reduce((n, s) => n + s.fields.length, 0);
  return (
    <PlainCard
      className="h-full"
      onClick={onOpen}
      title={
        <span className="flex items-start gap-2.5">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-md transition-colors", toneSoft[tone])} aria-hidden>
            <Icon className="size-[18px]" />
          </span>
          <span className="pt-0.5 text-[14px]">{template.title}</span>
        </span>
      }
      description={template.description}
      meta={
        <>
          <ToolBadge tone={tone}>{CATEGORY_LABEL[template.category]}</ToolBadge>
          {template.modalities.map((m) => (
            <ToolBadge key={m}>{MODALITY_LABEL[m]}</ToolBadge>
          ))}
          <span className="ml-auto">{fields} campos</span>
          {hasDraft && (
            <ToolBadge tone="info" dot>
              Rascunho
            </ToolBadge>
          )}
        </>
      }
    />
  );
}

export function TemplateLibrary({ competition, onOpen, drafts, lastId }: { competition: Competicao; onOpen: (id: string) => void; drafts: string[]; lastId: string | null }) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DocCategory | "all">("all");
  const [modality, setModality] = useState<DocModality | "all">("all");
  const competitionTemplates = useMemo(() => getTemplatesForCompetition(competition), [competition]);
  const modalities = MODALITIES.filter(({ id }) => id === competition || id === "universal");
  const results = useMemo(() => filterTemplates(competitionTemplates, { query, category, modality }), [competitionTemplates, query, category, modality]);
  const draftSet = useMemo(() => new Set(drafts), [drafts]);
  const last = lastId && draftSet.has(lastId) ? competitionTemplates.find((t) => t.id === lastId) : undefined;
  const filtering = query || category !== "all" || modality !== "all";
  const reset = () => {
    setQuery("");
    setCategory("all");
    setModality("all");
  };

  return (
    <section aria-labelledby={`${searchId}-title`} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="stage-kicker text-base-content/50">Etapa 1 de 3</p>
          <h2 id={`${searchId}-title`} className="text-xl font-black tracking-tight">
            Escolha um modelo
          </h2>
        </div>
        {last && (
          <ToolButton variant="secondary" icon={<FileClock />} iconRight={<ArrowRight />} onClick={() => onOpen(last.id)}>
            Continuar {last.title.toLowerCase()}
          </ToolButton>
        )}
      </div>

      <div className="space-y-3 rounded-lg border border-base-300 bg-base-100 p-3">
        <div>
          <label htmlFor={searchId} className="sr-only">
            Buscar modelo por nome ou finalidade
          </label>
          <ToolInput
            id={searchId}
            type="search"
            icon={<Search />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome ou finalidade: reunião, falha, patrocínio…"
            className="h-10 text-sm"
            suffix={query ? <IconButton label="Limpar busca" icon={<X />} size="xs" onClick={() => setQuery("")} /> : undefined}
          />
        </div>
        <ChipGroup label="Categoria" value={category} onChange={setCategory} options={CATEGORIES} />
      </div>

      <div className="flex items-center justify-between text-[12px] text-base-content/55" aria-live="polite">
        <span>
          {results.length} {results.length === 1 ? "modelo" : "modelos"}
          {modality !== "all" && modality !== "universal" && " (inclui os universais)"}
        </span>
        {filtering && (
          <button type="button" onClick={reset} className="font-semibold text-primary hover:underline">
            Limpar filtros
          </button>
        )}
      </div>

      {results.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((t) => (
            <li key={t.id}>
              <TemplateCard template={t} hasDraft={draftSet.has(t.id)} onOpen={() => onOpen(t.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <ToolEmpty
          icon={<Search />}
          title="Nenhum modelo encontrado"
          description="Tente outra palavra ou tire algum filtro."
          action={
            <ToolButton onClick={reset} icon={<X />}>
              Limpar filtros
            </ToolButton>
          }
        />
      )}
    </section>
  );
}
