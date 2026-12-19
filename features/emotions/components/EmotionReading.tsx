import Link from "@/components/stage/core/StageLink";
import { ArrowLeft, ArrowRight, PenLine } from "lucide-react";
import { ButtonLink, Reveal, cn } from "@/components/stage";
import { EMOTION_THEMES, eetHref, storyTheme, themeQuestionKey, type EmotionTheme } from "../lib/content";
import type { PublicStoryCard } from "../types";
import { Mark, ThemeGlyph, toneVarOf } from "./Glyphs";
import { SupportNote } from "./PageIntro";
import { StoryCard } from "./StoryCard";

const ANCHORS = [
  { id: "leitura", label: "Leitura" },
  { id: "perguntas", label: "Perguntas" },
  { id: "equipe", label: "Com a equipe" },
  { id: "relatos", label: "Relatos" },
];

/** Página de leitura de um tema emocional. */
export function EmotionReading({ theme, stories }: { theme: EmotionTheme; stories: PublicStoryCard[] }) {
  const index = EMOTION_THEMES.findIndex((t) => t.slug === theme.slug);
  const prev = EMOTION_THEMES[(index + EMOTION_THEMES.length - 1) % EMOTION_THEMES.length];
  const next = EMOTION_THEMES[(index + 1) % EMOTION_THEMES.length];

  return (
    <article>
      <header className="stage-paper relative isolate overflow-hidden border-b border-base-300 px-6 pb-16 pt-10 sm:pt-14">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2" style={{ background: toneVarOf[theme.tone] }} />
        <div className="mx-auto max-w-7xl">
          <Link href={eetHref.emotions} className="inline-flex items-center gap-2 text-sm font-semibold text-base-content/60 hover:text-base-content">
            <ArrowLeft size={16} aria-hidden /> Todas as emoções
          </Link>
          <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-center">
            <div>
              <Mark number={theme.number} label="Por trás da competição" />
              <h1 className="stage-display mt-6 text-[clamp(2.5rem,6.6vw,5.6rem)] leading-[0.9]">{theme.title}</h1>
              <p className="mt-8 max-w-2xl text-xl font-semibold leading-relaxed tracking-tight sm:text-2xl">{theme.lead}</p>
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="O que este tema abrange">
                {theme.points.map((p) => (
                  <li key={p} className="rounded-full border border-base-300 bg-base-100 px-3 py-1 text-sm text-base-content/75">
                    {p.replace(/\.$/, "")}
                  </li>
                ))}
              </ul>
            </div>
            <ThemeGlyph shape={theme.shape} tone={theme.tone} size={280} className="mx-auto hidden max-w-full lg:block" />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 sm:py-20 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Nesta página" className="hidden lg:block">
          <ol className="sticky top-36 space-y-2 border-l border-base-300 pl-4 text-sm">
            {ANCHORS.map((a, i) => (
              <li key={a.id}>
                <a href={`#${a.id}`} className="flex gap-2 text-base-content/60 hover:text-base-content">
                  <span className="font-mono text-xs text-primary">{String(i + 1).padStart(2, "0")}</span>
                  {a.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0">
          <section id="leitura" aria-label="Leitura" className="scroll-mt-36 space-y-14">
            {theme.sections.map((s) => (
              <div key={s.heading} className="max-w-[68ch]">
                <h2 className="text-3xl font-black tracking-tight">{s.heading}</h2>
                <div className="mt-4 space-y-4 text-lg leading-8 text-base-content/80">
                  {s.paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </div>
            ))}
            <Reveal effect="fade-up">
              <blockquote
                className="relative max-w-3xl border-l-8 py-2 pl-6 text-[clamp(1.6rem,3.2vw,2.5rem)] font-black leading-[1.12] tracking-tight"
                style={{ borderColor: toneVarOf[theme.tone] }}
              >
                {theme.highlight}
              </blockquote>
            </Reveal>
          </section>

          <section id="perguntas" aria-labelledby="perguntas-title" className="mt-20 scroll-mt-36">
            <div className="stage-paper rounded-tl-[2.5rem] rounded-br-[2.5rem] border border-base-300 bg-base-200/50 p-7 sm:p-10">
              <Mark label="Perguntas para refletir" />
              <h2 id="perguntas-title" className="mt-5 text-3xl font-black tracking-tight">
                Sem resposta certa. Só a sua.
              </h2>
              <ol className="mt-8 space-y-4">
                {theme.questions.map((q, i) => (
                  <li key={q} className="grid gap-3 border-t border-dashed border-base-300 pt-4 sm:grid-cols-[3rem_1fr_auto] sm:items-baseline">
                    <span className="font-mono text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
                    <p className="text-xl font-bold leading-snug tracking-tight">{q}</p>
                    <Link
                      href={`${eetHref.pause}?pergunta=${themeQuestionKey(theme.slug, i)}`}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      <PenLine size={14} aria-hidden /> Escrever
                    </Link>
                  </li>
                ))}
              </ol>
              <p className="mt-8 text-sm text-base-content/60">
                O que você escreve na Pausa para sentir fica guardado só para você.
              </p>
            </div>
          </section>

          <section id="equipe" aria-labelledby="equipe-title" className="mt-20 scroll-mt-36">
            <Mark label="Como conversar com a equipe" />
            <h2 id="equipe-title" className="mt-5 max-w-2xl text-3xl font-black tracking-tight">
              Ideias para puxar o assunto sem transformar em sermão.
            </h2>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {theme.teamTips.map((tip, i) => (
                <li
                  key={tip.title}
                  className={cn(
                    "rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6",
                    i === 1 && "md:translate-y-6",
                  )}
                >
                  <span className="grid size-9 place-items-center rounded-tl-lg rounded-br-lg bg-base-content text-sm font-black text-base-100">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-black leading-tight">{tip.title}</h3>
                  <p className="mt-2 leading-7 text-base-content/70">{tip.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section id="relatos" aria-labelledby="relatos-tema-title" className="mt-24 scroll-mt-36">
            <Mark label="Relatos" />
            <h2 id="relatos-tema-title" className="mt-5 text-3xl font-black tracking-tight">
              Quem já passou por isso
            </h2>
            <p className="mt-2 text-base-content/60">
              Relatos sobre {theme.storyThemes.map((k) => storyTheme(k).label.toLowerCase()).join(" e ")}.
            </p>
            {stories.length > 0 ? (
              <div className="mt-10 grid gap-12 md:grid-cols-2 xl:grid-cols-3">
                {stories.map((s) => (
                  <StoryCard key={s.slug} story={s} />
                ))}
              </div>
            ) : (
              <p className="mt-8 max-w-xl rounded-tl-2xl rounded-br-2xl border border-dashed border-base-300 p-6 leading-7 text-base-content/70">
                Ainda não há relatos publicados sobre isso. Se você viveu algo parecido, sua história pode ajudar alguém que está passando
                pela mesma situação.
              </p>
            )}
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href={eetHref.storiesByTheme(theme.storyThemes[0])} tone="outline" iconRight={<ArrowRight size={16} aria-hidden />}>
                Mais relatos
              </ButtonLink>
              <ButtonLink href={eetHref.submit} tone="primary" iconLeft={<PenLine size={16} aria-hidden />}>
                Compartilhe sua história
              </ButtonLink>
            </div>
          </section>

          <SupportNote compact className="mt-20 max-w-2xl" />
        </div>
      </div>

      <nav aria-label="Outras emoções" className="border-t border-base-300">
        <div className="mx-auto grid max-w-7xl sm:grid-cols-2">
          <Link href={eetHref.emotion(prev.slug)} className="group flex items-center gap-4 border-base-300 px-6 py-8 hover:bg-base-200/60 sm:border-r">
            <ArrowLeft size={20} aria-hidden className="shrink-0 text-base-content/50 group-hover:text-primary" />
            <span>
              <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-base-content/50">Anterior · {prev.number}</span>
              <span className="mt-1 block text-lg font-black tracking-tight">{prev.title}</span>
            </span>
          </Link>
          <Link href={eetHref.emotion(next.slug)} className="group flex items-center justify-end gap-4 px-6 py-8 text-right hover:bg-base-200/60">
            <span>
              <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-base-content/50">Próxima · {next.number}</span>
              <span className="mt-1 block text-lg font-black tracking-tight">{next.title}</span>
            </span>
            <ArrowRight size={20} aria-hidden className="shrink-0 text-base-content/50 group-hover:text-primary" />
          </Link>
        </div>
      </nav>
    </article>
  );
}
