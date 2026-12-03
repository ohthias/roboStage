import type { ReactNode } from "react";
import {
  AnimatedBackground,
  Card,
  Gear,
  Kicker,
  Reveal,
  Sparkle,
  Starburst,
  buttonClasses,
  cn,
  toneFill,
  type Tone,
} from "@/components/stage";

/** Tira a barra do começo: o `Kicker` da Stage UI já desenha "/ ". */
export const cleanKicker = (k: string) => k.replace(/^\s*\/\s*/, "");

/**
 * Topo das páginas institucionais na Stage UI: fundo animado, kicker mono,
 * título black com ponto vermelho, frase de destaque inclinada e uma prévia
 * em card de destaque (canto recortado + sombra dura) com stickers.
 */
export default function PageHero({
  kicker,
  title,
  highlight,
  highlightTone = "accent",
  lead,
  description,
  actions,
  footer,
  aside,
  asideFrame = true,
  burst,
}: {
  kicker: string;
  title: string;
  highlight: string;
  highlightTone?: Tone;
  /** Texto antes do destaque, na mesma linha ("Robótica se faz"). */
  lead?: string;
  description: string;
  actions?: ReactNode;
  /** Linha extra abaixo dos botões (chips, contagens). */
  footer?: ReactNode;
  aside?: ReactNode;
  /** `false` quando a prévia já tem moldura própria (ex.: monitor ao vivo). */
  asideFrame?: boolean;
  /** Selo em estrela no canto do título ("NOVO", "v2026"). */
  burst?: string;
}) {
  return (
    <section className="relative isolate overflow-hidden px-6 pb-20 pt-14 sm:pt-20">
      <AnimatedBackground />
      <div className={cn("mx-auto grid max-w-6xl items-center gap-14 [&>*]:min-w-0", !!aside && "lg:grid-cols-[1.05fr_1fr]")}>
        <div className="relative">
          {burst && (
            <Starburst
              size={78}
              tone="accent"
              rotate={12}
              motion="wiggle"
              className="absolute -top-8 right-0 hidden text-[11px] sm:inline-grid lg:right-6"
            >
              {burst}
            </Starburst>
          )}
          <Reveal effect="fade-up">
            <Kicker>{cleanKicker(kicker)}</Kicker>
            <h1 className="stage-display mt-5 text-5xl sm:text-7xl">
              {title}
              <span className="text-primary">.</span>
            </h1>
            <p className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">
              {lead && <>{lead} </>}
              <span className={cn("stage-noise inline-block -rotate-1 px-2", toneFill[highlightTone])}>{highlight}</span>
            </p>
          </Reveal>
          <Reveal effect="fade-up" delay={120}>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-base-content/65 sm:text-lg">{description}</p>
          </Reveal>
          {actions && (
            <Reveal effect="fade-up" delay={240}>
              <div className="mt-9 flex flex-wrap items-center gap-3">{actions}</div>
            </Reveal>
          )}
          {footer && (
            <Reveal effect="fade" delay={360}>
              <div className="mt-8 flex flex-wrap gap-2">{footer}</div>
            </Reveal>
          )}
        </div>

        {aside && !asideFrame && (
          <Reveal effect="pop" delay={200} className="relative">
            {aside}
          </Reveal>
        )}
        {aside && asideFrame && (
          <Reveal effect="pop" delay={200} className="relative">
            <Gear size={72} tone="accent" motion="spin" className="absolute -bottom-9 -right-8 z-10" />
            <Sparkle size={40} tone="secondary" motion="float" className="absolute -left-5 -top-6 z-10" />
            <Card featured padded={false} className="relative overflow-hidden">
              {aside}
            </Card>
          </Reveal>
        )}
      </div>
    </section>
  );
}

/** Classes do CTA principal (Button da Stage UI, tamanho lg) para `<a>` e botões de terceiros. */
export const heroBtn = buttonClasses({ size: "lg" });
