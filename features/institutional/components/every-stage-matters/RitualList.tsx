import { ArrowUpRight, ChevronDown, Monitor, NotebookPen } from "lucide-react";
import Link from "@/components/stage/core/StageLink";
import { cn, toneSoft, toneText } from "@/components/stage";
import { RITUALS, STAGE_BY_ID, type Ritual } from "@/features/institutional/lib/every-stage-matters";

const isExternal = (href: string) => /^https?:\/\//.test(href);

/**
 * Os rituais como uma lista que abre item a item (<details>): fechada, dá
 * para ver os cinco de uma vez e escolher; aberta, mostra as duas versões
 * lado a lado, no papel e no RoboStage. Sem JS, sem seletor de visão.
 * O primeiro já vem aberto, como exemplo do que há dentro.
 */
export function RitualList() {
  return (
    <ol className="divide-y divide-base-300 overflow-hidden rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-100">
      {RITUALS.map((r, i) => (
        <li key={r.id} id={`ritual-${r.id}`} className="scroll-mt-28">
          <RitualItem ritual={r} index={i} defaultOpen={i === 0} />
        </li>
      ))}
    </ol>
  );
}

function RitualItem({ ritual: r, index, defaultOpen }: { ritual: Ritual; index: number; defaultOpen: boolean }) {
  const Icon = r.icon;
  return (
    <details open={defaultOpen} className="group">
      <summary className="grid cursor-pointer list-none grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-4 p-5 outline-none transition-colors hover:bg-base-200/50 focus-visible:bg-base-200/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:p-6 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className={cn("grid size-11 place-items-center rounded-tl-xl rounded-br-xl", toneSoft[r.colorToken])}>
          <Icon size={20} strokeWidth={1.8} />
        </span>
        <span className="min-w-0">
          <span className={cn("block font-mono text-xs font-bold", toneText[r.colorToken])}>
            {String(index + 1).padStart(2, "0")} · {r.when}
          </span>
          <span className="mt-0.5 block text-lg font-black tracking-tight sm:text-xl">{r.title}</span>
          <span className="mt-0.5 block text-sm leading-6 text-base-content/70">{r.why}</span>
        </span>
        <span className="mt-2 grid size-9 place-items-center rounded-full border border-base-300 text-base-content/70 transition-transform duration-200 group-open:rotate-180" aria-hidden>
          <ChevronDown size={16} />
        </span>
      </summary>

      <div className="px-5 pb-6 sm:px-6 sm:pl-[5.25rem]">
        <p className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-base-content/60">
          <span>Ajuda em:</span>
          {r.stages.length === 8 ? (
            <span className="rounded-md bg-base-200 px-2 py-0.5 font-mono text-[11px] text-base-content/75">todas as etapas</span>
          ) : (
            r.stages.map((s) => (
              <span key={s} className={cn("rounded-md px-2 py-0.5 font-mono text-[11px]", toneSoft[STAGE_BY_ID[s].colorToken])}>
                {STAGE_BY_ID[s].number} {STAGE_BY_ID[s].name}
              </span>
            ))
          )}
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          <section aria-label={`${r.title}: no papel`} className="rounded-tl-xl rounded-br-xl border border-base-300 p-5">
            <h4 className="flex items-center gap-2 text-sm font-black">
              <NotebookPen size={16} aria-hidden className="text-base-content/60" /> No papel
            </h4>
            <ol className="mt-3 space-y-2">
              {r.offline.steps.map((s, i) => (
                <li key={s} className="flex gap-3 text-sm leading-6 text-base-content/80">
                  <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-base-content/30 font-mono text-[10px] font-bold">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-5 text-base-content/60">
              <span className="font-bold text-base-content/75">Precisa de:</span> {r.offline.materials}
            </p>
          </section>

          <section aria-label={`${r.title}: no RoboStage`} className="rounded-tl-xl rounded-br-xl bg-base-200/60 p-5">
            <h4 className="flex items-center gap-2 text-sm font-black">
              <Monitor size={16} aria-hidden className="text-primary" /> No RoboStage
            </h4>
            <ol className="mt-3 space-y-2">
              {r.platform.steps.map((s, i) => (
                <li key={s} className="flex gap-3 text-sm leading-6 text-base-content/80">
                  <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary font-mono text-[10px] font-bold text-primary-content">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Ferramentas">
              {r.platform.tools.map((t) => {
                const cls =
                  "inline-flex min-h-9 items-center gap-1.5 rounded-tl-md rounded-br-md border border-base-300 bg-base-100 px-3 text-xs font-bold transition-colors hover:border-base-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
                return (
                  <li key={t.href}>
                    {isExternal(t.href) ? (
                      <a href={t.href} target="_blank" rel="noopener noreferrer" className={cls}>
                        {t.name}
                        <ArrowUpRight size={12} aria-hidden />
                        <span className="sr-only"> (abre em nova aba)</span>
                      </a>
                    ) : (
                      <Link href={t.href} className={cls}>
                        {t.name}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </details>
  );
}
