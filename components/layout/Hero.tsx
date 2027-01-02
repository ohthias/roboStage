"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "@robostage/stageui/core/StageLink";
import { useParams } from "next/navigation";
import { ArrowRight, CircleHelp } from "lucide-react";
import { ButtonLink, Squiggle, StickerTag, cn } from "@robostage/stageui";
import { HERO_CONFIG, type HeroCallout } from "@/features/leagues/shared/lib/hero";
import { textLink } from "@/components/kit/TextLink";

type Competicao = keyof typeof HERO_CONFIG;

/** Cartão que flutua sobre a foto: borda forte, sombra dura e leve inclinação. */
function Callout({ item, className, rotate }: { item: HeroCallout; className?: string; rotate: number }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      style={{ rotate: `${rotate}deg` }}
      className={cn(
        "group/callout absolute z-20 w-52 rounded-2xl border-2 border-base-content bg-base-100 p-3.5 shadow-[5px_5px_0_0_var(--stage-shadow)] transition-[transform,box-shadow] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_0_var(--stage-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hero-accent)] sm:w-56",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className="grid size-7 shrink-0 place-items-center rounded-lg text-[var(--hero-accent-content)]"
          style={{ backgroundColor: "var(--hero-accent)" }}
        >
          <Icon size={15} strokeWidth={2.2} />
        </span>
        <span className="text-sm font-black tracking-tight">{item.titulo}</span>
        <ArrowRight size={14} className="ml-auto text-base-content/40 transition-transform group-hover/callout:translate-x-0.5" />
      </span>
      <span className="mt-1.5 block text-xs leading-5 text-base-content/65">{item.texto}</span>
    </Link>
  );
}

/**
 * Hero das páginas de competição.
 *
 * Chamada grande com a palavra de destaque na cor da competição, foto real da
 * competição numa moldura de borda forte com sombra dura e dois cartões que
 * flutuam sobre ela levando às ferramentas mais usadas. Mesma linguagem das
 * seções da página (canto recortado, sombra dura, kicker mono).
 */
export default function Hero() {
  const params = useParams();
  const paramCompeticao = params?.competicao as string | undefined;

  const competicao: Competicao =
    paramCompeticao && paramCompeticao in HERO_CONFIG ? (paramCompeticao as Competicao) : "fll";

  const hero = HERO_CONFIG[competicao];
  const vars = { "--hero-accent": hero.accent, "--hero-accent-content": hero.accentContent } as CSSProperties;
  const [c1, c2] = hero.callouts;

  return (
    <section style={vars} className="stage-noise relative isolate overflow-hidden border-b border-base-300 px-6 pb-20 pt-10 md:pt-16">
      {/* Fundo: linhas diagonais finas e um brilho da cor da competição atrás da foto. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(45% 60% at 80% 40%, color-mix(in oklab, var(--hero-accent) 12%, transparent), transparent 70%), repeating-linear-gradient(115deg, transparent 0 46px, color-mix(in oklab, var(--color-base-content) 5%, transparent) 46px 47px), var(--color-base-100)",
        }}
      />

      <div className="mx-auto grid max-w-6xl items-center gap-14 md:grid-cols-[1fr_1fr] lg:gap-20 [&>*]:min-w-0">
        {/* ------------------------------------------------------------ TEXTO */}
        <div className="flex flex-col items-start">
          <p className="stage-kicker inline-flex items-center gap-2 text-base-content/55">
            <span aria-hidden="true" className="size-2 rounded-full bg-[var(--hero-accent)]" />
            {hero.badge.toUpperCase()}
          </p>
          <p className="mt-5 text-base font-black tracking-tight text-base-content/70 sm:text-lg">{hero.titulo}</p>

          <h1 className="stage-display mt-2 text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
            {hero.chamada.antes}{" "}
            <span
              className="inline-block -rotate-1 px-3 italic"
              style={{ backgroundColor: "var(--hero-accent)", color: "var(--hero-accent-content)" }}
            >
              {hero.chamada.destaque}
            </span>{" "}
            {hero.chamada.depois}
          </h1>

          <p className="mt-6 max-w-md text-base leading-relaxed text-base-content/65">{hero.descricao}</p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href={hero.ctaPrimario.href} size="lg" iconRight={<ArrowRight size={20} />}>
              {hero.ctaPrimario.label}
            </ButtonLink>
            <ButtonLink
              href={hero.ctaSecundario.href}
              size="lg"
              tone="outline"
              className="border-2 border-base-content shadow-[4px_4px_0_0_var(--stage-shadow)] hover:border-base-content"
            >
              {hero.ctaSecundario.label}
            </ButtonLink>
          </div>

          <Link
            href="/help"
            className={textLink("inline", "mt-5 inline-flex items-center gap-1.5 text-sm text-base-content/55 hover:text-[var(--hero-accent)]")}
          >
            <CircleHelp size={14} />
            Tem alguma dúvida?
          </Link>
        </div>

        {/* ----------------------------------------------------------- FOTO */}
        <div className="relative mx-auto w-full max-w-md pb-6 sm:pl-6 md:max-w-none md:pl-10">
          <figure className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border-2 border-base-content bg-base-200 shadow-[10px_10px_0_0_var(--stage-shadow)] md:aspect-[4/4.4]">
            <Image
              src={hero.foto.src}
              alt={hero.foto.alt}
              fill
              priority
              sizes="(min-width: 1152px) 520px, (min-width: 768px) 45vw, 90vw"
              className="object-cover"
              style={{ objectPosition: hero.foto.posicao ?? "50% 50%" }}
            />
            {hero.foto.credito && (
              <figcaption className="absolute bottom-3 left-3 rounded-md bg-black/55 px-2 py-0.5 text-[10px] text-white/85">
                {hero.foto.credito}
              </figcaption>
            )}
          </figure>

          <StickerTag tone="ink" rotate={-6} className="absolute -top-3 right-6 z-20">
            {hero.abr}
          </StickerTag>

          {/* cartões sobre a foto (no celular ficam embaixo, empilhados) */}
          <Callout item={c1} rotate={-4} className="left-0 top-[34%] hidden sm:block md:-left-6" />
          <Callout item={c2} rotate={3} className="bottom-0 left-[18%] hidden sm:block md:left-[6%]" />

          {/* seta tracejada ligando o texto à foto */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 60"
            className="absolute -left-20 top-[62%] hidden w-24 text-base-content/35 lg:block"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="5 5"
            strokeLinecap="round"
          >
            <path d="M4 8 C 40 4, 70 20, 104 44" />
            <path d="M92 44 L106 46 L102 32" strokeDasharray="none" />
          </svg>
          <Squiggle size={64} color={hero.accent} className="absolute -right-4 bottom-10 z-20 hidden md:inline-block" />

          <div className="mt-5 grid gap-3 sm:hidden">
            {[c1, c2].map((c) => (
              <Callout key={c.href} item={c} rotate={0} className="!static w-full" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
