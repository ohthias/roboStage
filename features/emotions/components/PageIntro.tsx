import type { ReactNode } from "react";
import { cn } from "@robostage/stageui";
import { Movimento } from "@/features/institutional/components/site/Movimento";
import { SUPPORT_NOTE } from "../lib/content";

/** Abertura das páginas internas: o título, uma frase e, se houver, a ação ou o desenho ao lado. */
export function PageIntro({
  title,
  lead,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  lead?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <>
      <Movimento />
      <header className={cn("px-6 pb-14 pt-14 sm:pb-20 sm:pt-20", className)}>
        <div className={cn("mx-auto max-w-7xl [&>*]:min-w-0", Boolean(aside) && "grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-end")}>
          <div>
            <h1 className="stage-display max-w-4xl text-balance text-5xl leading-[0.95] sm:text-6xl xl:text-7xl">{title}</h1>
            {lead && <div className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-base-content/85 sm:text-xl">{lead}</div>}
            {children}
          </div>
          {aside && <div className="lg:justify-self-end">{aside}</div>}
        </div>
      </header>
    </>
  );
}

/** Onde buscar ajuda. Calmo, mas sempre visível onde a pessoa lê ou escreve sobre si. */
export function SupportNote({ className }: { className?: string }) {
  return (
    <aside aria-labelledby="eet-support-title" className={cn("grid gap-x-16 gap-y-6 border-t-4 border-secondary pt-7 md:grid-cols-[1.3fr_1fr]", className)}>
      <div>
        <h2 id="eet-support-title" className="text-2xl font-black tracking-tight">{SUPPORT_NOTE.title}</h2>
        <p className="mt-3 max-w-xl text-lg leading-8">{SUPPORT_NOTE.text}</p>
      </div>
      <ul className="self-start border-b border-base-content/25">
        {SUPPORT_NOTE.contacts.map((c) => (
          <li key={c.label} className="border-t border-base-content/25">
            <a
              href={c.href}
              className="flex min-h-14 flex-wrap items-baseline gap-x-3 py-3 underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-primary"
              {...(c.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <strong className="text-2xl font-black">{c.value}</strong>
              <span>{c.label}</span>
              {c.href.startsWith("http") && <span className="sr-only"> (abre em nova aba)</span>}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
