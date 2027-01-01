import Link from "@robostage/stageui/core/StageLink";
import { ArrowLeft, PenLine } from "lucide-react";
import { ButtonLink } from "@robostage/stageui";
import { EMOTION_THEMES, eetHref, storyTheme } from "../lib/content";
import type { PublicStory, PublicStoryCard } from "../types";
import { Mark, toneVarOf } from "./Glyphs";
import { ThemeChipLink } from "./home/HomeSections";
import { ShareActions } from "./ShareActions";
import { StoryBody } from "./StoryBody";
import { StoryCard, StoryMeta, formatStoryDate } from "./StoryCard";
import { textLink } from "@/components/kit/TextLink";
import { reportHref } from "@/features/trust/lib/catalog";

const CONTACT = "robostage.dev@gmail.com";

/** Leitura de um relato: o texto em primeiro plano, sem métricas nem reações. */
export function StoryArticle({ story, related }: { story: PublicStory; related: PublicStoryCard[] }) {
  const theme = storyTheme(story.theme);
  const emotions = EMOTION_THEMES.filter((t) => (t.storyThemes as readonly string[]).includes(story.theme)).slice(0, 2);

  return (
    <article>
      <header className="stage-paper relative border-b border-base-300 px-6 pb-14 pt-10 sm:pt-14">
        <div className="mx-auto max-w-4xl">
          <Link href={eetHref.stories} className="inline-flex items-center gap-2 text-sm font-semibold text-base-content/60 hover:text-base-content">
            <ArrowLeft size={16} aria-hidden /> Relatos
          </Link>
          <p className="mt-10 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-base-content/60">
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: toneVarOf[theme.tone] }} />
            <Link href={eetHref.storiesByTheme(theme.key)} className="hover:text-base-content hover:underline">
              {theme.label}
            </Link>
          </p>
          <h1 className="stage-display mt-5 text-[clamp(2.3rem,6vw,4.8rem)] leading-[0.95]">{story.title}</h1>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-base-300 pt-5">
            <div>
              <p className="text-lg font-black">{story.author}</p>
              <StoryMeta story={story} />
            </div>
            <p className="text-sm text-base-content/60">
              <time dateTime={story.publishedAt}>{formatStoryDate(story.publishedAt)}</time> · {story.readingMinutes} min de leitura
            </p>
          </div>
        </div>
      </header>

      {story.coverUrl && (
        <figure className="mx-auto max-w-5xl px-6 pt-12">
          <div className="overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] border border-base-300 bg-base-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={story.coverUrl} alt={story.coverAlt ?? ""} className="max-h-[70vh] w-full object-cover" />
          </div>
        </figure>
      )}

      <div className="px-6 py-14 sm:py-20">
        <StoryBody body={story.body} className="mx-auto" />

        <footer className="mx-auto mt-16 max-w-[66ch] space-y-10">
          <div className="flex items-center gap-4" aria-hidden="true">
            <span className="h-px flex-1 bg-base-300" />
            <span className="font-mono text-xs text-base-content/40">fim</span>
            <span className="h-px flex-1 bg-base-300" />
          </div>
          <p className="text-base leading-7 text-base-content/70">
            Obrigado, {story.author === "Anônimo" ? "pessoa que escreveu," : `${story.author},`} por compartilhar. Se esta história fez sentido
            para você, talvez faça para alguém da sua equipe também.
          </p>
          <ShareActions path={eetHref.story(story.slug)} title={story.title} text={`"${story.title}", um relato no Faz Parte.`} />
          {emotions.length > 0 && (
            <div>
              <p className="stage-kicker text-xs opacity-55">/ Para continuar pensando</p>
              <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
                {emotions.map((t) => (
                  <ThemeChipLink key={t.slug} slug={t.slug} />
                ))}
              </div>
            </div>
          )}
          <p className="text-xs leading-5 text-base-content/50">
            Relato publicado com autorização de quem escreveu, depois de revisão da equipe RoboStage. Você aparece nesta história e quer pedir
            uma correção ou remoção? Escreva para{" "}
            <a href={`mailto:${CONTACT}?subject=${encodeURIComponent(`Relato: ${story.slug}`)}`} className={textLink()}>
              {CONTACT}
            </a>
            . Viu algo que não devia estar aqui?{" "}
            <Link href={reportHref({ story: story.slug, url: eetHref.story(story.slug) })} className={textLink()}>
              Denuncie este relato
            </Link>
            .
          </p>
        </footer>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="border-t border-base-300 bg-base-200/40 px-6 py-20 stage-paper">
          <div className="mx-auto max-w-6xl">
            <Mark label={theme.label} />
            <h2 id="relacionados" className="mt-5 text-3xl font-black tracking-tight">
              Outras histórias sobre isso
            </h2>
            <div className="mt-10 grid gap-12 md:grid-cols-3">
              {related.map((s) => (
                <StoryCard key={s.slug} story={s} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="px-6 py-20">
        <div className="mx-auto flex max-w-4xl flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="stage-display text-3xl sm:text-4xl">Sua história também importa.</p>
          <ButtonLink href={eetHref.submit} tone="primary" size="lg" iconLeft={<PenLine size={18} aria-hidden />}>
            Envie seu relato
          </ButtonLink>
        </div>
      </section>
    </article>
  );
}
