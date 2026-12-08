import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "@/components/stage/core/StageLink";
import { cn, toneFill, toneText } from "@/components/stage";
import type { MethodologyStage } from "@/features/institutional/lib/every-stage-matters";

const isExternal = (href: string) => /^https?:\/\//.test(href);

/** Painel da etapa escolhida no ciclo: pergunta, explicação, exemplos e ferramentas. */
export function MethodologyStageDetails({
  stage,
  id,
  labelledBy,
  animate,
}: {
  stage: MethodologyStage;
  id: string;
  labelledBy: string;
  animate: boolean;
}) {
  const Icon = stage.icon;
  return (
    <div
      id={id}
      role="tabpanel"
      aria-labelledby={labelledBy}
      tabIndex={0}
      className="relative overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-base-100"
    >
      <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-1.5", toneFill[stage.colorToken])} />

      {/* key: a troca de etapa refaz a entrada (transição = evolução) */}
      <div key={stage.id} className={cn("p-6 sm:p-8", animate && "esm-anim motion-safe:animate-rise")}>
        <div className="flex items-start gap-4">
          <span
            className={cn(
              "stage-noise inline-flex size-14 shrink-0 items-center justify-center rounded-tl-xl rounded-br-xl stage-shadow-sm",
              toneFill[stage.colorToken],
            )}
          >
            <Icon size={26} strokeWidth={1.8} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="stage-label text-base-content/50">Etapa {stage.number} · {stage.goal}</p>
            <h3 className="stage-display mt-1.5 text-4xl sm:text-5xl">{stage.name}</h3>
            <p className={cn("mt-1 font-mono text-sm font-bold", toneText[stage.colorToken])}>{stage.translation}</p>
          </div>
        </div>

        <p className="mt-8 text-2xl font-black leading-tight tracking-tight sm:text-[1.75rem]">
          <span aria-hidden="true" className={cn("mr-1", toneText[stage.colorToken])}>“</span>
          {stage.guidingQuestion}
          <span aria-hidden="true" className={cn("ml-0.5", toneText[stage.colorToken])}>”</span>
        </p>
        <p className="mt-4 text-base leading-7 text-base-content/70">{stage.description}</p>

        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          <div>
            <h4 className="stage-kicker text-base-content/50">/ Na prática</h4>
            <ul className="mt-4 space-y-3">
              {stage.activities.map((a) => (
                <li key={a} className="flex gap-3 text-sm leading-6 text-base-content/80">
                  <span aria-hidden="true" className={cn("mt-2 size-1.5 shrink-0 rounded-full", toneFill[stage.colorToken])} />
                  {a}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="stage-kicker text-base-content/50">/ Com o RoboStage</h4>
            <ul className="mt-4 space-y-2">
              {stage.tools.map((t) => {
                const ext = isExternal(t.href);
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold group-hover:text-primary">{t.name}</span>
                      <span className="block text-xs leading-5 text-base-content/55">{t.note}</span>
                    </span>
                    {ext ? (
                      <ArrowUpRight size={16} aria-hidden className="mt-0.5 shrink-0 text-base-content/40 group-hover:text-primary" />
                    ) : (
                      <ArrowRight
                        size={16}
                        aria-hidden
                        className="mt-0.5 shrink-0 text-base-content/40 transition-transform group-hover:translate-x-1 group-hover:text-primary"
                      />
                    )}
                  </>
                );
                const cls =
                  "group flex items-start justify-between gap-3 rounded-tl-lg rounded-br-lg border border-transparent px-3 py-2 -mx-3 transition-colors hover:border-base-300 hover:bg-base-200/60";
                return (
                  <li key={t.name}>
                    {ext ? (
                      <a href={t.href} target="_blank" rel="noopener noreferrer" className={cls}>
                        {inner}
                        <span className="sr-only">(abre em nova aba)</span>
                      </a>
                    ) : (
                      <Link href={t.href} className={cls}>
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
