import Link from "next/link";
import { Check } from "lucide-react";
import type { Thread } from "../lib/thread";
import { StepButton } from "./step-button";
import { FocusPicker, type FocusOptions } from "./focus-picker";
import "./bench.css";

const STATE = { feito: "Feito", vez: "Próximo passo", falta: "Depois", livre: "Quando quiser" } as const;

/** O topo da bancada: o trabalho atual e por quais ferramentas ele já passou. */
export function ThreadView({
  thread,
  picker,
  switcher,
}: {
  thread: Thread;
  picker?: FocusOptions;
  /** Outros fios ligados (professor que também organiza, por exemplo). */
  switcher?: { href: string; label: string; active: boolean }[];
}) {
  return (
    <section aria-labelledby="fio-titulo" data-tour="thread" className="bench-mat stage-noise px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5">
      {switcher && switcher.length > 1 && (
        <nav aria-label="Trabalho em foco" className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {switcher.map((s) => (
            <Link key={s.href} href={s.href} scroll={false} aria-current={s.active ? "true" : undefined} className={s.active ? "font-bold underline decoration-2 underline-offset-4" : "underline-offset-4 hover:underline"}>
              {s.label}
            </Link>
          ))}
        </nav>
      )}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-2xl">
          <h2 id="fio-titulo" className="text-xl font-black leading-tight tracking-tight sm:text-2xl">
            {thread.href ? (
              <Link href={thread.href} className="decoration-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current">
                {thread.title}
              </Link>
            ) : (
              thread.title
            )}
          </h2>
          {thread.intro && <p className="mt-1.5 text-sm leading-relaxed">{thread.intro}</p>}
        </div>
        {picker && picker.items.length > 1 && <FocusPicker {...picker} />}
      </div>
      <ol className="bench-line">
        {thread.steps.map((step) => (
          <li key={step.id} className="bench-step" data-state={step.state}>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold">
                {step.state === "feito" && <Check className="size-3.5 text-success" strokeWidth={3} aria-hidden="true" />}
                {step.tool}
                <span className="sr-only">. {STATE[step.state]}.</span>
              </p>
              <p className="mt-1 text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">
                {step.href ? (
                  <Link href={step.href} className="hover:underline focus-visible:outline-2 focus-visible:outline-current">
                    {step.title}
                  </Link>
                ) : (
                  step.title
                )}
              </p>
              {step.detail && <p className="bench-detail mt-1 text-[13px] leading-snug">{step.detail}</p>}
            </div>
            {step.action && (
              <div className="bench-action mt-auto shrink-0 pt-3">
                <StepButton action={step.action} strong={step.state === "vez"} onMat={step.state === "falta" || step.state === "livre"} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
