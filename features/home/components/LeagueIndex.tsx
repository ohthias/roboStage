"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn } from "@robostage/stageui";
import { asset } from "@/lib/assets";
import { PHOTOS } from "@/features/institutional/lib/photos";
import { LEAGUES, LEAGUE_ENTRIES, leaguePath, type HomeLeague } from "../lib/home-data";

const ART: Record<HomeLeague, { src: string; alt: string; credit?: { by: string; license: string; source: string } }> = {
  fll: { src: asset("/images/competitions/fll/fll_about.jpg"), alt: "Equipe acompanha o robô na mesa da FIRST LEGO League" },
  obr: { src: PHOTOS.pista.src, alt: PHOTOS.pista.alt, credit: PHOTOS.pista },
  ftc: { src: asset("/images/competitions/ftc/FTC_hero_2.png"), alt: "Robôs da FIRST Tech Challenge na arena durante uma partida" },
  wro: { src: asset("/images/competitions/wro/fileira.webp"), alt: "Robôs da WRO em fila antes da rodada" },
  frc: { src: asset("/images/home/banner_hero_frc.webp"), alt: "Robô vermelho da FRC em desenho 3D" },
};

/**
 * As ligas em lista: o nome abre a página da liga e os quatro atalhos abrem a
 * ferramenta direto, sem passar por ela. A foto ao lado acompanha a linha sob o
 * mouse ou o foco; no celular, cada linha traz a própria.
 */
export function LeagueIndex() {
  const [on, setOn] = useState<HomeLeague>("fll");
  const reduce = useReducedMotion();
  const art = ART[on];
  return (
    <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <ul className="border-t-2 border-base-content">
        {LEAGUES.map((l) => {
          const e = LEAGUE_ENTRIES[l];
          const active = on === l;
          return (
            <li key={l} onPointerEnter={() => setOn(l)} onFocus={() => setOn(l)} className="relative border-b border-base-content/25 py-7">
              <span aria-hidden className={cn("absolute -left-4 bottom-0 top-0 hidden w-1.5 origin-top bg-primary transition-transform duration-300 lg:block", active ? "scale-y-100" : "scale-y-0")} />
              <div className="flex items-start gap-4">
                <Image src={ART[l].src} alt="" width={72} height={72} className="size-16 shrink-0 rounded-tl-2xl rounded-br-2xl object-cover lg:hidden" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">
                    <Link href={leaguePath(l)} className="group inline-flex items-center gap-3 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
                      {e.name}
                      <ArrowRight size={22} aria-hidden className="hidden shrink-0 transition-transform duration-200 group-hover:translate-x-1 sm:block" />
                    </Link>
                  </h3>
                  <p className="mt-1 text-base-content/80">{e.context}</p>
                </div>
              </div>
              <ul className="mt-4 flex flex-wrap gap-2">
                {e.shortcuts.map((s) => (
                  <li key={s.href}>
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

      <div className="hidden lg:block">
        <figure className="sticky top-24 m-0">
          <div className="relative aspect-[4/5] max-h-[calc(100svh-9rem)] w-full overflow-hidden rounded-tl-[3.5rem] rounded-br-[3.5rem] bg-base-300">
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
          <figcaption className="mt-2 min-h-5 text-xs text-base-content/75">
            {art.credit && (
              <a href={art.credit.source} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Foto: {art.credit.by}, {art.credit.license}
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            )}
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
