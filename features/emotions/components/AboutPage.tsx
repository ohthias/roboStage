import Link from "@robostage/stageui/core/StageLink";
import { ArrowUpRight } from "lucide-react";
import { ABOUT_SECTIONS, EET_FAMILY, eetHref } from "../lib/content";
import { STATUS_META } from "../lib/story-rules";
import { EmotionsMark, Mark } from "./Glyphs";
import { FinalMessage } from "./home/HomeSections";
import { PageIntro, SupportNote } from "./PageIntro";

const FLOW = ["draft", "pending", "in_review", "approved", "published"] as const;

/** Sobre o projeto: propósito, limites, moderação e privacidade. */
export function AboutPage() {
  return (
    <>
      <PageIntro
        label="Sobre o projeto"
        title="Cada emoção"
        highlight="faz parte."
        lead="O Faz Parte é uma iniciativa do RoboStage para falar do que acontece com as pessoas por trás dos robôs, das pontuações e dos troféus."
        aside={<EmotionsMark size={220} className="hidden lg:block" />}
      />

      <section aria-label="Every Stage Matters e Faz Parte" className="px-6 py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-2">
          {EET_FAMILY.map((f, i) => (
            <div
              key={f.name}
              className={
                i === 0
                  ? "stage-paper rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 p-8"
                  : "rounded-tl-[2rem] rounded-br-[2rem] bg-base-content p-8 text-base-100"
              }
            >
              <p className="stage-kicker text-xs opacity-60">/ {i === 0 ? "A metodologia" : "As pessoas"}</p>
              <p className="stage-display mt-4 text-3xl sm:text-4xl">{f.name}</p>
              <p className={`mt-1 text-lg font-bold ${i === 0 ? "text-primary" : ""}`}>{f.translation}</p>
              <p className="mt-4 leading-7 opacity-80">{f.text}</p>
              {i === 0 && (
                <Link href={f.href} className="mt-5 inline-flex items-center gap-1 font-bold text-primary underline-offset-4 hover:underline">
                  Conhecer Every Stage Matters <ArrowUpRight size={16} aria-hidden />
                </Link>
              )}
            </div>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-base-content/65">
          Os dois compartilham a mesma identidade, com propósitos distintos: um organiza o trabalho da equipe; o outro cuida de quem faz esse
          trabalho.
        </p>
      </section>

      <section aria-label="Como funciona" className="border-t border-base-300 px-6 py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="space-y-16">
            {ABOUT_SECTIONS.map((s, i) => (
              <div key={s.title} id={s.title === "Privacidade" ? "privacidade" : undefined} className="scroll-mt-36">
                <Mark number={String(i + 1).padStart(2, "0")} label={s.title} />
                <div className="mt-5 max-w-[66ch] space-y-4 text-lg leading-8 text-base-content/80">
                  {s.paragraphs.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <aside className="space-y-8 lg:sticky lg:top-36 lg:self-start">
            <div className="stage-paper rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-6">
              <p className="font-black tracking-tight">O caminho de um relato</p>
              <ol className="mt-5 space-y-4">
                {FLOW.map((s, i) => (
                  <li key={s} className="grid grid-cols-[1.75rem_1fr] gap-3">
                    <span className="grid size-7 place-items-center rounded-full border border-base-content text-xs font-black">{i + 1}</span>
                    <span>
                      <span className="block font-bold">{STATUS_META[s].label}</span>
                      <span className="block text-sm leading-6 text-base-content/65">{STATUS_META[s].author}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-dashed border-base-300 pt-4 text-sm leading-6 text-base-content/65">
                Se o relato não puder ser publicado, você recebe o motivo e pode ajustar e enviar de novo.
              </p>
              <Link href={eetHref.myStories} className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">
                Ver meus relatos <ArrowUpRight size={14} aria-hidden />
              </Link>
            </div>
            <SupportNote />
          </aside>
        </div>
      </section>

      <FinalMessage />
    </>
  );
}
