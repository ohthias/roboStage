"use client";

import { useMemo } from "react";
import { cn } from "@robostage/stageui/lib";
import type { LeagueKey } from "../types";
import { templatesFor } from "../lib/templates";
import { Mini } from "./bits";

/** Modelos com a cara que eles têm de verdade. Os da competição de quem abriu vêm primeiro. */
export function TemplateGrid({ onPick, className, leagues }: { onPick: (id: string) => void; className?: string; leagues: LeagueKey[] }) {
  const built = useMemo(() => templatesFor(leagues).map((t) => ({ ...t, items: t.build().items })), [leagues]);
  return (
    <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", className)}>
      {built.map((t) => (
        <button key={t.id} type="button" onClick={() => onPick(t.id)} className="group overflow-hidden rounded-lg border border-base-300 text-left hover:border-base-content/50 focus-visible:outline-2 focus-visible:outline-primary">
          <Mini crop items={t.items} padding={30} className="h-24 w-full border-b border-base-300 p-1" />
          <span className="block px-2.5 pt-1.5 text-[13px] font-bold">{t.name}</span>
          <span className="block px-2.5 pb-2 text-xs text-base-content/70">{t.hint}</span>
        </button>
      ))}
    </div>
  );
}
