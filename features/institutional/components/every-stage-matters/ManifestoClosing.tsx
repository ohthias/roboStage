import { ArrowRight } from "lucide-react";
import { ButtonLink, Reveal, Starburst } from "@/components/stage";
import { CLOSING_TEXT, INSTITUTIONAL_SIGNATURE } from "@/features/institutional/lib/every-stage-matters";
import { SectionMark } from "./SectionMark";
import { TrajectoryField } from "./TrajectoryField";

/** Seção 06 — o próximo palco é seu. */
export function ManifestoClosing() {
  return (
    <section
      id="proximo-palco"
      aria-labelledby="proximo-palco-title"
      className="stage-grid-on-color stage-noise relative isolate scroll-mt-20 overflow-hidden bg-primary px-6 py-24 text-primary-content sm:py-32"
    >
      <TrajectoryField className="absolute -bottom-40 -left-40 -z-10 hidden h-[520px] w-[520px] text-primary-content opacity-30 sm:block" />
      <Starburst size={84} tone="accent" rotate={12} className="absolute right-[8%] top-16 hidden md:inline-grid" />

      <div className="mx-auto max-w-6xl">
        <SectionMark number="06" label="O próximo palco" className="text-primary-content [&>span:first-child]:text-accent" />

        <Reveal effect="fade-up">
          <h2 id="proximo-palco-title" className="stage-display mt-8 max-w-4xl text-[clamp(1.5rem,3.6vw,5rem)] leading-[0.88]">
            O próximo palco é{" "}
            <span className="inline-block -rotate-1 bg-base-100 px-4 pb-2 italic text-primary shadow-[8px_8px_0_0_var(--color-secondary)]">
              seu.
            </span>
          </h2>
        </Reveal>

        <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <p className="max-w-2xl text-lg leading-8 opacity-90 sm:text-xl sm:leading-9">{CLOSING_TEXT}</p>
          <div className="lg:justify-self-end">
            <ButtonLink href="/" tone="accent" size="lg" iconRight={<ArrowRight size={18} aria-hidden />}>
              Explore o RoboStage
            </ButtonLink>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <p className="stage-display text-3xl sm:text-5xl">
            Every Stage Matters.
            <br />
            <span className="text-accent">Every Team Matters.</span>
          </p>
          <div className="flex items-center gap-3 sm:text-right">
            <p className="stage-kicker opacity-80">{INSTITUTIONAL_SIGNATURE}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
