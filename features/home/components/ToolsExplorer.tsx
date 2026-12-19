"use client";

import { useState } from "react";
import Link from "@/components/stage/core/StageLink";
import { ArrowRight, Lock } from "lucide-react";
import { FlipNumber, cn, toneSoft, toneText } from "@/components/stage";
import {
  LEAGUE_ENTRIES,
  LEAGUES,
  MOMENTS,
  isPerLeague,
  toolHref,
  type HomeLeague,
  type HomeTool,
  type Moment,
} from "../lib/home-data";
import { setStoredLeague, useStoredLeague } from "../lib/league-store";

/* ------------------------------------------------------------------ */
/*  Capítulo 01 · Treinar — as ferramentas pelo momento em que são      */
/*  usadas (mesa, estratégia, avaliação, equipe), não por ordem de      */
/*  lançamento.                                                          */
/*                                                                      */
/*  O filtro por liga (botões com aria-pressed) começa na liga salva no  */
/*  hero; "Todas" mostra cada ferramenta uma vez, com um link por liga   */
/*  quando ela tem página própria em cada uma.                           */
/*  O total filtrado é anunciado para leitores de tela.                  */
/*                                                                      */
/*  Movimento, só depois que a pessoa filtra: o total gira como um       */
/*  placar (FlipNumber) e os cards entram de novo em cascata.            */
/* ------------------------------------------------------------------ */

type Filter = "all" | HomeLeague;

export function ToolsExplorer() {
  const stored = useStoredLeague();
  const [picked, setPicked] = useState<Filter | undefined>(undefined);
  const filter: Filter = picked ?? stored ?? "all";
  const animate = picked !== undefined;

  const choose = (f: Filter) => {
    setPicked(f);
    if (f !== "all") setStoredLeague(f);
  };

  const moments = MOMENTS.map((m) => ({
    ...m,
    tools: filter === "all" ? m.tools : m.tools.filter((t) => t.leagues.includes(filter)),
  })).filter((m) => m.tools.length > 0);
  const total = moments.reduce((n, m) => n + m.tools.length, 0);

  const options: { value: Filter; label: string }[] = [
    { value: "all", label: "Todas" },
    ...LEAGUES.map((l) => ({ value: l, label: LEAGUE_ENTRIES[l].short })),
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <span id="tools-filter-label" className="text-sm font-semibold text-base-content/70">
          Ferramentas para
        </span>
        <div role="group" aria-labelledby="tools-filter-label" className="flex flex-wrap gap-2">
          {options.map(({ value, label }) => {
            const on = value === filter;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                onClick={() => choose(value)}
                className={cn(
                  "min-h-11 cursor-pointer rounded-tl-lg rounded-br-lg border px-4 text-sm font-bold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  on
                    ? "border-base-content bg-base-content text-base-100"
                    : "border-base-300 bg-base-100 text-base-content/75 hover:border-base-content/40 hover:text-base-content",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="flex items-baseline gap-1.5 text-sm text-base-content/60 sm:ml-auto">
          <span aria-hidden className="contents">
            <FlipNumber value={total} minDigits={2} className="stage-display text-2xl text-base-content" />
          </span>
          <span aria-hidden>ferramentas{filter === "all" ? "" : ` na ${LEAGUE_ENTRIES[filter].short}`}</span>
        </p>
        {/* O placar visual fica fora da árvore de acessibilidade; a frase completa é anunciada aqui. */}
        <p aria-live="polite" className="sr-only">
          {total} ferramentas{filter === "all" ? "" : ` na ${LEAGUE_ENTRIES[filter].short}`}
        </p>
      </div>

      <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
        {moments.map((m, i) => (
          <MomentGroup key={m.id} moment={m} index={i} filter={filter} animate={animate} />
        ))}
      </div>
    </div>
  );
}

function MomentGroup({
  moment,
  index,
  filter,
  animate,
}: {
  moment: Moment;
  index: number;
  filter: Filter;
  animate: boolean;
}) {
  const headingId = `momento-${moment.id}`;
  return (
    <section aria-labelledby={headingId} className="grid gap-5 lg:grid-cols-[14rem_1fr] lg:gap-10 [&>*]:min-w-0">
      <header className="lg:pt-1">
        <p className={cn("font-mono text-xs font-bold", toneText[moment.tone])}>
          {String(index + 1).padStart(2, "0")}
        </p>
        <h3 id={headingId} className="mt-1 text-xl font-black tracking-tight">
          {moment.title}
        </h3>
        <p className="mt-1 text-sm leading-6 text-base-content/65">{moment.text}</p>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2">
        {moment.tools.map((t, i) => (
          <li
            // key com o filtro: trocar de liga remonta e a cascata roda de novo.
            key={`${filter}-${t.id}`}
            className={cn(animate && "motion-safe:animate-[stage-pop_0.4s_var(--ease-out)_both]")}
            style={animate ? { animationDelay: `${index * 70 + i * 45}ms` } : undefined}
          >
            <ToolCard tool={t} tone={moment.tone} filter={filter} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ToolCard({ tool, tone, filter }: { tool: HomeTool; tone: Moment["tone"]; filter: Filter }) {
  const Icon = tool.icon;
  // Em "Todas", ferramenta com uma página por liga mostra um link para cada.
  const splitLinks = filter === "all" && isPerLeague(tool);
  const href = filter === "all" ? toolHref(tool, tool.leagues[0]) : toolHref(tool, filter);

  return (
    <article
      className={cn(
        "stage-paper group relative flex h-full gap-3 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4 transition-[border-color,transform] duration-200 sm:gap-4 sm:p-5",
        !splitLinks &&
          "hover:border-base-content/40 focus-within:border-base-content/40 motion-safe:hover:-translate-y-0.5",
      )}
    >
      <span
        aria-hidden
        className={cn("grid size-11 shrink-0 place-items-center rounded-tl-xl rounded-br-xl transition-colors duration-200", toneSoft[tone])}
      >
        <Icon size={20} strokeWidth={1.9} className="transition-transform duration-300 ease-[var(--ease-stage)] group-hover:-rotate-12 group-hover:scale-110" />
      </span>

      <div className="min-w-0 flex-1">
        <h4 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-black tracking-tight">
          {splitLinks ? (
            tool.title
          ) : (
            <Link
              href={href}
              className="after:absolute after:inset-0 after:rounded-tl-2xl after:rounded-br-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary"
            >
              {tool.title}
            </Link>
          )}
          {tool.account && (
            <span className="stage-label inline-flex items-center gap-1 rounded-tl-md rounded-br-md bg-base-200 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-base-content/70">
              <Lock size={11} aria-hidden />
              com conta
            </span>
          )}
        </h4>
        <p className="mt-1 line-clamp-2 text-sm leading-6 text-base-content/65 sm:line-clamp-none">{tool.description}</p>

        {splitLinks ? (
          <ul className="relative mt-3 flex flex-wrap gap-2" aria-label={`Abrir ${tool.title} na liga`}>
            {tool.leagues.map((l) => (
              <li key={l}>
                <Link
                  href={toolHref(tool, l)}
                  aria-label={`${tool.title} da ${LEAGUE_ENTRIES[l].short}`}
                  className="inline-flex min-h-9 items-center gap-1 rounded-tl-md rounded-br-md border border-base-300 px-3 text-xs font-bold text-base-content/80 transition-colors hover:border-base-content hover:bg-base-content hover:text-base-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {LEAGUE_ENTRIES[l].short}
                  <ArrowRight size={12} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          filter === "all" &&
          tool.leagues.length < LEAGUES.length && (
            <p className="mt-3 text-xs font-semibold text-base-content/60">
              {tool.leagues.map((l) => LEAGUE_ENTRIES[l].short).join(" · ")}
            </p>
          )
        )}
      </div>
    </article>
  );
}
