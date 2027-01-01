"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@robostage/stageui";
import { useCalmMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";
import "./site.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const RADIUS = 26;
type Point = { x: number; y: number };

/** Caminho em ângulo reto entre as paradas, com a virada no intervalo entre os trechos. */
function trackPath(stops: (Point & { turn: number })[]) {
  let d = `M${stops[0].x} ${stops[0].y}`;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    const dx = b.x - a.x;
    if (Math.abs(dx) < 2) {
      d += ` L${b.x} ${b.y}`;
      continue;
    }
    const y = b.turn;
    const s = Math.sign(dx);
    const r = Math.min(RADIUS, Math.abs(dx) / 2, Math.abs(y - a.y), Math.abs(b.y - y));
    d += ` V${y - r} Q${a.x} ${y} ${a.x + s * r} ${y} H${b.x - s * r} Q${b.x} ${y} ${b.x} ${y + r} V${b.y}`;
  }
  return d;
}

/**
 * A pista: liga as etapas de uma sequência, na ordem, e avança com a rolagem.
 * Cada etapa é um `<Trecho>` com uma `<Parada>` dentro. A linha é medida na
 * tela, então serve para qualquer layout (colunas alternadas, lista no celular).
 *
 * É só apoio visual: a ordem está na lista. Com menos movimento ou no modo
 * leve, aparece inteira e parada.
 */
export function Pista({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalmMotion();

  useGSAP(
    () => {
      const box = root.current!;
      const svg = box.querySelector<SVGSVGElement>("[data-pista]")!;
      const paths = svg.querySelectorAll<SVGPathElement>("path");
      const [, tape] = paths;
      const head = svg.querySelector<SVGRectElement>("rect")!;
      const marks = gsap.utils.toArray<HTMLElement>(".parada", box);
      let lengths: number[] = [];
      let total = 0;

      const paint = (p: number) => {
        const at = total * p;
        tape.style.strokeDashoffset = String(total - at);
        const { x, y } = tape.getPointAtLength(at);
        head.setAttribute("transform", `translate(${x} ${y})`);
        marks.forEach((m, i) => m.toggleAttribute("data-on", at >= lengths[i] - 6));
      };

      const measure = () => {
        const o = box.getBoundingClientRect();
        if (!o.width || marks.length < 2) return;
        const stops = marks.map((m) => {
          const r = m.getBoundingClientRect();
          const row = m.closest("[data-trecho]")!.getBoundingClientRect();
          const gap = parseFloat(getComputedStyle(box.querySelector("[data-trechos]")!).rowGap) || 64;
          return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, turn: row.top - o.top - gap / 2 };
        });
        svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
        const d = trackPath(stops);
        paths.forEach((p) => p.setAttribute("d", d));
        total = tape.getTotalLength();
        tape.style.strokeDasharray = String(total);
        // Comprimento até cada parada: o do caminho que termina nela.
        const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
        lengths = stops.map((_, i) => {
          if (!i) return 0;
          probe.setAttribute("d", trackPath(stops.slice(0, i + 1)));
          return probe.getTotalLength();
        });
      };

      measure();
      head.style.display = calm ? "none" : "";
      if (calm) paint(1);

      const trigger = calm
        ? null
        : ScrollTrigger.create({
            trigger: box,
            start: "top 62%",
            end: "bottom 62%",
            onUpdate: (t) => paint(t.progress),
            onRefresh: (t) => paint(t.progress),
          });
      if (trigger) paint(trigger.progress);

      const ro = new ResizeObserver(() => {
        measure();
        paint(trigger ? trigger.progress : 1);
        trigger?.refresh();
      });
      ro.observe(box);
      return () => ro.disconnect();
    },
    { scope: root, dependencies: [calm], revertOnUpdate: true },
  );

  return (
    <div ref={root} className={cn("relative isolate", className)}>
      <svg data-pista aria-hidden fill="none" className="pointer-events-none absolute inset-0 -z-10 size-full overflow-visible">
        <path stroke="var(--color-base-300)" strokeWidth={18} />
        <path stroke="var(--stage-pista)" strokeWidth={18} strokeDasharray="1" strokeDashoffset="1" />
        <path stroke="var(--color-base-100)" strokeWidth={2.5} strokeDasharray="14 12" />
        <rect x={-11} y={-11} width={22} height={22} rx={4} fill="var(--color-primary)" style={{ display: "none" }} />
      </svg>
      {children}
    </div>
  );
}

/** Lista das etapas. O `gap` vertical é onde a pista faz a curva. */
export function Trechos({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ol data-trechos className={cn("grid gap-y-20", className)}>
      {children}
    </ol>
  );
}

export function Trecho({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <li data-trecho className={cn("min-w-0", className)}>
      {children}
    </li>
  );
}

export const Parada = ({ className }: { className?: string }) => <span aria-hidden className={cn("parada block size-7 shrink-0 rounded-tl-lg rounded-br-lg", className)} />;
