"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Circle, Sigma, Square } from "lucide-react";

import { StatusBadge, cn } from "@/components/stage";
import { CALENDAR_LABEL, DATA_LABEL } from "@/features/quickscout/lib/event-status";
import { QUICKSCOUT } from "@/features/quickscout/lib/constants";
import type { CalendarStatus, DataStatus, Reliability } from "@/features/quickscout/lib/types";
import { RELIABILITY_LABEL } from "@/features/quickscout/lib/calculations/analytics";
import { useDemoHref } from "@/features/quickscout/lib/client/demo";
import { isPlainClick, startNavigation } from "./NavigationLoader";

/** Situação do calendário: texto + ponto (não depende só da cor). */
export function CalendarPill({ status, className }: { status: CalendarStatus; className?: string }) {
  const map = {
    em_andamento: "live",
    hoje: "live",
    em_breve: "soon",
    programado: "draft",
    encerrado: "done",
    cancelado: "closed",
  } as const;
  return (
    <StatusBadge status={map[status]} className={className}>
      {CALENDAR_LABEL[status]}
    </StatusBadge>
  );
}

export function DataPill({ status, className }: { status: DataStatus; className?: string }) {
  const tone: Record<DataStatus, string> = {
    sincronizado: "border-success/40 text-success",
    parcial: "border-warning/50 text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]",
    desatualizado: "border-warning/50 text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]",
    aguardando_resultados: "border-base-content/25 text-base-content/70",
    agenda_nao_publicada: "border-base-content/25 text-base-content/70",
    sem_dados: "border-base-content/25 text-base-content/60",
  };
  return (
    <span className={cn("stage-corner-sm inline-flex items-center border border-dashed px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em]", tone[status], className)}>
      {DATA_LABEL[status]}
    </span>
  );
}

/** Marca de aliança: cor + forma + texto (acessível sem distinguir cores). */
export function AllianceMark({ side, label = true, className }: { side: "red" | "blue"; label?: boolean; className?: string }) {
  const Icon = side === "red" ? Circle : Square;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide", side === "red" ? "text-error" : "text-info", className)}>
      <Icon aria-hidden className="size-3 fill-current" />
      {label ? (side === "red" ? "Vermelha" : "Azul") : <span className="sr-only">{side === "red" ? "Aliança vermelha" : "Aliança azul"}</span>}
    </span>
  );
}

/** Selo dos dados derivados. */
export function DerivedBadge({ className, short }: { className?: string; short?: boolean }) {
  return (
    <span
      title="Indicador estatístico calculado pelo QuickScout a partir dos resultados oficiais. Não é um dado oficial da FIRST."
      className={cn("inline-flex items-center gap-1 rounded-sm border border-secondary/30 bg-secondary/5 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-secondary", className)}
    >
      <Sigma aria-hidden className="size-3" />
      {short ? "QuickScout" : QUICKSCOUT.derivedLabel}
    </span>
  );
}

export function OfficialBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-sm border border-base-content/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-base-content/70", className)}>
      Oficial · FIRST
    </span>
  );
}

export function ReliabilityTag({ value, matches }: { value: Reliability; matches: number }) {
  const cls: Record<Reliability, string> = {
    insuficiente: "text-base-content/50",
    baixa: "text-[color-mix(in_oklab,var(--color-warning)_65%,var(--color-base-content))]",
    media: "text-base-content/70",
    alta: "text-success",
  };
  return (
    <span className={cn("text-[11px]", cls[value])} title={`${RELIABILITY_LABEL[value]} · ${matches} partida(s)`}>
      {RELIABILITY_LABEL[value]} · n={matches}
    </span>
  );
}

/** Rótulo mono pequeno ("/ SEÇÃO") no padrão da Stage UI. */
export function SectionLabel({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-3", className)}>
      <h2 className="stage-kicker font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-base-content/60">/ {children}</h2>
      {action}
    </div>
  );
}

export function TeamLink({ number, name, onOpen, className }: { number: number; name?: string; onOpen?: (n: number) => void; className?: string }) {
  const body = (
    <>
      <span className="font-mono font-bold tabular-nums">{number}</span>
      {name && <span className="truncate text-base-content/70">{name}</span>}
    </>
  );
  if (onOpen)
    return (
      <button type="button" onClick={() => onOpen(number)} className={cn("inline-flex min-w-0 items-baseline gap-1.5 rounded-sm text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-primary", className)}>
        {body}
      </button>
    );
  return <span className={cn("inline-flex min-w-0 items-baseline gap-1.5", className)}>{body}</span>;
}

/** Link externo seguro. */
export function External({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("underline decoration-base-content/30 underline-offset-2 hover:text-primary", className)}>
      {children}
    </a>
  );
}

/** Link interno do QuickScout (mantém ?demo=1 quando a página está em demonstração). */
export function QsLink({ href, children, className, onClick, ...rest }: { href: string; children: ReactNode; className?: string } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const target = useDemoHref(href);
  return (
    <Link
      {...rest}
      href={target}
      prefetch={false}
      className={className}
      onClick={(e) => {
        onClick?.(e);
        // Retorno imediato: as páginas do QuickScout não são pré-carregadas.
        if (isPlainClick(e) && !rest.target) startNavigation(target);
      }}
    >
      {children}
    </Link>
  );
}
