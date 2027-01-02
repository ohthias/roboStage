import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@robostage/stageui/lib";

/* ------------------------------------------------------------------ */
/*  Cabeçalho das páginas do painel: Bancada, LabTest, Engrena,         */
/*  QuickBrick e as demais. Título, uma frase, ações e as seções da     */
/*  ferramenta, sempre no mesmo lugar. O `PageHeader` da Stage UI, com  */
/*  adesivo e destaque, é a camada vitrine: fica nas páginas públicas.  */
/* ------------------------------------------------------------------ */

export function ToolHeader({
  title,
  description,
  actions,
  nav,
  icon,
  children,
  className,
  tour,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Seções da ferramenta (`ToolNav`). */
  nav?: ReactNode;
  icon?: ReactNode;
  /** Resumo (`ToolFact`) ou outra linha abaixo do texto. */
  children?: ReactNode;
  className?: string;
  tour?: string;
}) {
  return (
    <header className={className} data-tour={tour}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="flex items-center gap-2.5 text-3xl font-black leading-tight tracking-tight [overflow-wrap:anywhere]">
            {icon && <span className="shrink-0">{icon}</span>}
            <span className="min-w-0">{title}</span>
          </h1>
          {description && <div className="mt-1.5 text-base leading-relaxed text-base-content/80">{description}</div>}
          {children && <div className="mt-2">{children}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {nav && <div className="mt-5">{nav}</div>}
    </header>
  );
}

/** Um número do resumo, em linha: "24 execuções". Zero também informa, então aparece. */
export function ToolFact({ value, label, tone }: { value: ReactNode; label: ReactNode; tone?: "error" }) {
  return (
    <span className={cn("mr-5 inline-block text-sm text-base-content/80 last:mr-0", tone === "error" && "text-error")}>
      <strong className={cn("font-bold tabular-nums", tone !== "error" && "text-base-content")}>{value}</strong> {label}
    </span>
  );
}

export type ToolNavItem = { href: string; label: string; count?: number; active?: boolean };

/** Seções de uma ferramenta. São links: abrem em nova aba e o leitor de tela diz qual é a atual. */
export function ToolNav({ label, items }: { label: string; items: ToolNavItem[] }) {
  return (
    <nav aria-label={label} className="relative -mx-4 overflow-x-auto border-b border-base-300 px-4 no-scrollbar sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-6">
        {items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={i.active ? "page" : undefined}
              className={cn(
                "-mb-px flex h-10 items-center gap-1.5 border-b-2 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                i.active ? "border-primary font-bold text-base-content" : "border-transparent font-medium text-base-content/75 hover:text-base-content",
              )}
            >
              {i.label}
              {i.count != null && <span className="text-[13px] font-normal tabular-nums text-base-content/70">{i.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
