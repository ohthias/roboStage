"use client";

import { Check, Flag } from "lucide-react";
import { cn } from "@robostage/stageui/lib";

/** A linha faz curvas, como na pista: cada parte da aula é um ponto dela. */
const Y = (i: number) => 50 + (i % 2 ? 1 : -1) * 20;
const X = (i: number, n: number) => (n < 2 ? 50 : 5 + (i / (n - 1)) * 90);
function line(n: number, to = n - 1) {
  let d = `M0 50 L${X(0, n)} ${Y(0)}`;
  for (let i = 1; i <= to; i++) {
    const mid = (X(i - 1, n) + X(i, n)) / 2;
    d += ` C${mid} ${Y(i - 1)} ${mid} ${Y(i)} ${X(i, n)} ${Y(i)}`;
  }
  return to === n - 1 ? `${d} L100 50` : d;
}

/** Robô visto de cima, com os dois sensores na frente. */
export const TrackRobot = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 32" className={className} aria-hidden>
    <rect x="6" y="1" width="14" height="6" rx="2" fill="currentColor" />
    <rect x="6" y="25" width="14" height="6" rx="2" fill="currentColor" />
    <rect x="2" y="6" width="28" height="20" rx="5" className="fill-primary" />
    <rect x="8" y="11" width="11" height="10" rx="2" className="fill-primary-content" />
    <circle cx="33" cy="11" r="3" fill="currentColor" />
    <circle cx="33" cy="21" r="3" fill="currentColor" />
  </svg>
);

/**
 * O andamento da aula: um robô segue a linha e para na parte aberta. Os pontos
 * são botões, então também serve de índice.
 */
export function LessonTrack({ titles, current, done, onGo, className }: { titles: string[]; current: number; done?: ReadonlySet<number>; onGo?: (i: number) => void; className?: string }) {
  const n = titles.length;
  return (
    <nav aria-label="Partes da aula" className={cn("relative h-20 w-full select-none", className)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        <path d={line(n)} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={5} strokeLinecap="round" className="stroke-base-content/25" />
        {current >= 0 && <path d={line(n, current)} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={5} strokeLinecap="round" className="stroke-base-content" />}
      </svg>
      <ol>
        {titles.map((t, i) => (
          <li key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${X(i, n)}%`, top: `${Y(i)}%` }}>
            <button
              type="button"
              disabled={!onGo}
              aria-current={i === current ? "step" : undefined}
              aria-label={`Parte ${i + 1} de ${n}: ${t}${done?.has(i) ? ", concluída" : ""}`}
              title={t}
              onClick={() => onGo?.(i)}
              className={cn(
                "grid size-7 place-items-center rounded-full border-2 border-base-content text-[13px] font-bold tabular-nums enabled:hover:scale-110 motion-safe:transition-transform",
                done?.has(i) ? "bg-base-content text-base-100" : "bg-base-100 text-base-content",
                n > 9 && "max-sm:size-6 max-sm:text-[11px]",
              )}
            >
              {done?.has(i) ? <Check className="size-4" /> : i === n - 1 ? <Flag className="size-3.5" /> : i + 1}
            </button>
          </li>
        ))}
      </ol>
      {current >= 0 && (
        <span aria-hidden className="pointer-events-none absolute w-11 -translate-x-1/2 -translate-y-1/2 text-base-content motion-safe:transition-[left,top] motion-safe:duration-700 motion-safe:ease-in-out" style={{ left: `${X(current, n)}%`, top: `calc(${Y(current)}% + ${current % 2 ? "-1.9rem" : "1.9rem"})` }}>
          <TrackRobot />
        </span>
      )}
    </nav>
  );
}
