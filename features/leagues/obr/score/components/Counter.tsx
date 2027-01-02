"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@robostage/stageui";

/**
 * Contador compacto (kit ferramenta) — usado nas telas de trabalho do LabTest.
 * No Pontuador público a vitrine usa o `Stepper` da Stage UI.
 */
export default function Counter({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
  className,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  /** Nome do valor, lido pelos leitores de tela. */
  label?: string;
  className?: string;
}) {
  const btn =
    "grid size-11 md:h-full md:w-8 place-items-center transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-30 [&_svg]:size-3.5";
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex h-11 items-stretch md:h-8 overflow-hidden rounded-md border border-base-300 bg-base-100", className)}
    >
      <button
        type="button"
        className={cn(btn, "hover:bg-base-content/[0.06]")}
        aria-label={label ? `Diminuir ${label}` : "Diminuir"}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus strokeWidth={2.5} />
      </button>
      <output
        aria-live="polite"
        className="grid min-w-10 place-items-center border-x border-base-300 bg-base-200/50 px-1.5 font-mono text-sm font-bold tabular-nums"
      >
        {value}
      </output>
      <button
        type="button"
        className={cn(btn, "bg-primary/10 text-primary hover:bg-primary hover:text-primary-content")}
        aria-label={label ? `Aumentar ${label}` : "Aumentar"}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus strokeWidth={2.5} />
      </button>
    </div>
  );
}
