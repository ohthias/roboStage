"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@robostage/stageui";
import { useCalmMotion, useLiteMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Fila de telas que anda de lado enquanto a página desce. É uma lista com
 * rolagem horizontal de verdade: toque, teclado e foco funcionam como sempre, e
 * o GSAP só empurra o `scrollLeft`. No celular e com menos movimento, a fila não
 * prende a página: a pessoa desliza.
 */
export function Galeria({ title, children, label }: { title: ReactNode; children: ReactNode; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalmMotion();
  const lite = useLiteMotion();

  useGSAP(
    () => {
      if (calm) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (min-height: 640px)", () => {
        const row = root.current!.querySelector<HTMLElement>("[data-fila]")!;
        const bar = root.current!.querySelector("[data-andamento]");
        const far = () => row.scrollWidth - row.clientWidth;
        row.style.scrollSnapType = "none";
        const tl = gsap.timeline({
          scrollTrigger: { trigger: root.current, start: "top top+=64", end: () => `+=${far() * 1.15}`, pin: true, scrub: lite ? true : 0.5, invalidateOnRefresh: true, anticipatePin: 1 },
          defaults: { ease: "none" },
        });
        tl.to(row, { scrollLeft: far }, 0).fromTo(bar, { scaleX: 0 }, { scaleX: 1 }, 0);
        return () => {
          row.style.scrollSnapType = "";
        };
      });
    },
    { scope: root, dependencies: [calm, lite], revertOnUpdate: true },
  );

  return (
    <div ref={root} className="flex flex-col justify-center overflow-hidden bg-base-100 py-16 lg:min-h-[calc(100svh-4rem)] lg:py-8">
      <div className="px-6">
        <div className="mx-auto max-w-7xl">{title}</div>
      </div>
      <ul
        data-fila
        tabIndex={0}
        aria-label={label}
        className={cn(
          "mt-8 flex snap-x snap-mandatory gap-6 overflow-x-auto px-[max(1.5rem,calc((100vw-80rem)/2))] pb-4 [scrollbar-width:none] focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-primary [&::-webkit-scrollbar]:hidden",
          "[&>li]:w-[86vw] [&>li]:shrink-0 [&>li]:snap-center sm:[&>li]:w-[34rem] lg:[&>li]:w-[min(44rem,calc((100svh-19rem)*1.35))]",
        )}
      >
        {children}
      </ul>
      <div className="mt-6 hidden px-6 lg:block">
        <div aria-hidden className={cn("mx-auto h-[3px] max-w-7xl bg-base-content/15", calm && "hidden")}>
          <span data-andamento className="block h-full origin-left scale-x-0 bg-primary" />
        </div>
      </div>
    </div>
  );
}
