import { Reveal, Section, cn, toneSoft, toneText } from "@/components/stage";
import { BELIEFS } from "@/features/institutional/lib/every-stage-matters";
import { SectionMark } from "./SectionMark";

/** Seção 03 — os seis princípios, como um índice editorial (sem grade de cards). */
export function CoreBeliefs() {
  return (
    <Section id="acreditamos" tone="muted" edgeTop="torn">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
          <div>
            <SectionMark number="03" label="Princípios" />
            <h2 className="stage-display mt-6 text-5xl sm:text-6xl">
              No que <span className="inline-block -rotate-1 bg-accent px-3 pb-1 italic text-accent-content">acreditamos.</span>
            </h2>
          </div>
          <p className="max-w-lg text-base leading-7 text-base-content/60 sm:text-lg lg:justify-self-end">
            Seis ideias que orientam cada decisão do RoboStage, das ferramentas mais simples aos eventos ao vivo.
          </p>
        </div>

        <ol className="mt-16 grid gap-x-16 md:grid-cols-2">
          {BELIEFS.map((b, i) => {
            const Icon = b.icon;
            return (
              <li key={b.number} className={cn("border-t border-base-300", i % 2 === 1 && "md:mt-16")}>
                <Reveal effect="fade-up" delay={(i % 2) * 90}>
                  <article className="group grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 py-8 sm:gap-x-7">
                    <span className={cn("stage-display text-6xl leading-none sm:text-7xl", toneText[b.colorToken])}>
                      {b.number}
                    </span>
                    <div>
                      <span
                        className={cn(
                          "inline-flex size-9 items-center justify-center rounded-tl-lg rounded-br-lg transition-colors",
                          toneSoft[b.colorToken],
                        )}
                      >
                        <Icon size={18} strokeWidth={1.8} aria-hidden />
                      </span>
                      <h3 className="mt-3 text-xl font-black tracking-tight sm:text-2xl">{b.title}</h3>
                      <p className="mt-2 max-w-sm text-sm leading-6 text-base-content/65 sm:text-base sm:leading-7">{b.text}</p>
                    </div>
                  </article>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}
