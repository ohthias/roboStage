import { ButtonLink } from "@robostage/stageui";
import { Bloco, Titulo } from "@/features/institutional/components/site/Blocos";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { BEYOND_TROPHY, eetHref } from "../lib/content";
import type { PublicStoryCard } from "../types";
import { ConversationStrip, FinalMessage } from "./home/HomeSections";
import { PageIntro } from "./PageIntro";
import { StoryCard } from "./StoryCard";

/** Além do troféu: o que fica depois da temporada, com uma pergunta em cada parada. */
export function BeyondTrophyPage({ stories }: { stories: PublicStoryCard[] }) {
  return (
    <>
      <PageIntro
        title="Os resultados contam parte da nossa história"
        lead="Uma temporada também é feita do que não cabe numa tabela: os erros que mudaram o jeito de trabalhar, as pessoas que ficaram e as habilidades que apareceram sem ninguém perceber."
        aside={<ButtonLink href={eetHref.pause} size="lg">Escrever sobre a minha temporada</ButtonLink>}
      />
      <Bloco tom="areia" bordaTopo="torn">
        <h2 className="sr-only">O que fica</h2>
        <Pista>
          <Trechos>
            {BEYOND_TROPHY.map((item) => (
              <Trecho key={item.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-5 md:grid-cols-[3.5rem_minmax(0,1fr)] md:gap-x-10">
                <Parada className="mt-2" />
                <div className="grid gap-x-14 gap-y-4 lg:grid-cols-2">
                  <div>
                    <h3 className="stage-display text-balance text-3xl sm:text-4xl">{item.title}</h3>
                    <p className="mt-4 text-lg leading-8">{item.text}</p>
                  </div>
                  <p className="self-end text-balance text-2xl font-black leading-snug tracking-tight">{item.prompt}</p>
                </div>
              </Trecho>
            ))}
          </Trechos>
        </Pista>
      </Bloco>
      <Bloco id="relatos">
        <Titulo>Conquistas, despedidas e o que fica para a vida</Titulo>
        {stories.length > 0 ? (
          <div className="mt-12 grid gap-x-14 gap-y-14 md:grid-cols-2">
            {stories.map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        ) : (
          <p className="mt-8 max-w-2xl text-xl leading-8">Ainda não há relatos publicados sobre isso. Quem já encerrou uma temporada tem muito a contar para quem está começando.</p>
        )}
      </Bloco>
      <ConversationStrip />
      <FinalMessage />
    </>
  );
}
