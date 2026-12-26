"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight } from "lucide-react";
import { Mascot, cn, toneSoft, toneText } from "@robostage/stageui";
import { CompetitionLogo } from "@/features/leagues/shared/components/CompetitionLogo";
import { LEAGUE_ENTRIES, LEAGUES, leaguePath, type HomeLeague } from "../lib/home-data";
import { setStoredLeague, useStoredLeague } from "../lib/league-store";

/* ------------------------------------------------------------------ */
/*  Lançador do hero: "comece pela sua liga".                           */
/*                                                                      */
/*  Abas (FLL · OBR · FTC) com os quatro atalhos que um competidor mais  */
/*  abre. Um clique leva ao pontuador ou ao timer, sem passar pelo hub   */
/*  da liga. A escolha fica salva (league-store) e também filtra o       */
/*  capítulo "Treinar".                                                  */
/*                                                                      */
/*  Teclado: padrão de abas do WAI-ARIA (setas, Home, End; foco móvel).  */
/*  Sem JS: a aba FLL vem aberta e todos os links funcionam.             */
/*                                                                      */
/*  Movimento (só depois de uma troca, nunca no carregamento):           */
/*  · a "tecla" branca desliza até a aba nova, com quique (ease-stage);  */
/*  · os atalhos sobem em cascata (50 ms entre eles);                    */
/*  · o Bit, espiando no canto, dá um pulinho a cada troca.              */
/*  Tudo via motion-safe: (respeita data-motion e menos movimento).      */
/* ------------------------------------------------------------------ */

const DOT: Record<HomeLeague, string> = {
  fll: "bg-primary",
  obr: "bg-secondary",
  ftc: "bg-accent",
};

export function LeagueLauncher({ className }: { className?: string }) {
  const stored = useStoredLeague();
  const active: HomeLeague = stored ?? "fll";
  const entry = LEAGUE_ENTRIES[active];
  const baseId = useId();
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  // Conta as trocas feitas pela pessoa: 0 = nada anima (carregamento).
  const [switches, setSwitches] = useState(0);
  const index = LEAGUES.indexOf(active);

  const pick = (league: HomeLeague, focus = false) => {
    if (league !== active) setSwitches((n) => n + 1);
    setStoredLeague(league);
    if (focus) tabs.current[league]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = LEAGUES.indexOf(active);
    const next =
      e.key === "ArrowRight" ? LEAGUES[(i + 1) % LEAGUES.length]
      : e.key === "ArrowLeft" ? LEAGUES[(i - 1 + LEAGUES.length) % LEAGUES.length]
      : e.key === "Home" ? LEAGUES[0]
      : e.key === "End" ? LEAGUES[LEAGUES.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    pick(next, true);
  };

  return (
    <section
      aria-labelledby={`${baseId}-title`}
      className={cn(
        "stage-paper relative rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-100 p-4 stage-shadow-lg sm:p-6",
        className,
      )}
    >
      {/* Bit espiando por cima do cartão; pula a cada troca de liga. */}
      <span aria-hidden className="pointer-events-none absolute -top-11 right-8 hidden sm:block">
        <span key={switches} className={cn("block", switches > 0 && "motion-safe:animate-[stage-launcher-hop_520ms_var(--ease-stage)]")}>
          <Mascot size={58} tone="neutral" motion="wiggle" />
        </span>
      </span>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`${baseId}-title`} className="stage-kicker text-base-content/60">
          / Comece pela sua liga
        </h2>
      </div>

      {/* Abas */}
      <div
        role="tablist"
        aria-label="Liga"
        className="relative mt-4 grid grid-cols-3 gap-1 rounded-tl-xl rounded-br-xl bg-base-200 p-1"
      >
        {/* A "tecla" da aba ativa: um bloco só, que desliza entre as abas. */}
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc((100%-1rem)/3)] rounded-tl-lg rounded-br-lg bg-base-100 shadow-[2px_2px_0_0_var(--stage-shadow)] motion-safe:transition-transform motion-safe:duration-[420ms] motion-safe:ease-[var(--ease-stage)]"
          style={{ transform: `translateX(calc(${index} * (100% + 0.25rem)))` } as CSSProperties}
        />
        {LEAGUES.map((key) => {
          const selected = key === active;
          return (
            <button
              key={key}
              ref={(el) => {
                tabs.current[key] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${key}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => pick(key)}
              onKeyDown={onKeyDown}
              className={cn(
                "relative z-10 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-tl-lg rounded-br-lg text-sm font-black tracking-tight transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                selected ? "text-base-content" : "text-base-content/60 hover:text-base-content",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-2 rounded-full transition-transform duration-300",
                  DOT[key],
                  selected && "scale-125",
                )}
              />
              {LEAGUE_ENTRIES[key].short}
            </button>
          );
        })}
      </div>

      {/* Painel da liga ativa */}
      <div
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${active}`}
        className="mt-5"
      >
        <div key={active} className={cn(switches > 0 && "motion-safe:animate-[stage-rise_0.35s_var(--ease-out)_both]")}>
        <div className="flex items-center gap-3">
          <CompetitionLogo competition={active} className="h-9" />
          <div className="min-w-0">
            <p className="truncate text-base font-black leading-tight tracking-tight">{entry.name}</p>
            <p className="truncate text-xs text-base-content/60">{entry.context}</p>
          </div>
        </div>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {entry.shortcuts.map(({ icon: Icon, label, hint, href }, i) => (
            <li
              key={href}
              className={cn(switches > 0 && "motion-safe:animate-[stage-pop_0.38s_var(--ease-out)_both]")}
              style={{ animationDelay: `${60 + i * 50}ms` }}
            >
              <Link
                href={href}
                className="group flex h-full min-h-14 items-center gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-colors duration-200 hover:border-base-content/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg transition-colors duration-200",
                    toneSoft[entry.tone],
                  )}
                >
                  <Icon size={19} strokeWidth={2} className="transition-transform duration-300 ease-[var(--ease-stage)] group-hover:-rotate-12 group-hover:scale-110" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-tight">{label}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-base-content/60">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-base-300 pt-4 text-xs">
          <Link
            href={leaguePath(active)}
            className={cn(
              "inline-flex min-h-8 items-center gap-1 font-bold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              toneText[entry.tone],
            )}
          >
            Tudo da {entry.short}
            <ArrowRight size={14} aria-hidden />
          </Link>
          <span aria-hidden className="h-3 w-px bg-base-300" />
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-base-content/60" aria-label={`Mais da ${entry.short}`}>
            {entry.more.map((m) => (
              <li key={m.href}>
                <Link
                  href={m.href}
                  className="inline-flex min-h-8 items-center hover:text-base-content hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-base-content/60">
        WRO chega em breve. <Link href="/wro" className="underline hover:text-base-content">Saiba mais</Link>
      </p>
    </section>
  );
}
