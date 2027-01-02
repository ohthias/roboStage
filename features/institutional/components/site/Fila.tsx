import type { ReactNode } from "react";
import { cn } from "@robostage/stageui";

/** Três colunas no desktop; no celular, uma fila que desliza, com a próxima aparecendo na borda. */
export function Fila({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      tabIndex={0}
      className={cn(
        "-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] focus-visible:outline-3 focus-visible:outline-current md:mx-0 md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:px-0 md:pb-0 [&>li]:w-[82%] [&>li]:shrink-0 [&>li]:snap-start md:[&>li]:w-auto",
        className,
      )}
    >
      {children}
    </ul>
  );
}
