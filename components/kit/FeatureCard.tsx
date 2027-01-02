import type { ReactNode } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn, toneSoft } from "@robostage/stageui/lib";

/**
 * Cartão de ferramenta das páginas públicas. Mesmas props do `FeatureCard` da
 * Stage UI, sem capa pontilhada, número nem rótulo. No celular vira uma linha:
 * ícone, nome e uma frase, com a área toda clicável.
 */
export function FeatureCard({
  title,
  description,
  icon,
  href,
  image,
  badge,
  mobileSafe,
  credit,
  extra,
  extraLabel = "Escolha a temporada",
  tone = "primary",
  className,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  href?: string;
  image?: string;
  badge?: string;
  /** `false` avisa que a ferramenta rende mais em tela grande. */
  mobileSafe?: boolean;
  credit?: [string, string];
  extra?: ReactNode;
  extraLabel?: string;
  tone?: "primary" | "secondary" | "accent" | "success" | "info";
  className?: string;
  category?: string;
  index?: number;
  ctaLabel?: string;
}) {
  return (
    <article
      className={cn(
        "group relative flex h-full gap-4 rounded-tl-2xl rounded-br-2xl border border-base-content/20 bg-base-100 p-4 text-base-content transition-colors duration-150 sm:flex-col sm:gap-0 sm:p-6",
        href && "hover:border-base-content has-[.card-link:focus-visible]:outline-3 has-[.card-link:focus-visible]:outline-offset-2 has-[.card-link:focus-visible]:outline-primary",
        className,
      )}
    >
      {image && (
        <span className="relative -mx-6 -mt-6 mb-5 hidden aspect-video overflow-hidden rounded-tl-2xl border-b border-base-content/20 sm:block">
          <Image src={image} alt="" fill sizes="(min-width: 1024px) 24rem, 50vw" className="object-cover" />
        </span>
      )}
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-tl-xl rounded-br-xl [&_svg]:size-5", toneSoft[tone], image && "sm:hidden")}>
        {icon}
      </span>
      <div className={cn("flex min-w-0 flex-1 flex-col", !image && "sm:mt-5")}>
        <h3 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-lg font-black leading-tight tracking-tight sm:text-xl">
          {href ? (
            <Link href={href} className="card-link outline-none after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
              {title}
            </Link>
          ) : (
            title
          )}
          {badge && <span className="rounded-tl-md rounded-br-md bg-accent px-2 py-0.5 text-xs font-bold text-accent-content">{badge}</span>}
        </h3>
        <p className="mt-1.5 flex-1 text-[0.95rem] leading-6 text-base-content/80">{description}</p>
        {mobileSafe === false && <p className="mt-2 text-sm text-base-content/75 sm:hidden">Melhor em tela grande</p>}
        {extra && (
          <div className="relative z-10 mt-4">
            <p className="mb-2 text-sm font-bold">{extraLabel}</p>
            {extra}
          </div>
        )}
        {credit && (
          <p className="relative z-10 mt-3 text-sm">
            <a href={credit[1]} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center underline underline-offset-4">
              Feito por {credit[0]}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </p>
        )}
      </div>
      {href && <ArrowRight size={20} aria-hidden className="mt-3 shrink-0 transition-transform duration-150 group-hover:translate-x-1 sm:hidden" />}
    </article>
  );
}
