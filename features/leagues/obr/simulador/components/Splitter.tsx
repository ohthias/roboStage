"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import { cn } from "@robostage/stageui/lib";

/** Divisória que se arrasta com mouse, dedo ou setas. Ocupa o vão entre dois painéis do mesmo pai. */
export default function Splitter({ axis, value, min, max, onChange, label }: { /** "x": painéis lado a lado */ axis: "x" | "y"; /** parte do painel que vem antes, % */ value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  const set = (v: number) => onChange(Math.round(Math.max(min, Math.min(max, v)) * 10) / 10);
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    set(axis === "x" ? ((e.clientX - box.left) / box.width) * 100 : ((e.clientY - box.top) / box.height) * 100);
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -2, ArrowUp: -2, ArrowRight: 2, ArrowDown: 2, Home: -100, End: 100 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    set(value + step);
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      title={label}
      className={cn("group grid shrink-0 touch-none place-items-center outline-none", axis === "x" ? "h-full w-2 cursor-col-resize" : "h-2 w-full cursor-row-resize")}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={drag}
      onDoubleClick={() => set((min + max) / 2)}
      onKeyDown={keys}
    >
      <span className={cn("rounded-full bg-base-content/20 transition-colors group-hover:bg-primary group-focus-visible:bg-primary group-active:bg-primary", axis === "x" ? "h-10 w-1" : "h-1 w-10")} />
    </div>
  );
}
