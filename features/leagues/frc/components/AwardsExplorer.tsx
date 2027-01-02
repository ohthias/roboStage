"use client";

import { Mais } from "@/components/kit/Mais";
import { useState } from "react";
import { Chip, StickerTag, cn } from "@robostage/stageui";
import { AWARDS, AWARD_GROUPS, type AwardGroup } from "@/features/leagues/frc/lib/content";

/** Os demais prêmios, com filtro pelo que cada um reconhece. */
export function AwardsExplorer() {
  const [group, setGroup] = useState<AwardGroup | "todos">("todos");
  const shown = AWARDS.filter((a) => group === "todos" || a.group === group);

  return (
    <div className="mt-14">
      <div role="group" aria-label="Filtrar prêmios" className="flex flex-wrap gap-2">
        {[{ id: "todos" as const, label: "Todos" }, ...AWARD_GROUPS].map((g) => (
          <Chip key={g.id} active={group === g.id} onClick={() => setGroup(g.id)} className="min-h-10 px-4">
            {g.label}
          </Chip>
        ))}
        <span aria-live="polite" className="sr-only">
          {shown.length} prêmios
        </span>
      </div>
      <Mais n={6} total={shown.length} nome="prêmios" key={group}>
<ul className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((a) => (
          <li key={a.name} className={cn("border-t border-base-content/20 py-5")}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-black leading-tight tracking-tight">{a.name}</h3>
              {a.deadline && (
                <StickerTag tone="accent" size="sm" shadow={false} className="shrink-0 whitespace-nowrap">
                  {a.deadline}
                </StickerTag>
              )}
            </div>
            <p className="mt-1.5 text-sm leading-6 text-base-content/80">{a.text}</p>
          </li>
        ))}
      </ul>
</Mais>
      <p className="mt-6 text-sm text-base-content/80">
        A etiqueta com data marca os prêmios que pedem inscrição e o prazo da temporada 2027. Os outros são decididos pelos
        juízes, ou pelo placar, durante o evento.
      </p>
    </div>
  );
}
