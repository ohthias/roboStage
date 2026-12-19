import Link from "@/components/stage/core/StageLink";
import { ArrowRight } from "lucide-react";
import { ButtonLink, Reveal, Section } from "@/components/stage";
import { CLOSING_TEXT } from "@/features/institutional/lib/every-stage-matters";
import { EmotionsMark } from "@/features/emotions/components/Glyphs";
import { RoboticarMark } from "@/features/institutional/components/roboticar/RoboticarMark";
import { EsmMark } from "./EsmMark";

/** O fim da história: o próximo palco é seu, e a família de movimentos. */
export function ManifestoClosing() {
  return (
    <Section
      id="proximo-palco"
      aria-labelledby="proximo-palco-title" edgeTop="gear" texture="paper" tone="night"
    >
      <div className="mx-auto max-w-6xl">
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

        {/* A família de movimentos do RoboStage */}
        <div className="mt-16 border-t border-primary-content/25 pt-8">
          <p className="font-mono text-xs tracking-[0.2em] opacity-75">/ A FAMÍLIA</p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-3">
            {[
              { href: "/every-stage-matters", name: "Every Stage Matters", text: "Cada etapa importa.", mark: <EsmMark size={56} surface="var(--color-primary)" className="text-primary-content" />, current: true },
              { href: "/faz-parte", name: "Faz Parte", text: "Sentir também faz parte da jornada.", mark: <EmotionsMark size={56} className="text-primary-content" /> },
              { href: "/roboticar", name: "Roboticar", text: "Robótica se faz em rede.", mark: <RoboticarMark size={56} surface="var(--color-primary)" className="text-primary-content" /> },
            ].map((f) => (
              <li key={f.href}>
                <Link
                  href={f.href}
                  aria-current={f.current ? "page" : undefined}
                  className="group flex items-center gap-4 rounded-tl-2xl rounded-br-2xl border border-primary-content/25 p-4 transition-colors hover:bg-primary-content/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content aria-[current=page]:bg-primary-content/10"
                >
                  {f.mark}
                  <span className="min-w-0">
                    <span className="block font-black">{f.name}</span>
                    <span className="block text-sm opacity-80">{f.text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
