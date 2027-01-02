"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@robostage/stageui";
import { useCalmMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";
import { BEYOND_TROPHY } from "../lib/content";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * A súmula da temporada: o placar oficial em branco e, embaixo, o que nenhuma
 * mesa pontua. As linhas são preenchidas com a rolagem e o carimbo fecha.
 */
export function ScoreSheet({ className }: { className?: string }) {
  const root = useRef<HTMLElement>(null);
  const calm = useCalmMotion();

  useGSAP(
    () => {
      if (calm) return;
      gsap.from("[data-linha]", { x: -24, opacity: 0, duration: 0.45, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: root.current, start: "top 60%", once: true } });
      gsap.from("[data-carimbo]", { scale: 2.4, opacity: 0, duration: 0.28, ease: "power4.in", scrollTrigger: { trigger: root.current!.querySelector("[data-carimbo]"), start: "top 74%", once: true } });
    },
    { scope: root, dependencies: [calm], revertOnUpdate: true },
  );

  return (
    <figure ref={root} aria-label="Súmula da temporada: o que fica fora do placar" className={cn("stage-paper relative m-0 rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-100 p-6 text-base-content sm:p-10", className)}>
      <div className="flex flex-wrap items-center justify-between gap-5 border-b-4 border-base-content pb-6">
        <div>
          <p className="text-2xl font-black tracking-tight">Pontuação oficial</p>
          <p className="text-base-content/85">O que a mesa mede.</p>
        </div>
        <div role="img" className="flex gap-2" aria-label="Três casas de pontos em branco">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-16 w-12 rounded-tl-lg rounded-br-lg border-2 border-base-content" />
          ))}
        </div>
      </div>
      <ol>
        {BEYOND_TROPHY.map((item) => (
          <li data-linha key={item.title} className="border-b border-base-content/25 py-4">
            <p className="text-xl font-black leading-snug tracking-tight">{item.title}</p>
            <p className="mt-1 leading-7 text-base-content/85">{item.text}</p>
          </li>
        ))}
      </ol>
      <div className="flex min-h-28 flex-wrap items-center justify-between gap-4 pt-6">
        <p className="text-xl"><strong>Total:</strong> não cabe nesta folha</p>
        <p data-carimbo className="rounded-tl-xl rounded-br-xl border-4 border-primary px-4 py-2 text-xl font-black text-primary">mas não conta tudo</p>
      </div>
    </figure>
  );
}
