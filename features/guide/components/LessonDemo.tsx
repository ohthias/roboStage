"use client";

import { useId, useState } from "react";
import { ArrowRight, Check, EyeOff, Lock, Send } from "lucide-react";
import { ButtonLink, ToolButton, ToolInput, cn } from "@robostage/stageui";
import { ToolTag } from "@/components/kit";
import { SIMULATOR_CHALLENGES } from "@/features/leagues/obr/simulador/lib/challenges";
import { LESSON_STEPS, demoReducer, demoStatus, demoStep, INITIAL_DEMO, type DemoAction } from "../lib/lesson-demo";

/* ------------------------------------------------------------------ */
/*  Publicar uma aula, para mexer: à esquerda o professor, à direita o   */
/*  que a turma vê. Mostra a regra que mais confunde: publicar guarda    */
/*  uma foto, e editar depois não muda a página da turma até publicar    */
/*  de novo. As regras estão em lib/lesson-demo.ts, com teste.           */
/*  Nada é salvo nem enviado.                                            */
/* ------------------------------------------------------------------ */

const STATUS = {
  rascunho: { tone: "outline", label: "Rascunho" },
  publicada: { tone: "success", label: "Publicada" },
  mudancas: { tone: "warning", label: "Publicada, com mudanças" },
} as const;

export function LessonDemo({ steps = false }: { steps?: boolean }) {
  const id = useId();
  const [state, setState] = useState(INITIAL_DEMO);
  const act = (a: DemoAction) => setState((s) => demoReducer(s, a));
  const { draft, live } = state;
  const status = demoStatus(state);
  const current = demoStep(state);
  const challenge = live && SIMULATOR_CHALLENGES.find((c) => c.id === live.challenge)!;

  return (
    <div className={cn(steps && "grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-10 [&>*]:min-w-0")}>
      {steps && (
        <ol className="space-y-1">
          {LESSON_STEPS.map((s, i) => {
            const done = i < current;
            const on = i === current;
            return (
              <li key={s.title} aria-current={on ? "step" : undefined} className={cn("flex gap-3 rounded-tl-xl rounded-br-xl p-3 transition-colors", on && "bg-base-200")}>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-tl-md rounded-br-md text-sm font-black transition-colors",
                    on ? "bg-secondary text-secondary-content" : done ? "bg-base-content text-base-100" : "bg-base-200 text-base-content/70",
                  )}
                >
                  {done ? <Check size={15} /> : i + 1}
                </span>
                <span>
                  <span className="block font-bold leading-7">{s.title}</span>
                  <span className={cn("text-sm leading-6 text-base-content/75", on ? "block" : "hidden lg:block")}>{s.text}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="grid gap-5 md:grid-cols-2 [&>*]:min-w-0">
        {/* ------------------------------------------------ professor */}
        <section aria-labelledby={`${id}-t`} className="flex flex-col rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
          <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-2">
            <h3 id={`${id}-t`} className="font-black">
              Você, professor
            </h3>
            <ToolTag tone={STATUS[status].tone}>{STATUS[status].label}</ToolTag>
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4">
            <div>
              <label htmlFor={`${id}-title`} className="mb-1 block text-sm font-semibold">
                Título da aula
              </label>
              <ToolInput id={`${id}-title`} className="h-11 w-full text-base" maxLength={48} value={draft.title} onChange={(e) => act({ type: "title", value: e.target.value })} />
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">Desafio no simulador</p>
              <div role="group" aria-label="Desafio no simulador" className="flex flex-wrap gap-2">
                {SIMULATOR_CHALLENGES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={draft.challenge === c.id}
                    onClick={() => act({ type: "challenge", value: c.id })}
                    className={cn(
                      "min-h-10 cursor-pointer rounded-tl-lg rounded-br-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                      draft.challenge === c.id ? "border-base-content bg-base-content text-base-100" : "border-base-300 hover:border-base-content/50",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-auto flex flex-wrap gap-2 pt-2">
              {status !== "publicada" && (
                <ToolButton variant="primary" className="h-11" icon={<Send />} disabled={!draft.title.trim()} onClick={() => act({ type: "publish" })}>
                  {live ? "Publicar mudanças" : "Publicar"}
                </ToolButton>
              )}
              {live && (
                <ToolButton className="h-11" icon={<EyeOff />} onClick={() => act({ type: "unpublish" })}>
                  Tirar do ar
                </ToolButton>
              )}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------- turma */}
        <section aria-labelledby={`${id}-s`} className="flex flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200">
          <header className="flex min-h-14 items-center gap-3 border-b border-base-300 px-4 py-2">
            <h3 id={`${id}-s`} className="shrink-0 font-black">
              A turma
            </h3>
            <p className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-base-100 px-3 py-1.5 text-xs text-base-content/75">
              <Lock size={11} aria-hidden className="shrink-0" />
              <span className="truncate">{live ? `robostage.com.br/aula/${live.code}…` : "ainda sem link"}</span>
            </p>
          </header>
          <div className="flex flex-1 flex-col p-4">
            {live && challenge ? (
              <div key={live.version} data-theme="light" className="flex-1 rounded-tl-xl rounded-br-xl bg-white p-5 text-neutral-900 motion-safe:animate-[stage-pop_0.4s_var(--ease-out)_both]">
                <p className="stage-display break-words text-2xl leading-tight">{live.title}</p>
                <p className="mt-2 text-xs text-neutral-600">Por você. Atualizada agora.</p>
                <p className="mt-5 text-sm font-bold">Agora é com você</p>
                <p className="mt-1 text-sm leading-6">
                  <span className="font-semibold text-[#1e459f] underline underline-offset-2">Abrir o desafio “{challenge.label}”</span>
                  <br />
                  {challenge.goal}
                </p>
              </div>
            ) : (
              <div className="grid flex-1 place-items-center rounded-tl-xl rounded-br-xl border-2 border-dashed border-base-300 p-6 text-center">
                <p className="max-w-56 text-sm leading-6 text-base-content/75">{state.takenDown ? "O link antigo parou de abrir. Publicar de novo cria outro endereço." : "A turma só vê a aula depois que você publicar."}</p>
              </div>
            )}
            <p aria-live="polite" className="mt-3 min-h-10 text-sm leading-5 text-base-content/75">
              {status === "mudancas" ? "Você editou, mas a turma ainda vê a versão anterior." : status === "publicada" ? "Igual ao seu rascunho. O link abre sem login." : ""}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Os dois botões que acompanham a demonstração. */
export function LessonActions() {
  return (
    <div className="flex flex-wrap gap-3">
      <ButtonLink href="/dashboard/ensino/planos" iconRight={<ArrowRight size={17} aria-hidden />}>
        Criar minha aula
      </ButtonLink>
      <ButtonLink href="/aula/exemplo" tone="outline">
        Abrir a aula de exemplo
      </ButtonLink>
    </div>
  );
}
