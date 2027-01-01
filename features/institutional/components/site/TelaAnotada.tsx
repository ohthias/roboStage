"use client";

import { useState } from "react";
import { cn } from "@robostage/stageui";
import type { TelaId } from "@/features/institutional/lib/telas";
import { Janela } from "./Janela";

export type Ponto = { /** Posição do marcador na tela, em %. */ x: number; y: number; title: string; text: string };

/**
 * O que tem na ferramenta: a tela inteira com marcadores e, ao lado, o que cada
 * parte faz. Passar o mouse ou focar uma linha destaca o marcador dela. Os
 * números existem para ligar a lista à imagem.
 */
export function TelaAnotada({ id, points }: { id: TelaId; points: Ponto[] }) {
  const [on, setOn] = useState<number | null>(null);
  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <div className="relative lg:sticky lg:top-24">
        <Janela id={id} link={false} sizes="(min-width: 1024px) 60vw, 100vw" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 top-11">
          {points.map((p, i) => (
            <span
              key={p.title}
              className={cn(
                "absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-tl-lg rounded-br-lg border-2 border-white bg-primary text-sm font-black text-primary-content transition-transform duration-200 sm:size-9 sm:text-base",
                on === i && "z-10 scale-140",
              )}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              {i + 1}
            </span>
          ))}
        </div>
      </div>
      <ol className="border-b border-base-content/25">
        {points.map((p, i) => (
          <li key={p.title} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} className="grid grid-cols-[2.25rem_1fr] gap-x-4 border-t border-base-content/25 py-5">
            <span aria-hidden className={cn("grid size-9 place-items-center rounded-tl-lg rounded-br-lg font-black transition-colors duration-200", on === i ? "bg-primary text-primary-content" : "bg-base-content text-base-100")}>
              {i + 1}
            </span>
            <div>
              <h3 className="text-xl font-black tracking-tight">{p.title}</h3>
              <p className="mt-1 leading-7 text-base-content/85">{p.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
