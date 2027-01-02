"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { ButtonLink } from "@robostage/stageui";
import { HERO_CONFIG } from "@/features/leagues/shared/lib/hero";
import { TextLink } from "@/components/kit/TextLink";

type Competicao = keyof typeof HERO_CONFIG;

/**
 * Topo das páginas de competição: a chamada, a foto com crédito e as duas
 * ferramentas mais usadas logo abaixo dela. A cor da competição aparece uma vez,
 * na palavra em destaque.
 */
export default function Hero() {
  const param = useParams()?.competicao as string | undefined;
  const hero = HERO_CONFIG[param && param in HERO_CONFIG ? (param as Competicao) : "fll"];
  const vars = { "--hero-accent": hero.accent, "--hero-accent-content": hero.accentContent } as CSSProperties;

  return (
    <section style={vars} className="border-b border-base-content/20 px-6 pb-12 pt-8 sm:pb-20 sm:pt-14">
      <div className="mx-auto grid max-w-7xl items-center gap-x-16 gap-y-9 lg:grid-cols-2 [&>*]:min-w-0">
        <div>
          <p className="text-lg font-bold">{hero.titulo}</p>
          <h1 className="stage-display mt-3 text-balance text-[2.5rem] leading-[1.02] sm:text-6xl">
            {hero.chamada.antes}{" "}
            <span className="inline-block px-[0.14em] pb-[0.05em]" style={{ backgroundColor: "var(--hero-accent)", color: "var(--hero-accent-content)" }}>
              {hero.chamada.destaque}
            </span>{" "}
            {hero.chamada.depois}
          </h1>
          <p className="mt-5 max-w-lg text-pretty text-lg leading-8 text-base-content/85">{hero.descricao}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
            <ButtonLink href={hero.ctaPrimario.href} size="lg">
              {hero.ctaPrimario.label}
            </ButtonLink>
            <TextLink href={hero.ctaSecundario.href} variant="action" className="min-h-11">
              {hero.ctaSecundario.label}
            </TextLink>
          </div>
        </div>

        <div>
          <figure className="m-0">
            <div className="relative aspect-[3/2] overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-300 sm:rounded-tl-[3.5rem] sm:rounded-br-[3.5rem]">
              <Image src={hero.foto.src} alt={hero.foto.alt} fill priority sizes="(min-width: 1024px) 38rem, 100vw" className="object-cover" />
            </div>
            <figcaption className="mt-2 text-sm text-base-content/80">
              <a href={hero.foto.href} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                Foto: {hero.foto.credit}
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </figcaption>
          </figure>
          <ul className="mt-4 grid border-b border-base-content/25 sm:grid-cols-2 sm:gap-x-8">
            {hero.callouts.map((c) => (
              <li key={c.href} className="border-t border-base-content/25">
                <Link href={c.href} className="group flex min-h-16 items-center gap-3.5 py-3 focus-visible:outline-3 focus-visible:outline-primary">
                  <c.icon size={22} aria-hidden className="shrink-0" />
                  <span className="flex-1">
                    <span className="block font-black underline-offset-4 group-hover:underline">{c.titulo}</span>
                    <span className="block text-[0.95rem] leading-6 text-base-content/80">{c.texto}</span>
                  </span>
                  <ArrowRight size={18} aria-hidden className="shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
