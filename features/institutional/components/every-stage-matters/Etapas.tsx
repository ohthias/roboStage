"use client";

import { useRef } from "react";
import { TextLink } from "@/components/kit/TextLink";
import { Janela } from "@/features/institutional/components/site/Janela";
import { useParte } from "@/features/institutional/components/site/useParte";
import { STAGES, type StageId } from "@/features/institutional/lib/every-stage-matters";
import type { TelaId } from "@/features/institutional/lib/telas";
import { Roda } from "./Roda";

/** Uma tela de verdade por etapa: o que a equipe usa ali. */
const TELA: Record<StageId, TelaId> = {
  discover: "recall",
  frame: "decisao",
  build: "estrategia",
  experiment: "labExecutar",
  understand: "anatix",
  prepare: "rubrica",
  shine: "telaoFll",
  share: "diario",
};

/**
 * As oito etapas, uma por vez. No desktop o circuito fica parado ao lado e anda
 * conforme a leitura; no celular cada etapa aparece inteira, sem o circuito.
 */
export function Etapas() {
  const list = useRef<HTMLOListElement>(null);
  const on = useParte(list);

  return (
    <div className="grid gap-x-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div aria-hidden className="hidden lg:block">
        <div className="sticky top-28 grid h-[calc(100svh-10rem)] max-h-[36rem] place-items-center">
          <Roda on={on} className="w-full max-w-[30rem]">
            <div className="absolute inset-[22%] grid place-content-center text-center">
              <span key={on} className="liga-entra stage-display text-4xl xl:text-5xl">{STAGES[on].name}</span>
            </div>
          </Roda>
        </div>
      </div>
      <ol ref={list}>
        {STAGES.map((s, i) => (
          <li key={s.id} id={s.id} data-parte={i} className="scroll-mt-20 border-t-2 border-base-content/25 py-14 first:border-t-0 first:pt-0 lg:min-h-[80vh] lg:py-20">
            <h3 className="flex flex-wrap items-baseline gap-x-4">
              <span className="stage-display text-5xl sm:text-6xl">{s.name}</span>
              <span className="text-xl font-bold">{s.translation}</span>
            </h3>
            <p className="mt-5 text-balance text-2xl font-black leading-tight tracking-tight sm:text-3xl">{s.guidingQuestion}</p>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-base-content/85">{s.description}</p>
            <div className="mt-8 grid items-start gap-x-12 gap-y-8 xl:grid-cols-[1fr_1.25fr] [&>*]:min-w-0">
              {/* No celular estas ideias ficam nos cartões, mais abaixo. */}
              <div className="hidden sm:block">
                <h4 className="text-lg font-black">Na reunião</h4>
                <ul className="mt-2 border-b border-base-content/25">
                  {s.activities.map((a) => (
                    <li key={a} className="border-t border-base-content/25 py-3 leading-6">{a}</li>
                  ))}
                </ul>
              </div>
              <div className="order-first xl:order-none">
                <Janela id={TELA[s.id]} sizes="(min-width: 1280px) 30vw, 100vw" />
                <h4 className="mt-8 text-lg font-black">No RoboStage</h4>
                <ul className="mt-2">
                  {s.tools.map((t) => (
                    <li key={t.name} className="flex flex-wrap items-center gap-x-2">
                      <TextLink href={t.href} variant="action" className="min-h-11">{t.name}</TextLink>
                      <span className="basis-full text-base-content/85">{t.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
