"use client";

import { useEffect, useRef, useState } from "react";
import { cn, toneFill } from "@robostage/stageui";
import { MATCH_PHASES } from "@/features/leagues/frc/lib/content";
import { RobotSlot } from "./RobotCompanion";
import { robotStore } from "./robot-store";

const format = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Uma partida contada pela rolagem: cada fase é um passo, o relógio desce junto
 * e o robô joga o trecho correspondente. O relógio é escrito direto no DOM
 * (muda a cada quadro); só a troca de fase passa pelo React.
 */
export function MatchWalkthrough() {
  const list = useRef<HTMLOListElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const steps = list.current?.children;
      if (!steps?.length) return;
      // no celular, o robô ocupa a metade de cima: a leitura acontece mais embaixo
      const line = window.innerHeight * (window.innerWidth < 1024 ? 0.72 : 0.5);
      const first = steps[0].getBoundingClientRect();
      const total = steps[steps.length - 1].getBoundingClientRect().bottom - first.top;
      const at = Math.min(0.9999, Math.max(0, (line - first.top) / total)) * steps.length;
      const i = Math.floor(at);
      const [from, to] = MATCH_PHASES[i].clock;
      robotStore.match = at;
      if (clock.current) clock.current.textContent = format(from + (to - from) * (at - i));
      setPhase(i);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  const current = MATCH_PHASES[phase];

  return (
    <div className="mt-10 grid gap-x-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="sticky top-[var(--stage-nav-h)] z-20 -mx-6 bg-base-100 px-6 lg:mx-0 lg:h-[calc(100svh-var(--stage-nav-h))] lg:self-start lg:px-0 lg:py-6">
        <div aria-hidden className="flex items-end justify-between gap-4 border-b-2 border-base-content pb-3 pt-3">
          <span ref={clock} className="stage-display text-5xl leading-none tabular-nums sm:text-7xl">
            2:40
          </span>
          <span className={cn("stage-corner-sm px-3 py-1.5 text-sm font-bold transition-colors duration-300", toneFill[current.tone])}>
            {current.title}
          </span>
        </div>
        <RobotSlot
          scene="partida"
          label={`Robô de FRC na fase ${current.title} da partida`}
          className="h-[34svh] lg:h-[calc(100%-6.5rem)]"
        />
      </div>

      <ol ref={list}>
        {MATCH_PHASES.map((p, i) => (
          <li key={p.title} className="flex min-h-[62svh] flex-col justify-center py-10 lg:min-h-[88svh]">
            <div className={cn("transition-opacity duration-300", i === phase ? "opacity-100" : "lg:opacity-45")}>
              <h3 className="stage-display text-4xl sm:text-5xl">{p.title}</h3>
              <p className="mt-3 text-lg font-bold text-base-content/70">{p.duration}</p>
              <p className="mt-4 max-w-[52ch] text-lg leading-8 text-base-content/75">{p.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
