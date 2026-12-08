import { Repeat2, Shuffle, SlidersHorizontal } from "lucide-react";
import { Reveal, Section, Sparkle, cn, toneText } from "@/components/stage";
import { STAGES } from "@/features/institutional/lib/every-stage-matters";
import { MethodologyCycle } from "./MethodologyCycle";
import { SectionMark } from "./SectionMark";

const freedom = [
  { icon: SlidersHorizontal, title: "Adaptar", text: "Cada equipe ajusta as etapas ao seu tempo, à sua modalidade e aos seus recursos." },
  { icon: Repeat2, title: "Revisitar", text: "Voltar a uma etapa não é retrocesso. É sinal de que a equipe aprendeu algo novo." },
  { icon: Shuffle, title: "Usar em partes", text: "Uma etapa sozinha já ajuda. Ninguém precisa percorrer o ciclo inteiro de uma vez." },
];

/** Seção 04 — a metodologia: o ciclo interativo, o mapa das etapas e o Evolve. Repeat. */
export function MethodologySection() {
  return (
    <Section id="metodologia" innerClassName="py-24 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <div>
            <SectionMark number="04" label="A metodologia Every Stage Matters" />
            <h2 className="stage-display mt-6 text-5xl sm:text-6xl lg:text-7xl">
              Oito etapas.{" "}
              <span className="inline-block -rotate-1 bg-primary px-3 pb-1 italic text-primary-content">Infinitas possibilidades.</span>
            </h2>
          </div>
          <p className="text-xl font-bold leading-8 text-base-content/75 lg:pb-2">Não existe um único caminho para evoluir.</p>
        </div>

        <div className="mt-16">
          <MethodologyCycle />
        </div>

        {/* mapa das oito etapas: tudo legível sem interagir (e sem JS) */}
        <div className="mt-20">
          <h3 className="stage-kicker text-base-content/50">/ As oito etapas, lado a lado</h3>
          <ol className="mt-6 grid grid-cols-2 border-l border-t border-base-300 sm:grid-cols-4">
            {STAGES.map((s) => {
              const Icon = s.icon;
              return (
                <li key={s.id} className="border-b border-r border-base-300 p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className={cn("font-mono text-xs font-bold", toneText[s.colorToken])}>{s.number}</span>
                    <Icon size={16} strokeWidth={1.8} aria-hidden className={toneText[s.colorToken]} />
                  </div>
                  <p className="mt-3 text-lg font-black leading-tight tracking-tight">{s.name}</p>
                  <p className="text-xs font-semibold text-base-content/55">{s.translation}</p>
                  <p className="mt-2 text-xs leading-5 text-base-content/65">{s.goal}</p>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Evolve. Repeat. */}
        <Reveal effect="fade-up">
          <div className="stage-night stage-noise relative mt-20 overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] px-6 py-12 sm:px-12 sm:py-14">
            <Sparkle size={30} tone="accent" shadow={false} className="absolute right-8 top-8 hidden sm:inline-block" />
            <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
              <div>
                {/* Share → Discover */}
                <svg viewBox="0 0 320 170" className="w-full max-w-[320px]" fill="none" aria-hidden="true">
                  <path
                    d="M250 120 C300 70 260 20 200 22 C140 24 120 60 70 52"
                    stroke="var(--color-accent)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className="esm-flow"
                    pathLength={1}
                    style={{ strokeDasharray: "0.012 0.038" }}
                  />
                  <path d="M80 42 L64 52 L80 62" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="250" cy="128" r="30" fill="var(--color-secondary)" />
                  <text x="250" y="133" textAnchor="middle" fill="var(--color-secondary-content)" fontSize="15" fontWeight="900" fontFamily="var(--font-mono)">08</text>
                  <text x="250" y="80" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="800" opacity=".8">Share</text>
                  <circle cx="40" cy="58" r="30" fill="var(--color-primary)" />
                  <text x="40" y="63" textAnchor="middle" fill="var(--color-primary-content)" fontSize="15" fontWeight="900" fontFamily="var(--font-mono)">01</text>
                  <text x="40" y="112" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="800" opacity=".8">Discover</text>
                </svg>
                <p className="stage-display mt-6 text-5xl sm:text-6xl">
                  Evolve<span className="text-accent">.</span> Repeat<span className="text-primary">.</span>
                </p>
              </div>

              <div>
                <p className="text-lg leading-8 opacity-85">
                  Quando uma equipe compartilha o que aprendeu, outra pessoa ganha uma pergunta nova. <strong>Share</strong> pode
                  dar origem a um novo <strong>Discover</strong>: na mesma equipe, na próxima temporada ou em outro canto da
                  comunidade.
                </p>
                <p className="mt-4 leading-7 opacity-70">
                  A metodologia é um mapa, não um trilho. Ela pode ser adaptada, revisitada e utilizada em partes, conforme o
                  que cada equipe precisa agora.
                </p>
                <ul className="mt-8 grid gap-6 sm:grid-cols-3">
                  {freedom.map(({ icon: Icon, title, text }) => (
                    <li key={title}>
                      <Icon size={20} strokeWidth={1.8} aria-hidden className="text-accent" />
                      <p className="mt-2 font-black">{title}</p>
                      <p className="mt-1 text-sm leading-6 opacity-70">{text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
