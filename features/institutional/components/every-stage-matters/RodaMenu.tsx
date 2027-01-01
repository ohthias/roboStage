"use client";

import { useEffect, useState } from "react";
import { cn } from "@robostage/stageui";
import { STAGES } from "@/features/institutional/lib/every-stage-matters";
import { Roda, paradaEm } from "./Roda";
import { useCalmMotion } from "./use-calm-motion";

/**
 * O circuito do topo. Dá uma volta quando a página abre (menos de 5 s, uma vez)
 * e depois serve de menu: cada parada leva à etapa. Passar o mouse ou focar
 * mostra a pergunta dela no centro.
 */
export function RodaMenu() {
  const calm = useCalmMotion();
  const [lap, setLap] = useState(-1);
  const [pick, setPick] = useState<number | null>(null);

  useEffect(() => {
    if (calm || lap >= 8) return;
    const t = window.setTimeout(() => setLap((n) => n + 1), lap < 0 ? 500 : 420);
    return () => window.clearTimeout(t);
  }, [calm, lap]);

  const on = pick ?? (calm ? 8 : lap);
  const shown = STAGES[pick ?? (on >= 0 && on < 8 ? on : 8)];

  return (
    <nav aria-label="As oito etapas" className="mx-auto w-full max-w-[36rem]" onPointerLeave={() => setPick(null)} onBlur={() => setPick(null)}>
      <Roda on={on} className="mx-auto w-[82%] sm:w-[68%] lg:my-10 lg:w-[70%]">
        <div aria-hidden className="pointer-events-none absolute inset-[24%] grid place-content-center text-center">
          {shown ? (
            <>
              <span className="stage-display text-2xl sm:text-3xl">{shown.translation}</span>
              <span className="mt-2 text-balance text-sm font-semibold leading-5 sm:text-base">{shown.guidingQuestion}</span>
            </>
          ) : (
            <span className="stage-display text-3xl leading-none sm:text-4xl">
              Evolve.
              <br />
              Repeat.
            </span>
          )}
        </div>
        {/* No desktop, o nome fica ao lado da parada. */}
        <ol className="hidden sm:block">
          {STAGES.map((s, i) => {
            const p = paradaEm(i);
            return (
              <li key={s.id} className="absolute" style={{ left: `${p.left}%`, top: `${p.top}%` }}>
                <a
                  href={`#${s.id}`}
                  onPointerEnter={() => setPick(i)}
                  onFocus={() => setPick(i)}
                  className={cn(
                    "absolute top-0 flex min-h-11 -translate-y-1/2 items-center whitespace-nowrap text-lg font-black underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    // As duas de baixo ficam quase lado a lado: o nome vai para baixo da parada.
                    i === 3 ? "-left-4 pt-22" : i === 4 ? "-right-4 pt-22" : p.lado === "direita" ? "-left-5 pl-13" : "-right-5 pr-13",
                  )}
                >
                  {s.name}
                </a>
              </li>
            );
          })}
        </ol>
      </Roda>
      <ol className="mt-8 grid grid-cols-2 gap-x-6 sm:hidden">
        {STAGES.map((s) => (
          <li key={s.id} className="border-t border-base-content/25">
            <a href={`#${s.id}`} className="flex min-h-12 flex-wrap items-baseline gap-x-2 py-2.5 font-black underline-offset-4 hover:underline">
              {s.name} <span className="text-sm font-normal">{s.translation}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
