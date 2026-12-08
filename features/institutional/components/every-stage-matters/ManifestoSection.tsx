import { Fragment } from "react";
import { Reveal, Squiggle, cn } from "@/components/stage";
import { MANIFESTO, MANIFESTO_SIGNATURE } from "@/features/institutional/lib/every-stage-matters";
import { SectionMark } from "./SectionMark";

const marks = ["decoration-primary"];

/** Troca os trechos `**assim**` por um destaque tipográfico. */
function Emphasis({ text, seed }: { text: string; seed: number }) {
  return (
    <>
      {text.split("**").map((part, i) =>
        i % 2 ? (
          <strong
            key={i}
            className={cn(
              "font-black text-base-content underline decoration-[3px] underline-offset-[6px]",
              marks[(seed + i) % marks.length],
            )}
          >
            {part}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Seção 02 — o manifesto, em parágrafos curtos ligados por uma trajetória. */
export function ManifestoSection() {
  return (
    <section id="manifesto" aria-labelledby="manifesto-title" className="relative scroll-mt-20 bg-base-100 px-6 py-24 sm:py-32">
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionMark number="02" label="O manifesto" />
          <h2 id="manifesto-title" className="stage-display mt-6 text-5xl sm:text-6xl lg:text-7xl">
            Robótica vai além{" "}
            <span className="inline-block -rotate-1 bg-secondary px-3 pb-1 italic text-secondary-content">do robô.</span>
          </h2>
          <Squiggle size={90} tone="accent" className="mt-10 hidden lg:inline-block" />
        </div>

        <div className="relative">
          {/* trajetória que liga os trechos */}
          <span aria-hidden="true" className="absolute bottom-24 left-[7px] top-3 w-px bg-base-300 sm:left-[9px]" />
          <div className="space-y-10 sm:space-y-12">
            {MANIFESTO.map((p, i) => (
              <Reveal key={i} effect="fade-up" delay={60}>
                <div className="relative pl-9 sm:pl-12">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 top-2.5 size-[15px] rounded-full border-[3px] border-base-100 bg-info sm:size-[19px]",
                    )}
                  />
                  <p className="text-xl leading-9 text-base-content/70 sm:text-2xl sm:leading-10">
                    <Emphasis text={p} seed={i} />
                  </p>
                </div>
              </Reveal>
            ))}
            <Reveal effect="pop">
              <p className="stage-display pl-9 text-4xl sm:pl-12 sm:text-6xl">
                <span className="text-primary">{MANIFESTO_SIGNATURE.split(" ")[0]}</span>{" "}
                {MANIFESTO_SIGNATURE.split(" ").slice(1).join(" ")}
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
