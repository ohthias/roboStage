import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Titulo } from "@/features/institutional/components/site/Blocos";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { ABOUT_SECTIONS, eetHref } from "../lib/content";
import { STATUS_META } from "../lib/story-rules";
import { EmotionsMark } from "./Glyphs";
import { Closing } from "./home/HomeSections";
import { PageIntro } from "./PageIntro";

const FLOW = ["draft", "pending", "in_review", "approved", "published"] as const;

/** Sobre: por que existe, os limites, o caminho de um relato e a privacidade. */
export function AboutPage() {
  return (
    <>
      <PageIntro
        title="Cada emoção faz parte"
        lead="O Faz Parte é a iniciativa do RoboStage para falar do que acontece com as pessoas por trás dos robôs, das pontuações e dos troféus."
        aside={<EmotionsMark size={260} className="hidden lg:block" />}
      />
      <Bloco tom="areia" bordaTopo="torn" bordaFim="torn">
        <div className="space-y-16">
          {ABOUT_SECTIONS.map((s) => (
            <section key={s.title} id={s.title === "Privacidade" ? "privacidade" : undefined} className="grid scroll-mt-36 gap-x-16 gap-y-4 border-t-2 border-base-content pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <h2 className="stage-display text-balance text-3xl sm:text-4xl">{s.title}</h2>
              <div className="max-w-[66ch] space-y-5 text-lg leading-8">
                {s.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </Bloco>
      <Bloco id="caminho">
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] [&>*]:min-w-0">
          <div className="self-start lg:sticky lg:top-36">
            <Titulo>O caminho de um relato</Titulo>
            <p className="mt-6 max-w-md text-lg leading-8">Se não puder ser publicado, você recebe o motivo, ajusta e envia de novo.</p>
            <TextLink href={eetHref.myStories} variant="action" className="mt-3 min-h-11">Ver meus relatos</TextLink>
          </div>
          <Pista>
            <Trechos className="gap-y-14">
              {FLOW.map((s) => (
                <Trecho key={s} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-6">
                  <Parada className="mt-1" />
                  <div>
                    <h3 className="text-2xl font-black tracking-tight">{STATUS_META[s].label}</h3>
                    <p className="mt-1 text-lg leading-8">{STATUS_META[s].author}</p>
                  </div>
                </Trecho>
              ))}
            </Trechos>
          </Pista>
        </div>
      </Bloco>
      <Closing />
    </>
  );
}
