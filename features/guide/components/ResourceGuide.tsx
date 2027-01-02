"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { ButtonLink, cn, toneSoft, type Mission } from "@robostage/stageui";
import { asset } from "@/lib/assets";
import { AUDIENCES, type AudienceId } from "@/features/home/lib/audiences";
import { setStoredAudience, useStoredAudience } from "@/features/home/lib/audience-store";
import { ShowliveDemo } from "@/features/home/components/ShowliveDemo";
import { RESOURCES, resourceFits, type DemoId } from "../lib/resources";
import { ExamDemo, RunsDemo, ScoreDemo, SimulatorDemo, TimerDemo } from "./Demos";

/* ------------------------------------------------------------------ */
/*  Guia dos recursos: escolha quem você é, escolha o recurso, veja os  */
/*  três passos e mexa na demonstração ao lado.                         */
/*  · O filtro usa a mesma resposta dada ao Bit na home.                 */
/*  · /recursos#provas abre o recurso direto; a escolha atualiza o hash. */
/*  · Todos os textos saem no HTML do servidor (os demais, com hidden).  */
/* ------------------------------------------------------------------ */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};
const readHash = () => window.location.hash.slice(1);

export function ResourceGuide({ missions }: { missions: Mission[] }) {
  const stored = useStoredAudience();
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const linked = RESOURCES.some((r) => r.id === hash) ? hash : null;
  const [picked, setPicked] = useState<string | null>(null);

  // Um link direto (#provas) chega com o painel ainda fechado: abre e leva até ele.
  useEffect(() => {
    if (linked) document.getElementById("recursos")?.scrollIntoView();
  }, [linked]);

  const list = stored ? RESOURCES.filter((r) => resourceFits(r, stored)) : RESOURCES;
  const wanted = picked ?? linked;
  const active = RESOURCES.find((r) => r.id === wanted && (list.includes(r) || !picked)) ?? list[0];
  // Link direto para algo fora do filtro continua aparecendo na lista.
  const shown = list.includes(active) ? list : [active, ...list];

  const choose = (id: string) => {
    setPicked(id);
    window.history.replaceState(null, "", `#${id}`);
  };
  const filter = (id: AudienceId | null) => {
    setStoredAudience(id);
    setPicked(null);
    if (linked) {
      window.history.replaceState(null, "", window.location.pathname);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

  return (
    <div>
      <div role="group" aria-label="Mostrar recursos para" className="flex flex-wrap gap-2">
        {[{ id: null, label: "Todos" }, ...AUDIENCES].map((a) => (
          <button
            key={a.id ?? "todos"}
            type="button"
            aria-pressed={stored === a.id}
            onClick={() => filter(a.id)}
            className={cn(
              "min-h-11 cursor-pointer rounded-tl-lg rounded-br-lg border px-4 text-sm font-bold transition-colors",
              FOCUS,
              stored === a.id ? "border-base-content bg-base-content text-base-100" : "border-base-300 bg-base-100 hover:border-base-content/50",
            )}
          >
            {a.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-10 [&>*]:min-w-0">
        <ul aria-label="Recursos" className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:p-0">
          {shown.map(({ id, title, icon: Icon, tone }) => {
            const on = id === active.id;
            return (
              <li key={id} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={on}
                  aria-controls={`recurso-${id}`}
                  onClick={() => choose(id)}
                  className={cn(
                    "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tl-xl rounded-br-xl border px-3 py-2 text-left text-sm font-bold transition-colors",
                    FOCUS,
                    on ? "border-base-content bg-base-100" : "border-transparent text-base-content/75 hover:bg-base-100 hover:text-base-content",
                  )}
                >
                  <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-tl-md rounded-br-md", toneSoft[tone])}>
                    <Icon size={17} />
                  </span>
                  <span className="whitespace-nowrap">{title}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div>
          {RESOURCES.map((r) => (
            <article key={r.id} id={`recurso-${r.id}`} hidden={r.id !== active.id} aria-labelledby={`recurso-${r.id}-t`}>
              <div className={cn("grid items-start gap-8 [&>*]:min-w-0", r.demo && "xl:grid-cols-[1fr_1.25fr] xl:gap-10")}>
                <div>
                  <h3 id={`recurso-${r.id}-t`} className="stage-display text-3xl sm:text-4xl">
                    {r.title}
                  </h3>
                  <p className="mt-3 max-w-xl text-base leading-7 text-base-content/80 sm:text-lg">{r.when}</p>
                  <ol className="mt-6 max-w-xl space-y-4">
                    {r.steps.map((s, i) => (
                      <li key={s} className="flex gap-3">
                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-base-content text-sm font-black text-base-100">
                          {i + 1}
                        </span>
                        <span className="pt-1 leading-6">{s}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-6 text-sm text-base-content/75">{r.access}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <ButtonLink href={r.open.href} iconRight={<ArrowRight size={17} aria-hidden />}>
                      {r.open.label}
                    </ButtonLink>
                    {r.more && (
                      <ButtonLink href={r.more.href} tone="outline">
                        {r.more.label}
                      </ButtonLink>
                    )}
                  </div>
                </div>
                {r.demo && (
                  <div role="group" aria-label={`Demonstração: ${r.title}`}>
                    <Demo id={r.demo} missions={missions} />
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

function Demo({ id, missions }: { id: DemoId; missions: Mission[] }) {
  switch (id) {
    case "pontuador":
      return <ScoreDemo missions={missions} />;
    case "prova":
      return <ExamDemo />;
    case "timer":
      return <TimerDemo />;
    case "simulador":
      return <SimulatorDemo />;
    case "labtest":
      return <RunsDemo />;
    case "telao":
      return <ShowliveDemo stacked />;
    case "quickbrick":
      return (
        <Image
          src={asset("/images/products/quickbrick/ArenaBuilder.png")}
          alt="Criador de Arenas do QuickBrick, com uma arena do Resgate montada por ladrilhos"
          width={1280}
          height={640}
          sizes="(min-width: 1280px) 36rem, 100vw"
          className="h-auto w-full rounded-tl-2xl rounded-br-2xl border border-base-300"
        />
      );
  }
}
