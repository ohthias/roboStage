import type { ReactNode } from "react";
import { Starburst } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";

/** Cabeçalho do pontuador de uma temporada: selo, nome em destaque e uma linha de ajuda. */
export function ScoreHero({ kicker, title, media, back, children }: {
  /** "PONTUADOR FLL" */
  kicker: string;
  title: string;
  /** Logo da temporada ou o ano. */
  media?: ReactNode;
  /** Link para a lista de temporadas. */
  back?: string;
  children: ReactNode;
}) {
  return (
    <header className="stage-paper relative isolate overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--color-secondary)]">
      <Starburst size={64} tone="accent" motion="spin" className="pointer-events-none absolute right-6 top-6 hidden md:inline-grid" />
      <div className="flex flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:px-10">
        {media && (
          <div className="stage-dots grid size-28 shrink-0 place-items-center rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200/60 [background-size:14px_14px]">
            {media}
          </div>
        )}
        <div className="min-w-0">
          <p className="stage-kicker text-base-content/45">/ {kicker}</p>
          <h1 className="stage-display mt-2 text-4xl sm:text-5xl">
            <span className="inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">{title}</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-base-content/65 sm:text-base">{children}</p>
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

/** O ano em letra grande, para temporadas sem logo. */
export const SeasonMark = ({ children }: { children: ReactNode }) => (
  <span aria-hidden className="stage-display text-5xl italic leading-none tabular-nums text-secondary">
    {children}
  </span>
);
