"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn } from "@robostage/stageui";
import { LEAGUE_PHOTOS } from "@/features/institutional/lib/photos";
import { LEAGUES, LEAGUE_ENTRIES, leaguePath, type HomeLeague } from "../lib/home-data";

/**
 * As ligas em lista: o nome abre a página da liga e os quatro atalhos abrem a
 * ferramenta direto, sem passar por ela. A foto ao lado acompanha a linha sob o
 * mouse ou o foco; no celular, cada linha traz a própria.
 */
export function LeagueIndex() {
  const [on, setOn] = useState<HomeLeague>("fll");
  const reduce = useReducedMotion();
  const art = LEAGUE_PHOTOS[on];
  return (
    <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div>
      <ul className="border-t-2 border-base-content">
        {LEAGUES.map((l) => {
          const e = LEAGUE_ENTRIES[l];
          const active = on === l;
          return (
            <li key={l} onPointerEnter={() => setOn(l)} onFocus={() => setOn(l)} className="relative border-b border-base-content/25 py-5 sm:py-7">
              <span aria-hidden className={cn("absolute -left-4 bottom-0 top-0 hidden w-1.5 origin-top bg-primary transition-transform duration-300 lg:block", active ? "scale-y-100" : "scale-y-0")} />
              <div className="flex items-start gap-4">
                <Image src={LEAGUE_PHOTOS[l].src} alt="" width={72} height={72} className="size-16 shrink-0 rounded-tl-2xl rounded-br-2xl object-cover lg:hidden" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-black leading-tight tracking-tight sm:text-3xl">
                    <Link href={leaguePath(l)} className="group inline-flex items-center gap-3 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                      {e.name}
                      <ArrowRight size={22} aria-hidden className="hidden shrink-0 transition-transform duration-200 group-hover:translate-x-1 sm:block" />
                    </Link>
                  </h3>
                  <p className="mt-1 text-base-content/80">{e.context}</p>
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2 sm:mt-4">
                {e.shortcuts.map((s, n) => (
                  <li key={s.href} className={n > 1 ? "max-sm:hidden" : undefined}>
                    <Link
                      href={s.href}
                      className="inline-flex min-h-11 items-center rounded-tl-lg rounded-br-lg border border-base-content/35 px-3.5 text-[0.95rem] font-semibold transition-colors duration-150 hover:border-base-content hover:bg-base-content hover:text-base-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {/* No celular, as fotos são miniaturas: o crédito vai junto, embaixo. */}
      <p className="mt-3 text-sm leading-6 text-base-content/80 lg:hidden">Fotos: {LEAGUES.map((l) => LEAGUE_PHOTOS[l].credit).join("; ")}.</p>
      </div>

      <div className="hidden lg:block">
        <figure className="sticky top-24 m-0">
          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-tl-[3rem] rounded-br-[3rem] bg-base-300">
            <AnimatePresence initial={false}>
              <motion.div
                key={on}
                className="absolute inset-0"
                initial={reduce ? { opacity: 0 } : { clipPath: "inset(100% 0 0 0)" }}
                animate={reduce ? { opacity: 1 } : { clipPath: "inset(0% 0 0 0)" }}
                exit={{ opacity: 0.999 }}
                transition={{ duration: reduce ? 0 : 0.5, ease: [0.65, 0, 0.35, 1] }}
              >
                <Image src={art.src} alt={art.alt} fill sizes="40vw" className="object-cover" />
              </motion.div>
            </AnimatePresence>
          </div>
          <figcaption className="mt-2 text-sm text-base-content/80">
            <a href={art.href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
              Foto: {art.credit}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
