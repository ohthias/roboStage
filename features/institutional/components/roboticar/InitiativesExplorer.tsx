"use client";

import { Mais } from "@/components/kit/Mais";
import { useDeferredValue, useMemo, useState } from "react";
import { Globe2, MapPin, Megaphone, Search, X } from "lucide-react";
import { cn } from "@robostage/stageui";
import { SUGGEST_URL, initiatives, type Initiative } from "@/features/institutional/lib/roboticar";
import { CATEGORY, COMPETITION_LABEL, ProjectCover, ProjectFooter, RegionTag } from "./ProjectParts";

/* ------------------------------------------------------------------ */
/*  Todos os projetos do Roboticar.                                     */
/*                                                                      */
/*  Busca (nome, descrição, quem fez), região, categoria e competição.  */
/*  Filtros são botões com aria-pressed; o total filtrado é anunciado   */
/*  (aria-live). Projetos do Brasil primeiro, depois em ordem alfabética.*/
/*  Cada card abre o site original em nova aba.                          */
/* ------------------------------------------------------------------ */

const REGIONS = [
  { key: "todas", label: "Todas", icon: null },
  { key: "brasil", label: "Brasil", icon: MapPin },
  { key: "mundo", label: "Mundo", icon: Globe2 },
] as const;
type RegionKey = (typeof REGIONS)[number]["key"];

const CATEGORIES = Object.keys(CATEGORY) as Initiative["category"][];
const COMPETITIONS = [...new Set(initiatives.flatMap((i) => i.competitions))].sort();

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const sorted = [...initiatives].sort(
  (a, b) => Number(b.region === "brasil") - Number(a.region === "brasil") || a.name.localeCompare(b.name, "pt-BR"),
);

const chip =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-tl-lg rounded-br-lg border px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const chipOn = "border-base-content bg-base-content text-base-100";
const chipOff = "border-base-300 bg-base-100 text-base-content/75 hover:border-base-content/40 hover:text-base-content";

export default function InitiativesExplorer() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<RegionKey>("todas");
  const [category, setCategory] = useState<Initiative["category"] | null>(null);
  const [competition, setCompetition] = useState<string | null>(null);
  const q = useDeferredValue(normalize(query.trim()));

  const list = useMemo(
    () =>
      sorted.filter(
        (i) =>
          (region === "todas" || i.region === region) &&
          (!category || i.category === category) &&
          (!competition || i.competitions.includes(competition)) &&
          (!q || normalize(`${i.name} ${i.description} ${i.by}`).includes(q)),
      ),
    [q, region, category, competition],
  );

  const filtered = query || region !== "todas" || category || competition;
  const clear = () => {
    setQuery("");
    setRegion("todas");
    setCategory(null);
    setCompetition(null);
  };

  return (
    <div>
      {/* Busca + região */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Buscar projeto</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base-content/50" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome, assunto ou equipe…"
            className="h-12 w-full rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 pl-11 pr-4 text-base outline-none transition-colors placeholder:text-base-content/45 focus:border-base-content/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
        </label>
        <div role="group" aria-label="Região" className="flex gap-1 rounded-tl-xl rounded-br-xl bg-base-200 p-1">
          {REGIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={region === key}
              onClick={() => setRegion(key)}
              className={cn(
                "inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-tl-lg rounded-br-lg px-4 text-sm font-bold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-none",
                region === key ? "bg-base-100 text-base-content shadow-[2px_2px_0_0_var(--stage-shadow)]" : "text-base-content/65 hover:text-base-content",
              )}
            >
              {Icon && <Icon size={14} aria-hidden />}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Categoria e competição */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Categoria" className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY[c].icon;
            const on = category === c;
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setCategory(on ? null : c)} className={cn(chip, on ? chipOn : chipOff)}>
                <Icon size={14} aria-hidden className={on ? "" : CATEGORY[c].text} />
                {c}
              </button>
            );
          })}
        </div>
        <span aria-hidden className="mx-1 hidden h-6 w-px bg-base-300 sm:block" />
        <div role="group" aria-label="Competição" className="flex flex-wrap gap-2">
          {COMPETITIONS.map((c) => {
            const on = competition === c;
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setCompetition(on ? null : c)} className={cn(chip, "font-mono", on ? chipOn : chipOff)}>
                {COMPETITION_LABEL[c] ?? c.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex min-h-10 flex-wrap items-center justify-between gap-3 border-b border-base-300 pb-4">
        <p aria-live="polite" className="text-sm text-base-content/70">
          <span className="stage-display text-2xl text-base-content">{list.length}</span>{" "}
          {list.length === 1 ? "projeto" : "projetos"}
          {filtered ? " com esses filtros" : " na rede"}
        </p>
        {filtered && (
          <button
            type="button"
            onClick={clear}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-tl-lg rounded-br-lg px-3 text-sm font-semibold text-base-content/70 hover:bg-base-200 hover:text-base-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X size={15} aria-hidden /> Limpar filtros
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="mt-8 rounded-tl-2xl rounded-br-2xl border border-dashed border-base-300 p-10 text-center">
          <p className="text-base font-semibold">Nenhum projeto com esses filtros ainda.</p>
          <p className="mt-1 text-sm text-base-content/65">Conhece um que deveria estar aqui?</p>
          <a
            href={SUGGEST_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-tl-lg rounded-br-lg bg-primary px-4 text-sm font-bold text-primary-content shadow-[3px_3px_0_0_var(--stage-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Megaphone size={16} aria-hidden /> Sugerir projeto
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      ) : (
        <Mais n={6} total={list.length} nome="projetos" key={list.length}>
<ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p, i) => (
            <li key={p.name} className="motion-safe:animate-[stage-pop_0.35s_var(--ease-out)_both]" style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
              <ProjectCard project={p} />
            </li>
          ))}
        </ul>
</Mais>
      )}
    </div>
  );
}

function ProjectCard({ project }: { project: Initiative }) {
  const cat = CATEGORY[project.category];
  return (
    <a
      href={project.url}
      target="_blank"
      rel="noopener noreferrer"
      className="stage-paper group relative flex h-full flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 transition-[transform,box-shadow,border-color] duration-300 hover:border-base-content/30 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary motion-safe:hover:-translate-y-1"
    >
      <ProjectCover project={project} className="aspect-[16/7]" />
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cn("stage-label", cat.text)}>{project.category}</span>
          <RegionTag region={project.region} />
        </div>
        <h3 className="mt-1 text-lg font-black leading-snug tracking-tight">
          {project.name}
          <span className="sr-only"> (abre em nova aba)</span>
        </h3>
        <p className="text-xs font-semibold text-base-content/60">{project.by}</p>
        <p className="mb-4 mt-1.5 line-clamp-4 text-sm leading-6 text-base-content/70">{project.description}</p>
        <ProjectFooter url={project.url} />
      </div>
    </a>
  );
}
