"use client";

import { cn } from "@/components/stage";
import { robotStore, useRobotState, type Alliance } from "./robot-store";

const OPTIONS: { id: Alliance; label: string; on: string; dot: string }[] = [
  { id: "red", label: "Vermelha", on: "bg-primary text-primary-content", dot: "bg-primary" },
  { id: "blue", label: "Azul", on: "bg-secondary text-secondary-content", dot: "bg-secondary" },
];

/** Troca a cor dos bumpers, como as equipes fazem entre as partidas. */
export function AllianceToggle({ className }: { className?: string }) {
  const alliance = useRobotState((s) => s.alliance);
  return (
    <div role="group" aria-label="Cor da aliança" className={cn("flex flex-wrap items-center gap-3", className)}>
      <span className="text-sm font-semibold text-base-content/65">Sua aliança</span>
      <span className="stage-corner inline-flex gap-1 border border-base-300 bg-base-100 p-1">
        {OPTIONS.map((o) => {
          const active = alliance === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={active}
              onClick={() => robotStore.set({ alliance: o.id })}
              className={cn(
                "stage-corner-sm inline-flex min-h-10 items-center gap-2 px-3.5 text-sm font-bold transition-colors duration-200",
                active ? o.on : "text-base-content/70 hover:bg-base-200 hover:text-base-content",
              )}
            >
              <span aria-hidden className={cn("size-2.5 rounded-full", active ? "bg-current" : o.dot)} />
              {o.label}
            </button>
          );
        })}
      </span>
    </div>
  );
}
