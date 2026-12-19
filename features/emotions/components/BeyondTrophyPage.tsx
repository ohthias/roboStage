import { ArrowRight, PenLine } from "lucide-react";
import { ButtonLink, Reveal, cn } from "@/components/stage";
import { BEYOND_QUOTE, BEYOND_TROPHY, eetHref } from "../lib/content";
import type { PublicStoryCard } from "../types";
import { Mark } from "./Glyphs";
import { ConversationTags } from "./ConversationTags";
import { StoryCard } from "./StoryCard";

/** F. Além do troféu — a evolução que a pontuação não registra. */
export function BeyondTrophyPage({ stories }: { stories: PublicStoryCard[] }) {
  const [before, after] = BEYOND_QUOTE.split(". ");
  return (
    <>
      <header className="stage-night stage-noise relative isolate overflow-hidden px-6 pb-20 pt-14 sm:pb-28 sm:pt-20">
        <div aria-hidden="true" className="stage-dots absolute inset-0 -z-10 opacity-30" />
        <div className="mx-auto max-w-6xl">
          <Mark label="Além do troféu" className="[&>span:first-child]:text-accent" />
          <h1 className="stage-display mt-10 max-w-5xl text-[clamp(2.6rem,7vw,6rem)] leading-[0.9]">
            {before}.{" "}
            <span className="inline-block -rotate-1 bg-accent px-3 pb-1 italic text-accent-content">{after}</span>
          </h1>
          <p className="mt-10 max-w-2xl text-lg leading-8 opacity-75 sm:text-xl sm:leading-9">
            Uma temporada também é feita do que não cabe numa tabela: os erros que mudaram o jeito de trabalhar, as pessoas que ficaram, as
            habilidades que apareceram sem ninguém perceber.
          </p>
        </div>
      </header>

      <section aria-label="O que fica" className="px-6 py-20 sm:py-28">
        <ol className="mx-auto max-w-6xl space-y-6">
          {BEYOND_TROPHY.map((item, i) => (
            <Reveal as="li" key={item.number} effect="fade-up">
              <div
                className={cn(
                  "stage-paper grid gap-6 rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 p-7 sm:p-10 md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,0.9fr)] md:items-start",
                  i % 2 === 1 && "md:ml-[8%]",
                )}
              >
                <span className="stage-display text-6xl text-primary">{item.number}</span>
                <div>
                  <h2 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">{item.title}</h2>
                  <p className="mt-3 text-lg leading-8 text-base-content/75">{item.text}</p>
                </div>
                <div className="rounded-tl-xl rounded-br-xl border-l-4 border-primary bg-base-200/60 p-5">
                  <p className="stage-kicker text-[11px] opacity-55">/ Pense nisso</p>
                  <p className="mt-2 font-bold leading-snug">{item.prompt}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>
        <div className="mx-auto mt-12 flex max-w-6xl flex-wrap gap-3">
          <ButtonLink href={eetHref.pause} tone="ink" iconRight={<ArrowRight size={16} aria-hidden />}>
            Escrever sobre a sua temporada
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="alem-relatos" className="stage-paper border-y border-base-300 bg-base-200/40 px-6 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl">
          <Mark label="Relatos" />
          <h2 id="alem-relatos" className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
            Conquistas, despedidas e o que fica para a vida
          </h2>
          {stories.length > 0 ? (
            <div className="mt-12 grid gap-x-12 gap-y-14 md:grid-cols-2">
              {stories.map((s) => (
                <StoryCard key={s.slug} story={s} />
              ))}
            </div>
          ) : (
            <p className="mt-8 max-w-xl leading-7 text-base-content/70">
              Ainda não há relatos publicados sobre isso. Quem já encerrou uma temporada, ou uma fase inteira na robótica, tem muito a contar
              para quem está começando.
            </p>
          )}
          <ButtonLink href={eetHref.submit} tone="primary" className="mt-10" iconLeft={<PenLine size={16} aria-hidden />}>
            Conte o que ficou para você
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="alem-conversa" className="relative isolate overflow-hidden bg-base-200/70 px-6 py-20 sm:py-28">
        <div aria-hidden="true" className="stage-dots absolute inset-0 -z-10 opacity-60" />
        <div className="mx-auto max-w-7xl">
          <Mark label="Continue a conversa" />
          <h2 id="alem-conversa" className="mt-5 text-3xl font-black tracking-tight sm:text-4xl">
            Para levar para o box
          </h2>
          <ConversationTags className="mt-8" />
        </div>
      </section>
    </>
  );
}
