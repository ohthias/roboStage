"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { RITUALS, STAGE_BY_ID, type Ritual } from "@/features/institutional/lib/every-stage-matters";

const KEYS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** Cinco rituais em abas. Cada um mostra lado a lado como fazer no papel e no RoboStage. */
export function Rituais() {
  const [on, setOn] = useState(1);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const r = RITUALS[on];

  const onKey = (e: KeyboardEvent) => {
    const next = e.key === "Home" ? 0 : e.key === "End" ? RITUALS.length - 1 : KEYS[e.key] ? (on + KEYS[e.key] + RITUALS.length) % RITUALS.length : null;
    if (next === null) return;
    e.preventDefault();
    setOn(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <div role="tablist" aria-label="Rituais" aria-orientation="vertical" onKeyDown={onKey} className="border-b border-base-content/25">
        {RITUALS.map((x, i) => (
          <button
            key={x.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            id={`ritual-${x.id}`}
            type="button"
            role="tab"
            aria-selected={on === i}
            aria-controls="ritual-painel"
            tabIndex={on === i ? 0 : -1}
            onClick={() => setOn(i)}
            className={cn(
              "block w-full cursor-pointer border-t border-base-content/25 px-4 py-4 text-left transition-colors duration-150 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-primary",
              on === i ? "bg-base-content text-base-100" : "hover:bg-base-200",
            )}
          >
            <span className="block text-xl font-black tracking-tight">{x.title}</span>
            <span className="mt-0.5 block text-base opacity-90">{x.when}</span>
          </button>
        ))}
      </div>

      <div id="ritual-painel" role="tabpanel" aria-labelledby={`ritual-${r.id}`} tabIndex={0} className="focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary">
        <div key={r.id} className="liga-entra">
          <p className="max-w-2xl text-pretty text-2xl font-bold leading-snug tracking-tight">{r.why}</p>
          <p className="mt-3 text-base-content/85">Ajuda em {r.stages.length === 8 ? "todas as etapas" : lista(r)}.</p>
          <div className="mt-8 grid gap-6 xl:grid-cols-2">
            <Versao title="No papel" steps={r.offline.steps} className="stage-paper bg-neutral text-base-content">
              <p><strong>Precisa de:</strong> {r.offline.materials}</p>
            </Versao>
            <Versao title="No RoboStage" steps={r.platform.steps} className="bg-secondary text-secondary-content">
              <ul className="flex flex-wrap gap-x-6">
                {r.platform.tools.map((t) => (
                  <li key={t.href}>
                    <TextLink href={t.href} variant="action" className="min-h-11 text-current focus-visible:outline-current">{t.name}</TextLink>
                  </li>
                ))}
              </ul>
            </Versao>
          </div>
        </div>
      </div>
    </div>
  );
}

const lista = (r: Ritual) => new Intl.ListFormat("pt-BR").format(r.stages.map((s) => STAGE_BY_ID[s].name));

function Versao({ title, steps, className, children }: { title: string; steps: string[]; className: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cn("flex flex-col rounded-tl-[2rem] rounded-br-[2rem] p-6 sm:p-8", className)}>
      <h3 className="stage-display text-2xl">{title}</h3>
      <ol className="mb-6 mt-4 list-decimal space-y-3 pl-5 text-lg leading-7 marker:font-black">
        {steps.map((s) => (
          <li key={s} className="pl-1.5">{s}</li>
        ))}
      </ol>
      <div className="mt-auto border-t border-current/35 pt-4">{children}</div>
    </section>
  );
}
