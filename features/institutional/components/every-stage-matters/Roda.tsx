import type { CSSProperties, ReactNode } from "react";
import { cn } from "@robostage/stageui";

/**
 * O circuito do Every Stage Matters: a pista preta do site fechada em roda, com
 * uma parada por etapa. Discover fica à direita do alto; Share, à esquerda; o
 * tracejado que volta de Share a Discover é o "Evolve. Repeat.".
 *
 * Mesma geometria do símbolo (`EsmMark`). Só desenho: quem usa traz os nomes.
 */
const N = 8;
const GAP = (70 * Math.PI) / 180;
const START = -Math.PI / 2 + GAP / 2;
const STEP = (Math.PI * 2 - GAP) / (N - 1);

const at = (r: number, i: number) => {
  const a = START + i * STEP;
  return { x: Number((200 + Math.cos(a) * r).toFixed(2)), y: Number((200 + Math.sin(a) * r).toFixed(2)), cos: Math.cos(a) };
};

/** Posição da etapa em % da caixa, para pendurar o nome dela. */
export function paradaEm(i: number, r = 136) {
  const p = at(r, i);
  return { left: p.x / 4, top: p.y / 4, lado: p.cos > 0.15 ? "direita" : p.cos < -0.15 ? "esquerda" : "centro" } as const;
}

const R = 136;
const a0 = at(R, 0);
const a7 = at(R, 7);
const RING = `M${a0.x} ${a0.y} A${R} ${R} 0 1 1 ${a7.x} ${a7.y}`;
const BACK = `M${a7.x} ${a7.y} A${R} ${R} 0 0 1 ${a0.x} ${a0.y}`;

/** `on`: última etapa alcançada (0 a 7). -1 = pista vazia; 8 = volta completa. */
export function Roda({ on, className, children }: { on: number; className?: string; children?: ReactNode }) {
  const reach = Math.max(0, Math.min(on, 7)) / 7;
  const ease: CSSProperties = { transition: "stroke-dashoffset 480ms cubic-bezier(.3,.7,.2,1), opacity 300ms" };
  return (
    <div className={cn("relative aspect-square", className)}>
      <svg viewBox="0 0 400 400" aria-hidden fill="none" className="size-full overflow-visible">
        <path d={BACK} stroke="var(--color-accent)" strokeWidth={5} strokeDasharray="10 9" opacity={on >= 7 ? 1 : 0.45} style={ease} />
        <path d={RING} stroke="var(--color-base-300)" strokeWidth={24} />
        <path d={RING} pathLength={1} stroke="var(--stage-pista)" strokeWidth={24} strokeDasharray="1 1" strokeDashoffset={1 - reach} opacity={on < 0 ? 0 : 1} style={ease} />
        <path d={RING} stroke="var(--color-base-100)" strokeWidth={3} strokeDasharray="15 13" />
        {Array.from({ length: N }, (_, i) => {
          const p = at(R, i);
          const s = i === on ? 42 : 30;
          const h = s / 2;
          const c = s / 3;
          return (
            <path
              key={i}
              d={`M${p.x - h + c} ${p.y - h} H${p.x + h} V${p.y + h - c} Q${p.x + h} ${p.y + h} ${p.x + h - c} ${p.y + h} H${p.x - h} V${p.y - h + c} Q${p.x - h} ${p.y - h} ${p.x - h + c} ${p.y - h}Z`}
              fill={i <= on ? "var(--color-primary)" : "var(--color-base-100)"}
              stroke="var(--stage-pista)"
              strokeWidth={5}
              style={{ transition: "fill 250ms" }}
            />
          );
        })}
      </svg>
      {children}
    </div>
  );
}
