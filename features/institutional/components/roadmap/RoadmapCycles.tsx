"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@robostage/stageui";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { cycles, itemStatusHint, itemStatusLabel, type ItemStatus } from "@/features/institutional/lib/roadmap-2027";

const STATUS = (Object.keys(itemStatusLabel) as ItemStatus[]).filter((s) => cycles.some((c) => c.items.some((i) => i.status === s)));

/** Quadrado cheio, meio cheio ou vazio: a situação não depende só da cor. */
export function StatusMark({ status }: { status: ItemStatus }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-1.5 block size-4 shrink-0 rounded-tl-md rounded-br-md border-2 border-current",
        status === "pronto" && "bg-current",
        status === "andamento" && "bg-[linear-gradient(to_top,currentColor_50%,transparent_50%)]",
        status === "explorando" && "border-dashed",
      )}
    />
  );
}

/** As seis versões do semestre, na ordem, com filtro pela situação de cada entrega. */
export function RoadmapCycles() {
  const [only, setOnly] = useState<ItemStatus | null>(null);
  const reduce = useReducedMotion();
  const total = (s: ItemStatus | null) => cycles.reduce((n, c) => n + c.items.filter((i) => !s || i.status === s).length, 0);

  return (
    <div>
      <div role="group" aria-label="Mostrar entregas" className="flex flex-wrap gap-2">
        {[null, ...STATUS].map((s) => (
          <button
            key={s ?? "todas"}
            type="button"
            aria-pressed={only === s}
            onClick={() => setOnly(s)}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-tl-lg rounded-br-lg border px-4 font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              only === s ? "border-base-content bg-base-content text-base-100" : "border-base-content/35 hover:border-base-content",
            )}
          >
            {s ? itemStatusLabel[s][0].toUpperCase() + itemStatusLabel[s].slice(1) : "Todas"}
            <span className="tabular-nums opacity-80">{total(s)}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-4 min-h-7 text-base-content/85">
        {only ? itemStatusHint[only] : "O quadrado mostra a situação: cheio está pronto, pela metade começou, vazio está planejado."}
      </p>

      <Pista className="mt-14">
        <Trechos className="gap-y-16">
          {cycles.map((c) => {
            const items = c.items.filter((i) => !only || i.status === only);
            return (
              <Trecho key={c.version} className="grid gap-x-14 gap-y-5 pl-14 sm:pl-18 lg:grid-cols-[1fr_1.35fr] [&>*]:min-w-0">
                <div className="relative">
                  <Parada className="absolute -left-14 top-1 sm:-left-18" />
                  <p className="text-lg font-bold">
                    {c.month}, {c.version}
                    {c.status === "proximo" && <span className="ml-3 rounded-tl-md rounded-br-md bg-primary px-2 py-0.5 text-sm text-primary-content">próxima</span>}
                  </p>
                  <h3 className="stage-display mt-1 text-3xl sm:text-4xl">{c.name}</h3>
                  <p className="mt-3 max-w-md leading-7 text-base-content/85">{c.text}</p>
                </div>
                <ul className="border-t border-base-content/25 lg:mt-9">
                  <AnimatePresence initial={false}>
                    {items.map((i) => (
                      <motion.li
                        key={i.text}
                        initial={reduce ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={reduce ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden border-b border-base-content/25"
                      >
                        <span className="flex gap-3.5 py-3.5">
                          <StatusMark status={i.status} />
                          <span className="leading-7">
                            {i.text} <span className="text-sm text-base-content/75">({itemStatusLabel[i.status]})</span>
                          </span>
                        </span>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                  {items.length === 0 && <li className="py-3.5 text-base-content/75">Nada com essa situação nesta versão.</li>}
                </ul>
              </Trecho>
            );
          })}
        </Trechos>
      </Pista>
    </div>
  );
}
