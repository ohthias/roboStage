import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight, ArrowUpRight, PenLine } from "lucide-react";
import { ButtonLink, Reveal, cn } from "@robostage/stageui";
import {
  BEYOND_QUOTE,
  EET_CENTRAL_MESSAGE,
  EET_FAMILY,
  EET_FINAL_MESSAGE,
  EET_NAME,
  EET_SIGNATURE,
  EET_TAGLINE,
  EMOTION_THEMES,
  REFLECTION_PROMPTS,
  STORIES_INTRO,
  eetHref,
} from "../../lib/content";
import type { PublicStoryCard } from "../../types";
import { EmotionsMark, Mark, ThemeGlyph } from "../Glyphs";
import { StoryCard } from "../StoryCard";
import { ThemeIndex } from "../ThemeIndex";
import { ConversationTags } from "../ConversationTags";
import { ScoreSheet } from "../ScoreSheet";
import { textLink } from "@/components/kit/TextLink";

/** A mensagem central, em três tempos, sobre papel. */
export function CentralMessage() {
  return (
    <section aria-label="Mensagem central" className="border-y border-base-300 bg-base-200/50 px-6 py-20 stage-paper sm:py-28">
      <div className="mx-auto max-w-5xl">
        <Mark label="O que acreditamos" />
        <ol className="mt-10 space-y-8">
          {EET_CENTRAL_MESSAGE.map((line, i) => (
            <Reveal as="li" key={line} effect="fade-up" delay={i * 120} className="grid gap-4 sm:grid-cols-[4rem_1fr]">
              <span className="font-mono text-sm text-primary">0{i + 1}</span>
              <p className={cn("stage-display text-[clamp(1.6rem,3.6vw,2.9rem)] leading-[1.05]", i === 2 && "text-primary")}>{line}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** B. Por trás da competição — os seis temas. */
export function BehindCompetition() {
  return (
    <section id="por-tras" aria-labelledby="por-tras-title" className="scroll-mt-32 px-6 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
          <div>
            <Mark number="01" label="Por trás da competição" />
            <h2 id="por-tras-title" className="stage-display mt-6 text-[clamp(2.2rem,5vw,4.2rem)] leading-[0.92]">
              O que a pontuação não mostra.
            </h2>
          </div>
          <p className="max-w-xl text-lg leading-8 text-base-content/70 lg:justify-self-end">
            Seis experiências que quase toda pessoa da robótica competitiva já viveu. Cada uma tem uma leitura própria, perguntas para
            pensar sozinho e sugestões para conversar com a equipe.
          </p>
        </div>
        <ThemeIndex className="mt-16" />
      </div>
    </section>
  );
}

/** C. Relatos — prévia. */
export function StoriesTeaser({ stories }: { stories: PublicStoryCard[] }) {
  const [first, ...rest] = stories;
  return (
    <section aria-labelledby="relatos-title" className="stage-night stage-noise relative isolate overflow-hidden px-6 py-24 sm:py-32">
      <EmotionsMark size={420} className="pointer-events-none absolute -right-40 -top-24 -z-10 text-white opacity-[0.08]" />
      <div className="mx-auto max-w-7xl">
        <Mark number="02" label="Relatos" className="[&>span:first-child]:text-accent" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <h2 id="relatos-title" className="stage-display text-[clamp(2.2rem,5vw,4.2rem)] leading-[0.92]">
            Histórias que também merecem ser contadas.
          </h2>
          <p className="max-w-md text-lg leading-8 opacity-75">{STORIES_INTRO}</p>
        </div>

        {first ? (
          <div className="mt-16 grid gap-12 rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-100 p-6 text-base-content sm:p-10">
            <StoryCard story={first} variant="feature" />
            {rest.length > 0 && (
              <div className="grid gap-10 border-t border-dashed border-base-300 pt-10 md:grid-cols-2">
                {rest.map((s) => (
                  <StoryCard key={s.slug} story={s} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-16 max-w-2xl rounded-tl-[2rem] rounded-br-[2rem] border border-dashed border-white/25 p-8">
            <p className="text-2xl font-black tracking-tight">As primeiras histórias estão sendo escritas.</p>
            <p className="mt-3 leading-7 opacity-75">
              Os relatos aparecem aqui depois de passar pela leitura cuidadosa da equipe RoboStage. A sua pode ser uma das primeiras.
            </p>
          </div>
        )}

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <ButtonLink href={eetHref.stories} tone="accent" iconRight={<ArrowRight size={18} aria-hidden />}>
            Ler os relatos
          </ButtonLink>
          <ButtonLink href={eetHref.submit} tone="ghost" className="text-white hover:bg-white/10" iconLeft={<PenLine size={18} aria-hidden />}>
            Envie seu relato
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

/** E. Pausa para sentir — convite. */
export function PauseTeaser() {
  const prompts = REFLECTION_PROMPTS.slice(0, 4);
  return (
    <section aria-labelledby="pausa-title" className="px-6 py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <Mark number="03" label="Pausa para sentir" />
          <h2 id="pausa-title" className="stage-display mt-6 text-[clamp(2.2rem,5vw,4.2rem)] leading-[0.92]">
            Antes de seguir, <span className="text-primary">perceba.</span>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-8 text-base-content/70">
            Perguntas sem resposta certa, para nomear o que você está sentindo. O que você escreve fica guardado só para você: não vai
            para a equipe, para mentores, nem para a moderação.
          </p>
          <ButtonLink href={eetHref.pause} tone="ink" className="mt-8" iconRight={<ArrowRight size={18} aria-hidden />}>
            Fazer uma pausa
          </ButtonLink>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {prompts.map((p, i) => (
            <li key={p.key}>
              <Link
                href={`${eetHref.pause}?pergunta=${p.key}`}
                className={cn(
                  "stage-paper group flex h-full flex-col justify-between gap-6 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6 transition-all hover:-translate-y-0.5 hover:border-base-content",
                  i % 2 === 1 && "sm:translate-y-8 sm:hover:translate-y-7",
                )}
              >
                <span className="stage-kicker text-[11px] opacity-50">/ {p.moment}</span>
                <span className="text-xl font-black leading-tight tracking-tight">{p.text}</span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-4 group-hover:underline">
                  Escrever sobre isso <ArrowRight size={14} aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** F. Além do troféu — prévia: a súmula com o placar em branco. */
export function BeyondTeaser() {
  const [before, after] = BEYOND_QUOTE.split(". ");
  return (
    <section aria-labelledby="alem-title" className="relative isolate overflow-hidden px-6 py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <Mark number="04" label="Além do troféu" />
          <h2 id="alem-title" className="stage-display mt-6 text-[clamp(2.2rem,4.6vw,4.2rem)] leading-[0.92]">
            {before}.{" "}
            <span className="mt-2 inline-block -rotate-1 bg-primary px-3 pb-1 italic text-primary-content">{after}</span>
          </h2>
          <p className="mt-8 max-w-md text-lg leading-8 text-base-content/70">
            Na súmula oficial só entra o que a mesa mede. O resto da temporada fica fora da conta e, muitas vezes, é o que mais dura.
          </p>
          <Link href={eetHref.beyond} className="mt-8 inline-flex items-center gap-2 font-bold text-primary underline-offset-4 hover:underline">
            Ler Além do troféu <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <ScoreSheet />
      </div>
    </section>
  );
}

/** G. Continue a conversa — crachás presos na parede do box. */
export function ConversationStrip() {
  return (
    <section aria-labelledby="conversa-title" className="relative isolate overflow-hidden border-y border-base-300 bg-base-200/70 px-6 py-24 sm:py-32">
      {/* parede de pinos (pegboard) do box */}
      <div aria-hidden="true" className="stage-dots absolute inset-0 -z-10 opacity-60" />
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <div>
            <Mark number="05" label="Continue a conversa" />
            <h2 id="conversa-title" className="stage-display mt-6 text-[clamp(2.2rem,5vw,4.2rem)] leading-[0.92]">
              Frases para levar{" "}
              <span className="inline-block rotate-1 border-2 border-base-content bg-base-100 px-3 pb-1 shadow-[5px_5px_0_0_var(--color-base-content)]">
                para o box.
              </span>
            </h2>
          </div>
          <div className="lg:justify-self-end">
            <p className="max-w-sm leading-7 text-base-content/70">
              Pegue uma, mande para alguém da equipe, leia antes da próxima partida. Cada frase tem um link próprio.
            </p>
            <Link href={eetHref.conversations} className="mt-4 inline-flex items-center gap-2 font-bold text-primary underline-offset-4 hover:underline">
              Ver todas <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
        <ConversationTags className="mt-10" />
      </div>
    </section>
  );
}

/** Fechamento: a mensagem final e a ligação com Every Stage Matters. */
export function FinalMessage() {
  return (
    <section aria-labelledby="final-title" className="stage-grid-on-color stage-noise relative isolate overflow-hidden bg-primary px-6 py-24 text-primary-content sm:py-32">
      <EmotionsMark size={520} className="pointer-events-none absolute -bottom-48 -right-40 -z-10 text-primary-content opacity-25" />
      <div className="mx-auto max-w-6xl">
        <Mark label="Para terminar" className="text-primary-content" />
        <div className="mt-10 max-w-4xl space-y-6 text-[clamp(1.25rem,2.4vw,1.9rem)] font-bold leading-[1.35] tracking-tight">
          {EET_FINAL_MESSAGE.map((p, i) =>
            i === EET_FINAL_MESSAGE.length - 1 ? (
              <p key={p} id="final-title" className="stage-display text-[clamp(2rem,4.6vw,4rem)] leading-[0.95]">
                {p}
              </p>
            ) : (
              <p key={p} className="opacity-90">
                {p}
              </p>
            ),
          )}
        </div>

        <div className="mt-16 grid gap-10 border-t border-current/25 pt-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)]">
          <p className="stage-display text-3xl sm:text-5xl">
            {EET_NAME}.
            <br />
            <span className="text-accent">{EET_TAGLINE}</span>
            <span className="mt-4 block text-lg font-bold tracking-tight opacity-80 sm:text-xl">{EET_SIGNATURE}</span>
          </p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {EET_FAMILY.map((f) => (
              <li key={f.name} className="rounded-tl-2xl rounded-br-2xl border border-current/25 p-5">
                <p className="font-black">{f.name}</p>
                <p className="text-accent">{f.translation}</p>
                <p className="mt-2 text-sm leading-6 opacity-85">{f.text}</p>
                {f.href === "/every-stage-matters" && (
                  <Link href={f.href} className={textLink("inline", "mt-3 inline-flex items-center gap-1 text-sm font-bold")}>
                    Conhecer <ArrowUpRight size={14} aria-hidden />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Glyph + rótulo, para listas compactas de temas (rodapé de páginas de leitura). */
export function ThemeChipLink({ slug, className }: { slug: string; className?: string }) {
  const t = EMOTION_THEMES.find((x) => x.slug === slug);
  if (!t) return null;
  return (
    <Link href={eetHref.emotion(t.slug)} className={cn("group inline-flex items-center gap-3 font-bold hover:text-primary", className)}>
      <ThemeGlyph shape={t.shape} tone={t.tone} size={40} />
      <span className="underline-offset-4 group-hover:underline">{t.title}</span>
    </Link>
  );
}
