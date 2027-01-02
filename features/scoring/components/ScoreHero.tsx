import type { ReactNode } from "react";
import Image from "next/image";
import type { PublicFile } from "@/lib/assets";
import { TextLink } from "@/components/kit/TextLink";

/** Cabeçalho do pontuador de uma temporada: selo, nome em destaque e uma linha de ajuda. */
export function ScoreHero({ kicker, title, media, back, children }: {
  /** "Pontuador FLL" */
  kicker: string;
  title: string;
  /** Logo da temporada ou o ano. */
  media?: ReactNode;
  /** Link para a lista de temporadas. */
  back?: string;
  children: ReactNode;
}) {
  return (
    <header className="stage-paper rounded-tl-[2rem] rounded-br-[2rem] bg-neutral">
      <div className="flex items-center gap-4 px-5 py-6 sm:gap-6 sm:px-10 sm:py-8">
        {media && (
          <div className="grid size-20 shrink-0 place-items-center rounded-tl-2xl rounded-br-2xl bg-[#f7f4ec] p-2 sm:size-28">
            {media}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-sm font-bold">{kicker}</p>
          <h1 className="stage-display mt-1 text-3xl sm:text-5xl">
            {title}
          </h1>
          <p className="mt-2 max-w-xl leading-6">{children}</p>
          {back && (
            <TextLink href={back} variant="action" className="mt-2 text-sm">
              Todas as temporadas
            </TextLink>
          )}
        </div>
      </div>
    </header>
  );
}

/** Logo da temporada; sem logo, o ano em letra grande. */
export const SeasonMark = ({ image, children }: { image?: PublicFile; children: ReactNode }) =>
  image ? (
    <Image src={image} alt="" width={160} height={120} sizes="96px" className="max-h-full w-auto object-contain mix-blend-multiply" />
  ) : (
    <span aria-hidden className="stage-display text-4xl leading-none tabular-nums text-[#1c1813] sm:text-5xl">
      {children}
    </span>
  );
