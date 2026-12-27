"use client";

import { useId, useMemo, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { IconButton, Segmented, ToolButton, ToolEmpty, ToolInput } from "@robostage/stageui";
import type { DocTemplate, DocTrack } from "@/features/quickdoc/types";
import { getTemplatesForCompetition } from "@/features/quickdoc/lib/templates";
import { OBR_GROUPS } from "@/features/quickdoc/lib/templates/obr";
import { filterTemplates } from "@/features/quickdoc/lib/search";
import { DOC_ICONS } from "./icons";

const GROUPS: { id: string; track?: DocTrack; title: string; note: string; templates: readonly DocTemplate[] }[] = [
  ...OBR_GROUPS,
  {
    id: "equipe",
    title: "Dia a dia da equipe",
    note: "Servem para qualquer prova.",
    templates: getTemplatesForCompetition("obr").filter((t) => !t.track),
  },
];

type Pick = "all" | DocTrack;

function Row({ template, saved, onOpen }: { template: DocTemplate; saved: boolean; onOpen: () => void }) {
  const Icon = DOC_ICONS[template.icon];
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex h-full w-full items-start gap-3 rounded-lg border border-base-300 bg-base-100 p-3.5 text-left transition-colors hover:border-base-content/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-snug">{template.title}</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-base-content/70">{template.description}</span>
          {(template.requirement || saved) && (
            <span className="mt-1.5 block text-xs font-semibold text-base-content/80">
              {[template.requirement?.summary, saved && "Já começado"].filter(Boolean).join(". ")}
            </span>
          )}
        </span>
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-base-content/40 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </button>
    </li>
  );
}

/** Biblioteca da OBR: agrupada pelo momento de uso, com o que o manual cobra primeiro. */
export function ObrLibrary({ onOpen, started }: { onOpen: (id: string) => void; started: ReadonlySet<string> }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState<Pick>("all");
  const groups = useMemo(
    () =>
      GROUPS.filter((g) => track === "all" || g.track === track)
        .map((g) => ({ ...g, templates: filterTemplates(g.templates, { query, category: "all", modality: "all" }) }))
        .filter((g) => g.templates.length),
    [query, track],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Pick>
          label="Prova"
          value={track}
          onChange={setTrack}
          options={[
            { value: "all", label: "Todas" },
            { value: "resgate", label: "Resgate" },
            { value: "artistica", label: "Artística" },
            { value: "teorica", label: "Teórica" },
          ]}
        />
        <label htmlFor={id} className="sr-only">
          Buscar modelo
        </label>
        <ToolInput
          id={id}
          type="search"
          icon={<Search />}
          className="min-w-52 flex-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: relatório, calibração, recurso"
          suffix={query ? <IconButton label="Limpar busca" icon={<X />} size="xs" onClick={() => setQuery("")} /> : undefined}
        />
      </div>
      <div aria-live="polite" className="space-y-7">
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`${id}-${g.id}`}>
            <h2 id={`${id}-${g.id}`} className="text-lg font-black tracking-tight">
              {g.title}
            </h2>
            <p className="mb-2.5 text-[13px] text-base-content/70">{g.note}</p>
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {g.templates.map((t) => (
                <Row key={t.id} template={t} saved={started.has(t.id)} onOpen={() => onOpen(t.id)} />
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && (
          <ToolEmpty
            icon={<Search />}
            title="Nenhum modelo encontrado"
            description="Tente outra palavra ou veja todas as provas."
            action={
              <ToolButton
                icon={<X />}
                onClick={() => {
                  setQuery("");
                  setTrack("all");
                }}
              >
                Limpar a busca
              </ToolButton>
            }
          />
        )}
      </div>
    </div>
  );
}
