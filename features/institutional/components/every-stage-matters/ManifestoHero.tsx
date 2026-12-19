import { ArrowDown } from "lucide-react";
import { ButtonLink, PauseOffscreen, Reveal } from "@/components/stage";
import { ESM_CHAPTERS, HERO_TEXT } from "@/features/institutional/lib/every-stage-matters";
import { EsmMark } from "./EsmMark";

/**
 * Abertura: o nome, a frase de entrada e o roteiro da história (os quatro
 * capítulos como perguntas, cada um é um link). Quem tem pressa pula
 * direto para "Na prática". À direita, o símbolo do ciclo, animado.
 * Sem selo, sem trajetórias ao fundo: só o essencial.
 */
export function ManifestoHero() {
  return (
    <PauseOffscreen
      as="section"
      aria-labelledby="esm-title"
      className="stage-night stage-noise relative isolate overflow-hidden px-6 pb-16 pt-14 sm:pb-20 sm:pt-20"
    >
      <div aria-hidden="true" className="stage-dots absolute inset-0 -z-10 opacity-30" />

      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] [&>*]:min-w-0">
        <div>
          <Reveal effect="fade-up">
            <p className="font-mono text-xs tracking-[0.2em] opacity-60">/ MANIFESTO ROBOSTAGE</p>
            <h1 id="esm-title" className="stage-display mt-6 text-[clamp(3rem,10vw,7rem)] uppercase leading-[0.85]">
              <span className="block">Every</span>
              <span className="relative my-2 inline-block -rotate-1 bg-primary px-4 pb-2 pt-1 italic text-primary-content shadow-[8px_8px_0_0_var(--color-secondary)] sm:px-6">
                Stage
              </span>
              <span className="block">
                Matters<span className="text-accent">.</span>
              </span>
            </h1>
          </Reveal>

          <Reveal effect="fade-up" delay={120}>
            <p className="mt-8 max-w-xl text-lg leading-8 opacity-80 sm:text-xl sm:leading-9">{HERO_TEXT}</p>
          </Reveal>

          <Reveal effect="fade-up" delay={220}>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <ButtonLink href="#por-que" tone="primary" size="lg" iconRight={<ArrowDown size={18} aria-hidden />}>
                Começar a leitura
              </ButtonLink>
              <a
                href="#na-pratica"
                className="inline-flex min-h-11 items-center text-base font-bold underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Já conheço: ir para a prática
              </a>
            </div>
          </Reveal>
        </div>

        <Reveal effect="pop" delay={160} className="mx-auto w-full max-w-[11rem] sm:max-w-[20rem] lg:max-w-none">
          <EsmMark animated surface="var(--stage-night)" size={420} className="h-auto w-full text-white" />
          <p className="mt-3 text-center font-mono text-[11px] uppercase tracking-[0.2em] opacity-60">8 etapas · Share → Discover</p>
        </Reveal>
      </div>

      {/* O roteiro da história */}
      <nav aria-label="Roteiro do manifesto" className="mx-auto mt-14 max-w-6xl border-t border-white/15 pt-6">
        <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {ESM_CHAPTERS.map((c) => (
            <li key={c.id}>
              <a
                href={`#${c.id}`}
                className="group block rounded-tl-lg rounded-br-lg py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                <span className="font-mono text-xs text-accent">{c.number}</span>
                <span className="ml-2 font-black">{c.label}</span>
                <span className="mt-0.5 block text-sm opacity-65 transition-opacity group-hover:opacity-100">{c.question}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </PauseOffscreen>
  );
}
