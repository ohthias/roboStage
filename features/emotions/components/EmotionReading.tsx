import Link from "@robostage/stageui/core/StageLink";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ButtonLink } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { Estrada } from "@/features/institutional/components/site/Estrada";
import { Bloco, Linhas, Titulo } from "@/features/institutional/components/site/Blocos";
import { Movimento } from "@/features/institutional/components/site/Movimento";
import { EMOTION_THEMES, eetHref, themeQuestionKey, type EmotionTheme } from "../lib/content";
import type { PublicStoryCard } from "../types";
import { ThemeGlyph } from "./Glyphs";
import { SupportNote } from "./PageIntro";
import { StoryCard } from "./StoryCard";

/** A leitura de um tema: o texto, as perguntas para escrever, a conversa com a equipe e quem já viveu. */
export function EmotionReading({ theme, stories }: { theme: EmotionTheme; stories: PublicStoryCard[] }) {
  const n = EMOTION_THEMES.length;
  const index = EMOTION_THEMES.findIndex((t) => t.slug === theme.slug);
  const prev = EMOTION_THEMES[(index + n - 1) % n];
  const next = EMOTION_THEMES[(index + 1) % n];

  return (
    <article>
      <Movimento />
      <header className="px-6">
        <div className="mx-auto grid max-w-7xl gap-x-16 lg:min-h-[32rem] lg:grid-cols-12 [&>*]:min-w-0">
          <div className="flex flex-col justify-center py-14 lg:col-span-7 lg:py-20">
            <h1 className="stage-display text-balance text-5xl leading-[0.95] sm:text-6xl xl:text-7xl">{theme.title}</h1>
            <p className="mt-7 max-w-2xl text-pretty text-xl font-bold leading-relaxed sm:text-2xl">{theme.lead}</p>
          </div>
          <div className="-mx-6 grid place-items-center bg-neutral py-10 text-base-content lg:col-span-5 lg:mx-0 lg:rounded-tl-[4rem]">
            <ThemeGlyph shape={theme.shape} tone={theme.tone} size={320} className="h-auto w-44 sm:w-64 lg:w-80" />
          </div>
        </div>
      </header>
      <Estrada
        label="Nesta página"
        items={[
          { label: "Leitura", href: "#leitura" },
          { label: "Perguntas", href: "#perguntas" },
          { label: "Com a equipe", href: "#equipe" },
          { label: "Relatos", href: "#relatos" },
        ]}
      />

      <Bloco id="leitura" className="scroll-mt-28">
        <div className="space-y-16">
          {theme.sections.map((s) => (
            <section key={s.heading} className="grid gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <h2 className="stage-display text-balance text-3xl sm:text-4xl">{s.heading}</h2>
              <div className="max-w-[66ch] space-y-5 text-lg leading-8">
                {s.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Bloco>

      <Bloco id="perguntas" tom="secondary" className="scroll-mt-28">
        <p className="max-w-5xl text-balance text-3xl font-black leading-tight tracking-tight sm:text-5xl sm:leading-[1.1]">{theme.highlight}</p>
        <h2 className="mt-16 text-2xl font-black">Escolha uma pergunta e responda só para você</h2>
        <ul className="mt-6 border-b border-current/35">
          {theme.questions.map((q, i) => (
            <li key={q} className="border-t border-current/35">
              <Link
                href={`${eetHref.pause}?pergunta=${themeQuestionKey(theme.slug, i)}`}
                className="group flex min-h-16 items-center justify-between gap-6 py-4 text-lg font-bold leading-snug underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-current sm:text-xl"
              >
                {q}
                <ArrowRight size={22} aria-hidden className="shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </Bloco>

      <Bloco id="equipe" className="scroll-mt-28">
        <Titulo lead="Três jeitos de puxar o assunto sem virar sermão.">Para conversar com a equipe</Titulo>
        <Linhas className="mt-12" items={theme.teamTips.map((t) => ({ title: t.title, text: t.text }))} />
      </Bloco>

      <Bloco id="relatos" tom="areia" bordaTopo="torn" className="scroll-mt-28">
        <Titulo>Quem já passou por isso</Titulo>
        {stories.length > 0 ? (
          <div className="mt-12 grid gap-x-12 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
            {stories.map((s) => (
              <StoryCard key={s.slug} story={s} />
            ))}
          </div>
        ) : (
          <p className="mt-8 max-w-2xl text-xl leading-8">Ainda não há relatos publicados sobre isso. Se você viveu algo parecido, sua história pode ajudar alguém na mesma situação.</p>
        )}
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={eetHref.submit}>Contar a minha</ButtonLink>
          <TextLink href={eetHref.storiesByTheme(theme.storyThemes[0])} variant="action" className="min-h-11">Ver mais relatos</TextLink>
        </div>
      </Bloco>

      <Bloco>
        <SupportNote />
        <nav aria-label="Outras emoções" className="mt-20 grid gap-x-16 sm:grid-cols-2">
          {[
            { t: prev, Icon: ArrowLeft, label: "Antes" },
            { t: next, Icon: ArrowRight, label: "Depois" },
          ].map(({ t, Icon, label }) => (
            <Link key={label} href={eetHref.emotion(t.slug)} className="group flex min-h-24 items-center gap-5 border-t-2 border-base-content py-5 focus-visible:outline-3 focus-visible:outline-primary">
              <ThemeGlyph shape={t.shape} tone={t.tone} size={72} />
              <span className="flex-1 text-2xl font-black leading-tight tracking-tight underline-offset-4 group-hover:underline">
                <span className="sr-only">{label}: </span>
                {t.title}
              </span>
              <Icon size={24} aria-hidden className="shrink-0" />
            </Link>
          ))}
        </nav>
      </Bloco>
    </article>
  );
}
