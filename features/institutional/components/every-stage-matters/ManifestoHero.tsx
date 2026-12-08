import { ArrowDown } from "lucide-react";
import { ButtonLink, PauseOffscreen } from "@/components/stage";
import { ESM_ANCHORS, HERO_TEXT } from "@/features/institutional/lib/every-stage-matters";
import { TrajectoryField } from "./TrajectoryField";

/** Seção 01 — abertura tipográfica, STAGE em destaque e trajetórias ao fundo. */
export function ManifestoHero() {
  return (
    <PauseOffscreen
      as="section"
      aria-labelledby="esm-title"
      className="stage-night stage-noise relative isolate overflow-hidden px-6 pb-16 pt-14 sm:pt-20"
    >
      {/* grade de pontos discreta */}
      <div aria-hidden="true" className="stage-dots absolute inset-0 -z-10 opacity-40" />

      <TrajectoryField className="absolute -right-36 -top-4 -z-10 h-[340px] w-[340px] opacity-40 sm:-right-10 sm:top-6 sm:opacity-60 sm:h-[520px] sm:w-[520px] lg:right-[4%] lg:top-10 lg:h-[600px] lg:w-[600px] lg:opacity-100" />

      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-3">
          <span className="stage-kicker opacity-60">/ Manifesto RoboStage</span>
          <span aria-hidden="true" className="h-px w-16 bg-current opacity-25" />
          <span className="stage-label opacity-45">00</span>
        </div>

        <h1 id="esm-title" className="stage-display mt-8 text-[clamp(3rem,11vw,8rem)] uppercase leading-[0.85]">
          <span className="block">Every</span>
          <span className="relative my-2 inline-block -rotate-1 bg-primary px-4 pb-2 pt-1 italic text-primary-content shadow-[8px_8px_0_0_var(--color-secondary)] sm:px-6">
            Stage
          </span>
          <span className="block">
            Matters<span className="text-accent">.</span>
          </span>
        </h1>

        <p className="mt-10 max-w-xl text-lg leading-8 opacity-80 sm:text-xl sm:leading-9">{HERO_TEXT}</p>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <ButtonLink href="#metodologia" tone="primary" size="lg" iconRight={<ArrowDown size={18} aria-hidden />}>
            Conheça nossa metodologia
          </ButtonLink>
          <span className="stage-label opacity-50">Discover → … → Share → Discover</span>
        </div>

        <nav aria-label="Seções do manifesto" className="mt-16 border-t border-current/15 pt-5">
          <ol className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            {ESM_ANCHORS.map((a, i) => (
              <li key={a.id}>
                <a
                  href={`#${a.id}`}
                  className="group inline-flex items-baseline gap-2 opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100"
                >
                  <span className="font-mono text-[11px] text-accent">{String(i + 2).padStart(2, "0")}</span>
                  <span className="font-semibold underline-offset-4 group-hover:underline">{a.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </PauseOffscreen>
  );
}
