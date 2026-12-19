import Link from "@/components/stage/core/StageLink";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CONVERSATIONS, eetHref, findEmotionTheme, type Conversation } from "../lib/content";
import { EmotionsMark, toneVarOf } from "./Glyphs";
import { ThemeChipLink } from "./home/HomeSections";
import { ShareActions } from "./ShareActions";

/** Um texto curto, grande, pronto para compartilhar. */
export function ConversationPage({ conversation: c }: { conversation: Conversation }) {
  const index = CONVERSATIONS.findIndex((x) => x.slug === c.slug);
  const next = CONVERSATIONS[(index + 1) % CONVERSATIONS.length];
  const theme = findEmotionTheme(c.emotion);

  return (
    <article className="px-6 py-12 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <Link href={eetHref.conversations} className="inline-flex items-center gap-2 text-sm font-semibold text-base-content/60 hover:text-base-content">
          <ArrowLeft size={16} aria-hidden /> Continue a conversa
        </Link>

        <div className="stage-paper relative mt-8 overflow-hidden rounded-tl-[3rem] rounded-br-[3rem] border border-base-300 bg-base-100 p-8 shadow-[10px_10px_0_0_var(--color-base-content)] sm:p-14">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-2" style={{ background: toneVarOf[c.tone] }} />
          <EmotionsMark size={300} className="pointer-events-none absolute -bottom-24 -right-20 opacity-[0.12]" />
          <p className="font-mono text-sm text-primary">{String(index + 1).padStart(2, "0")} / {String(CONVERSATIONS.length).padStart(2, "0")}</p>
          <h1 className="stage-display relative mt-6 max-w-4xl text-[clamp(2.2rem,6vw,4.8rem)] leading-[0.95]">{c.title}</h1>
          <div className="relative mt-10 max-w-2xl space-y-4 text-lg leading-8 text-base-content/80 sm:text-xl sm:leading-9">
            {c.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <p className="relative mt-10 text-sm font-semibold text-base-content/50">Faz Parte · RoboStage</p>
        </div>

        <div className="mt-10">
          <p className="stage-kicker text-xs opacity-55">/ Compartilhar</p>
          <ShareActions className="mt-4" path={eetHref.conversation(c.slug)} title={c.title} text={c.share} />
        </div>

        <div className="mt-16 grid gap-8 border-t border-base-300 pt-10 sm:grid-cols-2">
          {theme && (
            <div>
              <p className="stage-kicker text-xs opacity-55">/ Para ler mais</p>
              <ThemeChipLink slug={theme.slug} className="mt-4" />
            </div>
          )}
          <Link href={eetHref.conversation(next.slug)} className="group sm:text-right">
            <span className="stage-kicker text-xs opacity-55">/ Próxima</span>
            <span className="mt-3 flex items-center gap-2 text-lg font-black leading-tight tracking-tight group-hover:text-primary sm:justify-end">
              {next.title} <ArrowRight size={18} aria-hidden className="shrink-0" />
            </span>
          </Link>
        </div>
      </div>
    </article>
  );
}
