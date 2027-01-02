import type { ReactNode } from "react";
import { cn } from "@robostage/stageui/lib";

/**
 * Título de seção das páginas públicas. Mesmas props do `SectionTitle` da Stage
 * UI, na versão calma: uma frase só, sem rótulo em cima nem faixa colorida
 * inclinada. O destaque de cor fica para o H1, um por página.
 */
export function SectionTitle({
  title,
  highlight,
  description,
  align = "left",
  children,
}: {
  title: string;
  highlight?: string;
  description?: string;
  align?: "left" | "center";
  children?: ReactNode;
  /** Aceitos e ignorados, para trocar o import sem mexer em quem usa. */
  kicker?: string;
  highlightTone?: string;
  highlightClass?: string;
}) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center")}>
      <h2 className="stage-display text-balance text-3xl leading-[1.02] sm:text-5xl">{[title, highlight].filter(Boolean).join(" ")}</h2>
      {description && <p className={cn("mt-4 max-w-2xl text-pretty text-lg leading-8 opacity-85", align === "center" && "mx-auto")}>{description}</p>}
      {children}
    </div>
  );
}
