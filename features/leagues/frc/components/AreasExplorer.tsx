"use client";

import { cn } from "@robostage/stageui";
import { AREAS, type AreaId } from "@/features/leagues/frc/lib/content";
import { RobotSlot } from "./RobotCompanion";
import { robotStore, useRobotState } from "./robot-store";

/**
 * Lista das áreas + robô. Escolher uma área destaca, no robô, as peças que são
 * dela. O texto de todas fica no HTML: a escolhida abre, as outras encolhem.
 */
export function AreasExplorer() {
  const area = useRobotState((s) => s.area);

  /** Fechar a área de cima puxa a lista: garante que a escolhida continue à vista. */
  const choose = (id: AreaId, button: HTMLElement) => {
    robotStore.set({ area: id });
    window.setTimeout(() => button.scrollIntoView({ block: "nearest", behavior: "smooth" }), 320);
  };

  return (
    <div className="mt-10 grid gap-x-12 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* No celular o robô gruda no topo e a lista passa por baixo dele. */}
      <div className="sticky top-[var(--stage-nav-h)] z-20 -mx-6 border-b border-base-300 bg-base-200 lg:order-2 lg:mx-0 lg:border-0 lg:bg-transparent lg:top-[calc(var(--stage-nav-h)+1rem)] lg:self-start">
        <RobotSlot
          scene="areas"
          label={`Robô de FRC com as peças da área ${AREAS.find((a) => a.id === area)?.title} em destaque`}
          className="mx-4 h-[38svh] lg:mx-0 lg:h-[min(76svh,44rem)]"
        />
      </div>

      <ul className="border-t-2 border-base-content pt-0 lg:order-1">
        {AREAS.map((a) => {
          const active = a.id === area;
          return (
            <li key={a.id} className="border-b border-base-300">
              <h3>
                <button
                  type="button"
                  aria-expanded={active}
                  aria-controls={`area-${a.id}`}
                  onClick={(e) => choose(a.id, e.currentTarget)}
                  className={cn(
                    "stage-display flex min-h-14 scroll-mb-64 scroll-mt-[calc(38svh+5rem)] lg:scroll-mt-24 w-full items-center py-3 text-left text-2xl transition-[color,padding] duration-200 focus-visible:outline-2 focus-visible:outline-primary sm:text-3xl",
                    active ? "text-primary" : "text-base-content/80 hover:pl-2 hover:text-base-content",
                  )}
                >
                  {a.title}
                </button>
              </h3>
              <div
                id={`area-${a.id}`}
                inert={!active}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                  active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  <p className="max-w-[58ch] text-base leading-7 text-base-content/75">{a.text}</p>
                  <p className="mt-3 max-w-[58ch] pb-6 text-sm leading-6">
                    <strong className="font-bold">Entrega:</strong> <span className="text-base-content/80">{a.output}</span>
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
