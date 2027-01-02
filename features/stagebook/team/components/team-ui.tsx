import { NavLink } from "./nav-link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

/**
 * Peças visuais do workspace da equipe, no idioma do robostage.com.br:
 * rótulos em mono com "/" ("/ AGORA"), cantos assimétricos (superior
 * esquerdo + inferior direito) e as três cores da marca.
 */

/** Cantos assimétricos da marca, em três tamanhos. */
export const CORNER = {
  sm: "rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm",
  md: "rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md",
  lg: "rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg",
} as const;

export type Tone = "primary" | "secondary" | "accent" | "success";

/** Fundo cheio + texto, para os cards coloridos em destaque. */
export const TONE_FILL: Record<Tone, string> = {
  primary: "bg-primary text-primary-content",
  secondary: "bg-secondary text-secondary-content",
  accent: "bg-accent text-accent-content",
  success: "bg-success text-success-content",
};

/** Versão suave (cards pequenos, ícones). */
export const TONE_SOFT: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary",
  secondary: "bg-secondary/10 text-secondary",
  accent: "bg-accent/25 text-[color-mix(in_oklab,var(--color-accent)_55%,var(--color-base-content))]",
  success: "bg-success/12 text-success",
};

/** Cabeçalho de seção: "/ RÓTULO" em mono + título + link opcional à direita. */
export function SectionHead({
  kicker,
  title,
  href,
  linkLabel = "ver tudo",
  action,
}: {
  kicker: string;
  title: ReactNode;
  href?: string;
  linkLabel?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-[10px] tracking-[0.2em] text-base-content/40">/ {kicker}</p>
        <h3 className="mt-0.5 truncate text-base font-bold tracking-tight">{title}</h3>
      </div>
      {action}
      {href && (
        <NavLink
          href={href}
          className="group inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-base-content/45 hover:text-primary"
        >
          {linkLabel}
          <ArrowUpRight size={12} className="transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
        </NavLink>
      )}
    </div>
  );
}

/**
 * Arte decorativa dos cards em destaque (no lugar das ilustrações da
 * referência): pista de robô vista de cima, com grade de pontos, círculos e
 * o "robô" — tudo em `currentColor`, então segue a cor do card.
 */
export function TrackArt({ variant = 0, className = "" }: { variant?: 0 | 1 | 2; className?: string }) {
  const rot = [0, 18, -14][variant];
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={`pointer-events-none ${className}`}>
      <defs>
        <pattern id={`dots-${variant}`} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.2" fill="currentColor" opacity="0.35" />
        </pattern>
      </defs>
      <rect width="200" height="200" fill={`url(#dots-${variant})`} />
      <g transform={`rotate(${rot} 100 100)`}>
        <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="54" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="10" strokeDasharray="2 10" />
        <path
          d="M30 150 C 60 60, 140 160, 172 54"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="1 14"
        />
        {/* robô */}
        <g transform="translate(118 62) rotate(-25)">
          <rect x="-16" y="-13" width="32" height="26" rx="6" fill="currentColor" opacity="0.9" />
          <rect x="-20" y="-16" width="8" height="10" rx="2" fill="currentColor" opacity="0.6" />
          <rect x="12" y="-16" width="8" height="10" rx="2" fill="currentColor" opacity="0.6" />
          <rect x="-20" y="6" width="8" height="10" rx="2" fill="currentColor" opacity="0.6" />
          <rect x="12" y="6" width="8" height="10" rx="2" fill="currentColor" opacity="0.6" />
          <circle cx="0" cy="-4" r="4" fill="var(--color-base-100)" opacity="0.85" />
        </g>
        <rect x="36" y="128" width="26" height="26" rx="5" fill="none" stroke="currentColor" strokeOpacity="0.6" strokeWidth="2" />
      </g>
    </svg>
  );
}

/** Número grande em mono (contagens e placares). */
export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div>
      <p className="font-mono text-xl font-bold leading-none tracking-tight">{value}</p>
      <p className="mt-1 text-[11px] text-base-content/50">{label}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Peças neutras do dia a dia (aba Hoje, hub de equipes)              */
/*  Cartão simples com borda, título curto e, se houver, "ver tudo".  */
/* ------------------------------------------------------------------ */

/** Cartão com título; o conteúdo costuma ser uma lista de `PanelRow`. */
export function Panel({
  title,
  href,
  linkLabel = "Ver tudo",
  action,
  children,
  className = "",
}: {
  title: ReactNode;
  href?: string;
  linkLabel?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-xl border border-base-300/80 bg-base-100 ${className}`}>
      <div className="flex min-h-11 items-center justify-between gap-3 px-4 pt-2">
        <h3 className="min-w-0 truncate text-sm font-semibold">{title}</h3>
        {action}
        {href && (
          <NavLink
            href={href}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs text-base-content/50 hover:text-primary"
          >
            {linkLabel}
            <ArrowUpRight size={12} />
          </NavLink>
        )}
      </div>
      {children}
    </section>
  );
}

/** Linha clicável de um `Panel`: ícone (ou data), título, detalhe e seta. */
export function PanelRow({
  href,
  lead,
  title,
  meta,
  trailing,
}: {
  href: string;
  lead: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li>
      <NavLink
        href={href}
        className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-base-200/60 focus-visible:bg-base-200/60 focus-visible:outline-none"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-base-200 text-base-content/60">
          {lead}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title}</span>
          {meta && (
            <span className="block truncate text-xs text-base-content/50" suppressHydrationWarning>
              {meta}
            </span>
          )}
        </span>
        {trailing}
      </NavLink>
    </li>
  );
}

/** Texto curto para quando um `Panel` está vazio. */
export function PanelEmpty({ children }: { children: ReactNode }) {
  return <p className="px-4 pb-4 pt-1 text-sm text-base-content/50">{children}</p>;
}
