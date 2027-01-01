"use client";

import { useId, useState } from "react";
import { Search } from "lucide-react";
import { Accordion, Button, Input, cn } from "@robostage/stageui";

export type HelpTool = { name: string; description: string; details: { title: string; content: string }[]; competitions?: string[]; category?: string };

const LEAGUES = [
  { key: "", label: "Todas" },
  { key: "fll", label: "FLL" },
  { key: "obr", label: "OBR" },
  { key: "ftc", label: "FTC" },
];
const SUBJECTS = [
  { key: "", label: "Todos" },
  { key: "planning", label: "Planejar" },
  { key: "training", label: "Treinar" },
  { key: "competition", label: "Competir" },
  { key: "documentation", label: "Consultar" },
  { key: "general", label: "Conta e equipe" },
];

/** Quantas aparecem antes de buscar ou pedir o resto. */
const FIRST = 10;

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Filter({ legend, options, value, onChange }: { legend: string; options: { key: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={o.key === value}
            onClick={() => onChange(o.key)}
            className={cn(
              "min-h-11 cursor-pointer rounded-tl-lg rounded-br-lg border px-4 font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              o.key === value ? "border-base-content bg-base-content text-base-100" : "border-base-content/35 hover:border-base-content",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** As dúvidas por ferramenta: busca também dentro das respostas, com filtro por liga e assunto. */
export function HelpBrowser({ tools }: { tools: HelpTool[] }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [league, setLeague] = useState("");
  const [subject, setSubject] = useState("");

  const terms = plain(query).split(/\s+/).filter(Boolean);
  const list = tools.filter((t) => {
    if (league && !t.competitions?.includes(league)) return false;
    if (subject && t.category !== subject) return false;
    const text = plain([t.name, t.description, ...t.details.flatMap((d) => [d.title, d.content])].join(" "));
    return terms.every((q) => text.includes(q));
  });
  const [all, setAll] = useState(false);
  const shown = all || query || league || subject ? list : list.slice(0, FIRST);
  const filtered = !!(query || league || subject);

  return (
    <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[20rem_1fr] [&>*]:min-w-0">
      <div className="space-y-7 lg:sticky lg:top-24">
        <div>
          <label htmlFor={id} className="mb-2 block font-bold">
            Buscar nas respostas
          </label>
          <Input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ex.: exportar PDF" autoComplete="off" icon={<Search size={18} aria-hidden />} className="h-12 text-base" />
        </div>
        <Filter legend="Competição" options={LEAGUES} value={league} onChange={setLeague} />
        <Filter legend="Assunto" options={SUBJECTS} value={subject} onChange={setSubject} />
        <p aria-live="polite" className="text-base-content/80">
          {list.length} {list.length === 1 ? "ferramenta" : "ferramentas"}
        </p>
        {filtered && (
          <Button
            tone="outline"
            size="sm"
            onClick={() => {
              setQuery("");
              setLeague("");
              setSubject("");
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>

      {list.length > 0 ? (
        <div>
        <ul className="border-b border-base-content/25">
          {shown.map((t) => (
            <li key={t.name} className="border-t border-base-content/25">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="block text-xl font-black tracking-tight underline-offset-4 group-hover:underline sm:text-2xl">{t.name}</span>
                    <span className="mt-1.5 line-clamp-2 block max-w-2xl leading-7 text-base-content/85 group-open:line-clamp-none">{t.description}</span>
                    {!!t.competitions?.length && <span className="mt-2 block text-sm font-semibold">{t.competitions.map((c) => c.toUpperCase()).join(", ")}</span>}
                  </span>
                  <span aria-hidden className="relative mt-1 grid size-8 shrink-0 place-items-center">
                    <span className="absolute h-0.5 w-5 bg-current" />
                    <span className="absolute h-5 w-0.5 bg-current transition-transform duration-200 group-open:rotate-90" />
                  </span>
                </summary>
                <div className="pb-8 [&_*]:whitespace-pre-line">
                  <Accordion items={t.details} defaultOpen={0} />
                </div>
              </details>
            </li>
          ))}
        </ul>
        {shown.length < list.length && (
          <Button tone="outline" className="mt-7" onClick={() => setAll(true)}>
            Mostrar as {list.length} ferramentas
          </Button>
        )}
        </div>
      ) : (
        <p className="border-y border-base-content/25 py-10 text-lg leading-8">Nenhuma resposta com esses filtros. Tente outra palavra ou escreva para a gente, logo abaixo.</p>
      )}
    </div>
  );
}
