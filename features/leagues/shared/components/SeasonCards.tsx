import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal, StickerTag, cn, toneFill, toneSoft } from "@robostage/stageui";
import type { ScoreSeason } from "../lib/score-seasons";

const hoverShadow = {
  primary: "hover:border-primary hover:shadow-[8px_8px_0_var(--color-primary)] has-[a:focus-visible]:shadow-[8px_8px_0_var(--color-primary)]",
  secondary: "hover:border-secondary hover:shadow-[8px_8px_0_var(--color-secondary)] has-[a:focus-visible]:shadow-[8px_8px_0_var(--color-secondary)]",
  accent: "hover:border-accent hover:shadow-[8px_8px_0_var(--color-accent)] has-[a:focus-visible]:shadow-[8px_8px_0_var(--color-accent)]",
};

/** As temporadas com pontuador de uma competição, lado a lado. */
export function SeasonCards({ competicao, seasons, className }: { competicao: string; seasons: readonly ScoreSeason[]; className?: string }) {
  return (
    <ul aria-label="Temporadas" className={cn("grid gap-6 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {seasons.map((season, i) => (
        <li key={season.slug}>
          <Reveal delay={i * 60} className="h-full">
            <SeasonCard season={season} href={season.soon?.href ?? `/${competicao}/score/${season.slug}`} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

function SeasonCard({ season, href }: { season: ScoreSeason; href: string }) {
  const tone = season.accent;
  return (
    <article
      className={cn(
        "stage-paper group relative flex h-full flex-col overflow-hidden rounded-tl-[30px] rounded-br-[30px] border border-base-300 bg-base-100 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-x-1 hover:-translate-y-1 motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0",
        hoverShadow[tone],
      )}
    >
      <figure
        className={cn(
          "relative grid h-44 place-items-center overflow-hidden border-b border-base-300 px-6",
          season.image ? "stage-dots bg-base-200/60 [background-size:16px_16px]" : cn("stage-texture", toneFill[tone]),
        )}
      >
        {season.image ? (
          <Image
            src={season.image}
            alt=""
            width={288}
            height={144}
            sizes="240px"
            className="h-auto max-h-28 w-auto object-contain transition-transform duration-500 group-hover:scale-105 motion-reduce:group-hover:scale-100"
          />
        ) : (
          <span aria-hidden className="stage-display text-9xl italic leading-none tabular-nums">
            {season.mark}
          </span>
        )}
        {(season.current || season.soon) && (
          <StickerTag tone={season.soon || season.image ? "accent" : "paper"} rotate={-5} className="absolute left-4 top-4">
            {season.soon ? "Em breve" : "Atual"}
          </StickerTag>
        )}
      </figure>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="stage-kicker text-base-content/60">/ {season.period}</p>
        <h3 className="text-xl font-black tracking-tight">
          <Link href={href} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            {season.title}
          </Link>
        </h3>
        <p className="flex-1 text-sm leading-6 text-base-content/75">{season.description}</p>
      </div>

      <div className="flex items-center justify-between border-t border-dashed border-base-300 px-5 py-3 text-sm font-bold">
        <span>{season.soon?.label ?? "Abrir pontuador"}</span>
        <span aria-hidden="true" className={cn("grid size-8 place-items-center rounded-tl-lg rounded-br-lg transition-colors", toneSoft[tone])}>
          <ArrowUpRight size={16} className="transition-transform duration-200 group-hover:rotate-45" />
        </span>
      </div>
    </article>
  );
}
