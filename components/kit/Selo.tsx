import type { ReactNode } from "react";
import { cn } from "@robostage/stageui";

/** Pontos de um cartão de pontuador: plaquinha reta no canto, amarela quando há pontos. */
export function Selo({ on, tone = "accent", unit, children }: { on: boolean; tone?: "accent" | "primary"; unit?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex min-h-10 min-w-12 items-baseline justify-center gap-1 rounded-tl-lg rounded-br-lg px-2.5 py-1.5 font-black leading-none tabular-nums transition-colors duration-200",
        on ? (tone === "accent" ? "bg-accent text-accent-content" : "bg-primary text-primary-content") : "bg-base-200 text-base-content/75",
      )}
    >
      <span className="self-center text-xl">{children}</span>
      {unit && <span className="self-center text-xs font-bold lowercase">{unit}</span>}
    </span>
  );
}
