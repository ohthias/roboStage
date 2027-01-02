import Image from "next/image";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight } from "lucide-react";

import type { ScoreSeason } from "../lib/score-seasons";

/**
 * As temporadas com pontuador de uma competição. O logo fica sempre sobre papel
 * claro, porque quase todos têm traço preto. No celular, cada uma é uma linha.
 */
export function SeasonCards({ competicao, seasons, className }: { competicao: string; seasons: readonly ScoreSeason[]; className?: string }) {
  return (
    <div className={className}>
    <ul aria-label="Temporadas" className="grid gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
      {seasons.map((s) => (
        <li key={s.slug}>
          <article className="group relative flex h-full overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-content/20 bg-base-100 transition-colors duration-150 hover:border-base-content has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary sm:flex-col sm:rounded-tl-[2rem] sm:rounded-br-[2rem]">
            <div className="grid w-28 shrink-0 place-items-center bg-[#f7f4ec] p-3 text-[#1c1813] sm:h-48 sm:w-auto sm:p-6">
              {s.image ? (
                <Image src={s.image} alt={`Logo da temporada ${s.title}`} width={288} height={192} sizes="(min-width: 640px) 220px, 90px" className="max-h-24 w-auto object-contain mix-blend-multiply sm:max-h-36" />
              ) : (
                <span aria-hidden className="stage-display text-balance text-center text-lg leading-none sm:text-3xl">
                  {s.title}
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
              <p className="flex flex-wrap items-center gap-x-2 text-sm font-bold">
                {s.period}
                {(s.current || s.soon) && <span className="rounded-tl-md rounded-br-md bg-accent px-2 py-0.5 text-accent-content">{s.soon ? "Em breve" : "Atual"}</span>}
              </p>
              <h3 className="mt-1 text-xl font-black leading-tight tracking-tight">
                <Link href={s.soon?.href ?? `/${competicao}/score/${s.slug}`} className="outline-none after:absolute after:inset-0">
                  {s.title}
                </Link>
              </h3>
              <p className="mt-1.5 hidden flex-1 leading-6 text-base-content/80 sm:block">{s.description}</p>
              <p aria-hidden className="mt-2 flex items-center gap-1.5 font-bold underline-offset-4 group-hover:underline sm:mt-4">
                {s.soon?.label ?? "Abrir pontuador"}
                <ArrowRight size={17} className="transition-transform duration-150 group-hover:translate-x-1" />
              </p>
            </div>
          </article>
        </li>
      ))}
    </ul>
    <p className="mt-4 text-sm text-base-content/80">Os logos das temporadas pertencem às competições.</p>
    </div>
  );
}
