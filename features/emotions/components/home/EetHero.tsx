import Link from "@/components/stage/core/StageLink";
import { ArrowDown, ArrowRight, PenLine } from "lucide-react";
import { ButtonLink, StageImage } from "@/components/stage";
import { asset } from "@/lib/assets";
import { EET_HERO, eetHref } from "../../lib/content";
import { EmotionsMark } from "../Glyphs";

const PHOTOS = {
  table: asset("/images/competitions/fll/fll_about.jpg"),
  around: asset("/images/competitions/wro/mesa.webp"),
};

/**
 * A. Hero — composição assimétrica: tipografia à esquerda, fotografia
 * documental à direita (equipes na mesa, nada posado), presa como recorte.
 */
export function EetHero() {
  return (
    <section aria-labelledby="eet-title" className="stage-paper relative isolate overflow-hidden px-6 pb-20 pt-12 sm:pt-16 lg:pb-28">
      <EmotionsMark size={560} spin className="pointer-events-none absolute -left-56 -top-40 -z-10 opacity-[0.12] sm:-left-40" />

      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center">
        <div>
          <p className="stage-kicker flex items-center gap-3 opacity-70">
            <span aria-hidden="true" className="h-px w-10 bg-current opacity-40" />
            Uma iniciativa RoboStage
          </p>

          <h1 id="eet-title" className="stage-display mt-8 text-[clamp(3.4rem,11vw,8.6rem)] leading-[0.84]">
            <span className="block">Faz</span>
            <span className="relative my-2 inline-block -rotate-1 bg-base-content px-4 pb-2 pt-1 italic text-base-100 shadow-[8px_8px_0_0_var(--color-primary)] sm:px-6">
              Parte<span className="text-primary">.</span>
            </span>
          </h1>

          <p className="mt-10 max-w-2xl text-[clamp(1.6rem,3.2vw,2.4rem)] font-black leading-[1.08] tracking-tight">
            Sentir <span className="text-primary">também</span> faz parte da jornada.
          </p>
          <p className="mt-6 max-w-xl text-lg font-semibold leading-8">{EET_HERO.subtitle}</p>
          <p className="mt-3 max-w-xl text-lg leading-8 text-base-content/70">{EET_HERO.intro}</p>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <ButtonLink href={eetHref.emotions} tone="primary" size="lg" iconRight={<ArrowRight size={18} aria-hidden />}>
              Explore as emoções
            </ButtonLink>
            <ButtonLink href={eetHref.submit} tone="outline" size="lg" iconLeft={<PenLine size={18} aria-hidden />}>
              Compartilhe sua história
            </ButtonLink>
          </div>

          <a
            href="#por-tras"
            className="mt-12 inline-flex items-center gap-2 text-sm font-semibold text-base-content/55 hover:text-base-content"
          >
            <ArrowDown size={16} aria-hidden /> Por trás da competição
          </a>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <StageImage
            src={PHOTOS.table}
            alt="Integrantes de uma equipe de robótica reunidos em volta da mesa de competição, observando o robô."
            ratio="3/4"
            frame="polaroid"
            tape
            tilt={2}
            priority
            sizes="(min-width: 1024px) 40vw, 90vw"
            caption="Entre uma rodada e outra."
            className="relative z-10 w-[88%] lg:ml-auto"
          />
          <StageImage
            src={PHOTOS.around}
            alt="Estudantes em volta de uma arena acompanhando um robô seguidor de linha."
            ratio="4/3"
            frame="card"
            tilt={-4}
            sizes="(min-width: 1024px) 22vw, 50vw"
            className="absolute -left-2 top-28 z-20 hidden w-[46%] sm:block lg:-left-16"
          />
          <Link
            href={eetHref.pause}
            className="stage-paper absolute -right-2 bottom-24 z-30 hidden w-44 rotate-3 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4 text-sm shadow-[4px_4px_0_0_var(--color-base-content)] transition-transform hover:-translate-y-0.5 hover:rotate-1 sm:block lg:-right-6"
          >
            <span className="stage-kicker text-[10px] opacity-60">/ Pausa para sentir</span>
            <span className="mt-2 block font-black leading-tight">Como você está chegando hoje?</span>
            <span className="mt-2 inline-flex items-center gap-1 font-semibold text-primary">
              Escrever <ArrowRight size={14} aria-hidden />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
