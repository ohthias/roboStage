import type { ReactNode } from "react";
import { Phone } from "lucide-react";
import { cn } from "@/components/stage";
import { SUPPORT_NOTE } from "../lib/content";
import { Mark } from "./Glyphs";

/** Abertura das páginas internas: numeração editorial, título grande e texto de apoio. */
export function PageIntro({
  label,
  number,
  title,
  highlight,
  lead,
  aside,
  children,
  className,
}: {
  label: string;
  number?: string;
  title: ReactNode;
  highlight?: ReactNode;
  lead?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("stage-paper relative isolate overflow-hidden border-b border-base-300 px-6 pb-16 pt-12 sm:pb-20 sm:pt-16", className)}>
      <div className={cn("mx-auto max-w-7xl", Boolean(aside) && "grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end")}>
        <div>
          <Mark number={number} label={label} />
          <h1 className="stage-display mt-8 max-w-5xl text-[clamp(2.4rem,6.4vw,5.4rem)] leading-[0.9]">
            {title}
            {highlight && (
              <>
                {" "}
                <span className="inline-block -rotate-1 bg-base-content px-3 pb-1 italic text-base-100 shadow-[6px_6px_0_0_var(--color-primary)]">
                  {highlight}
                </span>
              </>
            )}
          </h1>
          {lead && <div className="mt-8 max-w-2xl text-lg leading-8 text-base-content/70 sm:text-xl sm:leading-9">{lead}</div>}
          {children}
        </div>
        {aside && <div className="lg:justify-self-end">{aside}</div>}
      </div>
    </header>
  );
}

/** Onde buscar ajuda. Discreto, mas sempre visível onde a pessoa escreve sobre si. */
export function SupportNote({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <aside
      aria-labelledby="eet-support-title"
      className={cn("rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200/60 p-6", compact && "p-5", className)}
    >
      <p id="eet-support-title" className="font-black tracking-tight">
        {SUPPORT_NOTE.title}
      </p>
      <p className="mt-2 text-sm leading-6 text-base-content/70">{SUPPORT_NOTE.text}</p>
      <ul className="mt-4 grid gap-2 text-sm">
        {SUPPORT_NOTE.contacts.map((c) => (
          <li key={c.label} className="flex flex-wrap items-baseline gap-x-2">
            <Phone size={13} aria-hidden className="translate-y-0.5 text-primary" />
            <a href={c.href} className="font-black underline-offset-4 hover:underline" {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {c.value}
            </a>
            <span className="text-base-content/60">{c.label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
