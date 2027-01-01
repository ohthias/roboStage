"use client";

import { useId } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown, Lock } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { AUDIENCES, audienceById, startsFor, type AudienceId } from "../lib/audiences";
import { setStoredAudience, useStoredAudience } from "../lib/audience-store";
import { LEAGUES, LEAGUE_ENTRIES, type HomeLeague } from "../lib/home-data";
import { setStoredLeague, useStoredLeague } from "../lib/league-store";

/**
 * Uma frase para completar: "Sou mentor técnico, da OBR." A resposta são quatro
 * caminhos. Fica salva no navegador (a mesma de /recursos) e não muda a conta.
 */
export function PersonaSentence() {
  const id = useId();
  const reduce = useReducedMotion();
  const who = useStoredAudience() ?? "competidor";
  const league = useStoredLeague() ?? "fll";
  const audience = audienceById(who);
  const byLeague = !Array.isArray(audience.starts);
  const starts = startsFor(audience, league);

  const select =
    "max-w-full [field-sizing:content] cursor-pointer appearance-none border-b-4 border-current bg-transparent pr-[0.9em] font-black text-inherit focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-current [&>option]:bg-base-100 [&>option]:text-base [&>option]:font-normal [&>option]:text-base-content";

  return (
    <div>
      <div className="stage-display flex flex-wrap items-baseline gap-x-[0.3em] gap-y-3 text-4xl leading-[1.15] sm:text-5xl lg:text-6xl">
        <h2 className="contents">
          <span>Sou</span>
        </h2>
        <span className="relative inline-flex max-w-full items-center">
          <label htmlFor={`${id}-who`} className="sr-only">
            Quem é você
          </label>
          <select id={`${id}-who`} value={who} onChange={(e) => setStoredAudience(e.target.value as AudienceId)} className={select}>
            {AUDIENCES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label.toLowerCase()}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute right-0 size-[0.65em]" strokeWidth={3} />
        </span>
        {byLeague && (
          <>
            <span>da</span>
            <span className="relative inline-flex items-center">
              <label htmlFor={`${id}-league`} className="sr-only">
                Sua competição
              </label>
              <select id={`${id}-league`} value={league} onChange={(e) => setStoredLeague(e.target.value as HomeLeague)} className={select}>
                {LEAGUES.map((l) => (
                  <option key={l} value={l}>
                    {LEAGUE_ENTRIES[l].short}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-0 size-[0.65em]" strokeWidth={3} />
            </span>
          </>
        )}
        <span>e quero:</span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={byLeague ? `${who}-${league}` : who}
          aria-live="polite"
          initial={reduce ? false : { opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: -12, transition: { duration: 0.12 } }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 grid border-t-2 border-current md:grid-cols-2 md:gap-x-12"
        >
          {starts.map(({ label, hint, href, account }) => (
            <li key={href} className="border-b border-current/35">
              <Link href={href} className="group flex min-h-24 items-center justify-between gap-4 py-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-current">
                <span>
                  <span className="flex items-center gap-2 text-xl font-black underline-offset-4 group-hover:underline sm:text-2xl">
                    {label}
                    {account && (
                      <>
                        <Lock size={16} aria-hidden />
                        <span className="sr-only">(usa a conta)</span>
                      </>
                    )}
                  </span>
                  <span className="mt-0.5 block">{hint}</span>
                </span>
                <ArrowRight size={24} aria-hidden className="shrink-0 transition-transform duration-200 group-hover:translate-x-1.5" />
              </Link>
            </li>
          ))}
        </motion.ul>
      </AnimatePresence>
      <p className="mt-6 max-w-2xl leading-7">{audience.account ?? audience.reply}</p>
    </div>
  );
}
