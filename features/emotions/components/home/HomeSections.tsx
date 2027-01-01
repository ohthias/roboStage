import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight } from "lucide-react";
import { ButtonLink, cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Fecho, Titulo } from "@/features/institutional/components/site/Blocos";
import { Familia } from "@/features/institutional/components/site/Familia";
import { EET_CENTRAL_MESSAGE, EET_FINAL_MESSAGE, EMOTION_THEMES, REFLECTION_PROMPTS, STORIES_INTRO, SUBMIT_INTRO, eetHref } from "../../lib/content";
import type { PublicStoryCard } from "../../types";
import { ConversationTags } from "../ConversationTags";
import { ThemeGlyph } from "../Glyphs";
import { SupportNote } from "../PageIntro";
import { ScoreSheet } from "../ScoreSheet";
import { StoryCard } from "../StoryCard";

/** Pausa para sentir: as perguntas já são o caminho para escrever. */
export function PauseTeaser() {
  return (
    <Bloco tom="secondary" id="pausa">
      <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] [&>*]:min-w-0">
        <div>
          <Titulo>Dois minutos antes da próxima partida</Titulo>
          <p className="mt-6 max-w-md text-lg leading-8">
            Escolha uma pergunta e escreva. O que você guarda fica só na sua conta: equipe, mentores e moderação não têm acesso.
          </p>
          <ButtonLink href={eetHref.pause} tone="accent" size="lg" className="mt-8">Fazer uma pausa</ButtonLink>
        </div>
        <ul className="border-b border-current/35">
          {REFLECTION_PROMPTS.slice(0, 5).map((p) => (
            <li key={p.key} className="border-t border-current/35">
              <Link
                href={`${eetHref.pause}?pergunta=${p.key}`}
                className="group flex min-h-20 items-center justify-between gap-6 py-4 text-xl font-black leading-snug tracking-tight underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-current sm:text-2xl"
              >
                {p.text}
                <ArrowRight size={22} aria-hidden className="shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Bloco>
  );
}

/** O que a súmula não mostra. */
export function BeyondTeaser() {
  return (
    <Bloco tom="areia" bordaTopo="torn" bordaFim="torn">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] [&>*]:min-w-0">
        <div className="self-start lg:sticky lg:top-36">
          <Titulo>Os resultados contam parte da história</Titulo>
          <p className="mt-6 max-w-md text-lg leading-8">O resto da temporada fica fora da conta. Muitas vezes é o que mais dura.</p>
          <TextLink href={eetHref.beyond} variant="action" className="mt-4 min-h-11">Ler Além do troféu</TextLink>
        </div>
        <ScoreSheet />
      </div>
    </Bloco>
  );
}

export function StoriesTeaser({ stories }: { stories: PublicStoryCard[] }) {
  const [first, ...rest] = stories;
  return (
    <Bloco id="relatos">
      <Titulo lead={STORIES_INTRO}>Histórias de quem já passou por isso</Titulo>
      {first ? (
        <div className="mt-14">
          <StoryCard story={first} variant="feature" />
          {rest.length > 0 && (
            <div className="mt-14 grid gap-x-14 gap-y-12 border-t-2 border-base-content pt-12 md:grid-cols-2">
              {rest.map((s) => (
                <StoryCard key={s.slug} story={s} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-12 max-w-2xl border-l-4 border-primary pl-6 text-xl leading-8">
          Ainda não há relatos publicados. Cada história passa pela leitura da equipe RoboStage antes de aparecer aqui, e a sua pode ser a primeira.
        </p>
      )}
      <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3">
        <ButtonLink href={eetHref.submit} size="lg">Contar a minha</ButtonLink>
        {first && <TextLink href={eetHref.stories} variant="action" className="min-h-11">Ler todos os relatos</TextLink>}
      </div>
    </Bloco>
  );
}

/** As frases em crachás, na parede do box. */
export function ConversationStrip({ title = "Frases para levar para o box" }: { title?: string }) {
  return (
    <Bloco tom="muted" id="conversa">
      <Titulo lead="Recorte uma, mande para alguém da equipe ou leia antes da próxima partida. Cada frase tem um link próprio.">{title}</Titulo>
      <ConversationTags className="mt-10" />
    </Bloco>
  );
}

/** O que acreditamos, onde buscar ajuda e os outros movimentos. */
export function Closing({ familia = true }: { familia?: boolean }) {
  return (
    <>
      <Bloco>
        <div className="max-w-5xl space-y-6 text-pretty text-2xl font-black leading-snug tracking-tight sm:text-4xl">
          {EET_CENTRAL_MESSAGE.map((l) => (
            <p key={l} data-titulo>{l}</p>
          ))}
        </div>
        <SupportNote className="mt-20" />
        {familia && (
          <div className="mt-20">
            <h2 className="sr-only">Os outros movimentos do RoboStage</h2>
            <Familia atual="/faz-parte" />
          </div>
        )}
      </Bloco>
      <FinalMessage />
    </>
  );
}

export function FinalMessage() {
  return (
    <Fecho
      title={SUBMIT_INTRO.title}
      text={`${EET_FINAL_MESSAGE[1]} ${EET_FINAL_MESSAGE[2]}`}
      primary={<ButtonLink href={eetHref.submit} tone="accent" size="lg">Enviar meu relato</ButtonLink>}
      links={[
        { label: "Escrever só para mim", href: eetHref.pause },
        { label: "Como os relatos são cuidados", href: eetHref.about },
      ]}
    />
  );
}

/** Link curto para um tema, com a forma dele. */
export function ThemeChipLink({ slug, className }: { slug: string; className?: string }) {
  const t = EMOTION_THEMES.find((x) => x.slug === slug);
  if (!t) return null;
  return (
    <Link href={eetHref.emotion(t.slug)} className={cn("group inline-flex min-h-11 items-center gap-3 text-lg font-black focus-visible:outline-3 focus-visible:outline-primary", className)}>
      <ThemeGlyph shape={t.shape} tone={t.tone} size={48} />
      <span className="underline-offset-4 group-hover:underline">{t.title}</span>
    </Link>
  );
}
