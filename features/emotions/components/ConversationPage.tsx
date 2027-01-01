import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight } from "lucide-react";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco } from "@/features/institutional/components/site/Blocos";
import { CONVERSATIONS, eetHref, findEmotionTheme, type Conversation } from "../lib/content";
import { ThemeGlyph } from "./Glyphs";
import { ThemeChipLink } from "./home/HomeSections";
import { ShareActions } from "./ShareActions";

/** Uma frase, grande, pronta para mandar para alguém. */
export function ConversationPage({ conversation: c }: { conversation: Conversation }) {
  const next = CONVERSATIONS[(CONVERSATIONS.findIndex((x) => x.slug === c.slug) + 1) % CONVERSATIONS.length];
  const theme = findEmotionTheme(c.emotion);

  return (
    <article>
      <div className="stage-paper bg-neutral px-6 py-16 text-base-content sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,3fr)]">
          <div>
            <h1 className="stage-display text-balance text-5xl leading-[0.98] sm:text-7xl">{c.title}</h1>
            <div className="mt-9 max-w-2xl space-y-5 text-xl leading-9">
              {c.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
          {theme && <ThemeGlyph shape={theme.shape} tone={theme.tone} size={280} className="hidden h-auto w-full lg:block" />}
        </div>
      </div>
      <Bloco>
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2 [&>*]:min-w-0">
          <section>
            <h2 className="stage-display text-3xl">Mande para alguém</h2>
            <ShareActions path={eetHref.conversation(c.slug)} title={c.title} text={c.share} className="mt-6" />
          </section>
          <section>
            <h2 className="stage-display text-3xl">Para ler mais</h2>
            {theme && <ThemeChipLink slug={theme.slug} className="mt-5" />}
            <div className="mt-3">
              <TextLink href={eetHref.conversations} variant="action" className="min-h-11">Ver todas as frases</TextLink>
            </div>
          </section>
        </div>
        <Link href={eetHref.conversation(next.slug)} className="group mt-20 flex items-center justify-between gap-6 border-y-2 border-base-content py-8 focus-visible:outline-3 focus-visible:outline-primary">
          <span className="text-balance text-2xl font-black leading-tight tracking-tight underline-offset-4 group-hover:underline sm:text-4xl">
            <span className="sr-only">Próxima frase: </span>
            {next.title}
          </span>
          <ArrowRight size={30} aria-hidden className="shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </Bloco>
    </article>
  );
}
