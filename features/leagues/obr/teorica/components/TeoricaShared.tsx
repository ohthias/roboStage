import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@robostage/stageui";
import { Section } from "@/components/kit/Section";

/** Trilha `/OBR / TEÓRICA / …` no topo das páginas da seção. */
export function TeoricaCrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Trilha" className="stage-kicker flex flex-wrap gap-x-1 text-base-content/45">
      <Link href="/obr" className="hover:text-primary">
        /OBR
      </Link>
      {items.map(({ label, href }) => (
        <span key={label}>
          {" / "}
          {href ? (
            <Link href={href} className="hover:text-primary">
              {label.toUpperCase()}
            </Link>
          ) : (
            <span aria-current="page">{label.toUpperCase()}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

/**
 * Hero das páginas da Teórica: trilha, título black com ponto vermelho,
 * frase com destaque inclinado, texto e ações. `aside` vai à direita no desktop.
 */
export function TeoricaHero({
  crumb,
  title,
  lead,
  highlight,
  highlightClass = "bg-secondary text-secondary-content",
  description,
  actions,
  aside,
}: {
  crumb: { label: string; href?: string }[];
  title: string;
  lead: string;
  highlight: string;
  highlightClass?: string;
  description: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <Section tone="glow" innerClassName="pb-20 pt-14 sm:pt-20">
      <div className={cn("mx-auto grid max-w-6xl items-center gap-14 [&>*]:min-w-0", !!aside && "lg:grid-cols-[1.05fr_1fr]")}>
        <div>
          <TeoricaCrumb items={crumb} />
          <h1 className="stage-display mt-5 text-5xl sm:text-7xl">
            {title}
            <span className="text-primary">.</span>
          </h1>
          <p className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
            {lead}{" "}
            <span className={cn("inline-block -rotate-1 px-2 italic", highlightClass)}>{highlight}</span>
          </p>
          <div className="mt-6 max-w-xl text-base leading-relaxed text-base-content/65 sm:text-lg">{description}</div>
          {actions && <div className="mt-9 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
        {aside}
      </div>
    </Section>
  );
}
