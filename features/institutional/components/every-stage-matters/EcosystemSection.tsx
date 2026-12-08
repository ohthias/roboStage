import { Gear, Reveal, Section } from "@/components/stage";
import { ECOSYSTEM_MESSAGE } from "@/features/institutional/lib/every-stage-matters";
import { EcosystemConnections } from "./EcosystemConnections";
import { SectionMark } from "./SectionMark";

/** Seção 05 — um ecossistema, muitas jornadas. */
export function EcosystemSection() {
  return (
    <Section id="ecossistema" tone="muted" edgeTop="torn" edgeBottom="torn" innerClassName="py-24 sm:py-32">
      <div className="mx-auto max-w-6xl">
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <Gear size={110} tone="accent" motion="spin" className="absolute -right-6 -top-16 hidden lg:inline-block" />
          <div>
            <SectionMark number="05" label="Ecossistema" />
            <h2 className="stage-display mt-6 text-5xl sm:text-6xl">
              Um ecossistema,{" "}
              <span className="inline-block -rotate-1 bg-secondary px-3 pb-1 italic text-secondary-content">muitas jornadas.</span>
            </h2>
          </div>
          <p className="max-w-md text-base leading-7 text-base-content/65">
            Cada vertente do RoboStage nasceu para apoiar um momento da jornada. Juntas, elas se completam como peças de um
            mesmo mecanismo.
          </p>
        </div>

        <div className="mt-14">
          <EcosystemConnections />
        </div>

        <Reveal effect="fade-up">
          <blockquote className="relative mt-16 max-w-4xl border-l-4 border-primary pl-6 sm:pl-10">
            <p className="stage-display text-2xl leading-tight sm:text-4xl">{ECOSYSTEM_MESSAGE}</p>
          </blockquote>
        </Reveal>
      </div>
    </Section>
  );
}
