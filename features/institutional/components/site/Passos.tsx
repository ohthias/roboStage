"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@robostage/stageui";
import type { TelaId } from "@/features/institutional/lib/telas";
import { Janela } from "./Janela";
import { BASE, type Base } from "./Moldura";

export type Passo = { title: string; text: string; tela: TelaId };

/**
 * Como usar, na ordem. No desktop, a tela fica parada ao lado e troca quando o
 * passo chega ao meio da janela; a barra mostra quanto falta. No celular, cada
 * passo traz a própria tela. Trocar é `opacity` e `transform`, sem biblioteca.
 */
export function Passos({ items, base = "azura" }: { items: Passo[]; base?: Base }) {
  const [on, setOn] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.passo));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    list.current!.querySelectorAll("[data-passo]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)]">
      <ol ref={list} className="space-y-16 lg:space-y-0">
        {items.map(({ title, text, tela }, i) => (
          <li key={title} data-passo={i} className="flex flex-col justify-center lg:min-h-[62vh]">
            <div className={cn("border-l-4 pl-6 transition-[border-color,opacity] duration-300", on === i ? "lg:border-primary" : "lg:border-base-content/20 lg:opacity-60", "border-primary")}>
              <h3 className="stage-display text-3xl sm:text-4xl">{title}</h3>
              <p className="mt-4 max-w-md text-lg leading-8">{text}</p>
            </div>
            <div className={cn("mt-7 overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] px-4 pb-7 pt-6 lg:hidden", BASE[base])}>
              <Janela id={tela} link={false} sizes="92vw" />
            </div>
          </li>
        ))}
      </ol>
      <div aria-hidden className="hidden lg:block">
        <div className="sticky top-24 grid h-[calc(100svh-8rem)] max-h-[44rem] place-items-center">
          <div className={cn("relative w-full overflow-hidden rounded-tl-[3rem] rounded-br-[3rem] px-9 pb-14 pt-12", BASE[base])}>
            <div className="grid">
              {items.map(({ tela }, i) => (
                <div key={tela} className={cn("col-start-1 row-start-1 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none", on === i ? "opacity-100" : i < on ? "-translate-y-6 opacity-0" : "translate-y-10 opacity-0")}>
                  <Janela id={tela} link={false} sizes="50vw" />
                </div>
              ))}
            </div>
            <span className="absolute inset-x-9 bottom-5 h-[3px] bg-white/30">
              <span className="block h-full origin-left bg-white transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${(on + 1) / items.length})` }} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
