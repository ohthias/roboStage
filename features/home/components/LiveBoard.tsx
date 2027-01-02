"use client";

import { useEffect, useRef, useState } from "react";
import { QrCode, Trophy, Tv } from "lucide-react";
import { FlipNumber, StatusBadge, cn, useInView, useReducedMotion } from "@robostage/stageui";

/* ------------------------------------------------------------------ */
/*  Telão de demonstração do ShowLive, vivo.                            */
/*                                                                      */
/*  É o que o produto faz: a mesa envia uma nota e o ranking reordena    */
/*  sozinho. A cada ~2,4 s uma equipe soma pontos ("+35" sobe ao lado),  */
/*  o número gira como placar (FlipNumber) e as linhas trocam de lugar   */
/*  deslizando. Quem assume a liderança ganha a faixa dourada.           */
/*                                                                      */
/*  · Só roda visível na tela e com a aba aberta.                        */
/*  · Menos movimento / data-motion="off": fica parado no estado inicial. */
/*  · É ilustração: aria-hidden (o texto ao lado explica o ShowLive).     */
/*  · Valores determinísticos no servidor; o sorteio só começa no cliente.*/
/* ------------------------------------------------------------------ */

export type BoardRow = { team: string; score: number; delta: number; tick: number };

export const INITIAL_ROWS: BoardRow[] = [
  { team: "Robôs do Cerrado", score: 412, delta: 0, tick: 0 },
  { team: "Mecatrônicos", score: 398, delta: 0, tick: 0 },
  { team: "Byte Bees", score: 365, delta: 0, tick: 0 },
  { team: "Equipe Ômega", score: 341, delta: 0, tick: 0 },
  { team: "LEGOlândia", score: 297, delta: 0, tick: 0 },
];

const ROW_H = 52; // px, altura de cada linha (posição absoluta para deslizar)
const STEPS = [15, 20, 25, 30, 35, 45];

export function LiveBoard({ className }: { className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>({ once: false });
  const reduce = useReducedMotion();
  const [rows, setRows] = useState<BoardRow[]>(INITIAL_ROWS);
  const [round, setRound] = useState(2);
  const tickRef = useRef(0);
  const rowsRef = useRef<BoardRow[]>(INITIAL_ROWS);

  useEffect(() => {
    if (!inView || reduce) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      tickRef.current += 1;
      const tick = tickRef.current;
      const prev = rowsRef.current;
      let next: BoardRow[];
      // Rodada nova quando o placar fica alto demais: volta ao começo.
      if (prev.some((r) => r.score > 640)) {
        next = INITIAL_ROWS.map((r) => ({ ...r, tick }));
        setRound((n) => n + 1);
      } else {
        // Quem está atrás pontua mais vezes: o ranking se mexe de verdade.
        const order = [...prev].sort((a, b) => b.score - a.score);
        const weights = prev.map((r) => 1 + order.indexOf(r) * 0.7);
        let pick = Math.random() * weights.reduce((a, b) => a + b, 0);
        let target = weights.length - 1;
        for (let i = 0; i < weights.length; i++) {
          pick -= weights[i];
          if (pick <= 0) {
            target = i;
            break;
          }
        }
        const gain = STEPS[Math.floor(Math.random() * STEPS.length)];
        next = prev.map((r, i) => (i === target ? { ...r, score: r.score + gain, delta: gain, tick } : r));
      }
      rowsRef.current = next;
      setRows(next);
    }, 2400);
    return () => window.clearInterval(id);
  }, [inView, reduce]);

  return (
    <div ref={ref} className={className}>
      <BoardView rows={rows} round={round} />
    </div>
  );
}

/** Só o desenho do telão. Quem muda as notas é o `LiveBoard` (sozinho) ou o `ShowliveDemo` (a pessoa). */
export function BoardView({ rows, round, className }: { rows: BoardRow[]; round: number; className?: string }) {
  // Ordem de exibição pelo placar; o DOM mantém a ordem original (sem remontar).
  const ranking = [...rows].sort((a, b) => b.score - a.score).map((r) => r.team);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "stage-night stage-noise overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] text-white shadow-[10px_10px_0_0_var(--color-primary)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2">
          <Tv size={16} className="text-white/60" />
          <span className="stage-kicker text-white/60">
            TELÃO · RODADA <span key={round} className="inline-block motion-safe:animate-[stage-pop_0.4s_var(--ease-stage)_both]">{round}</span>
          </span>
        </div>
        <StatusBadge status="live" />
      </div>

      <ol className="relative" style={{ height: rows.length * ROW_H }}>
        {rows.map((r) => {
          const pos = ranking.indexOf(r.team);
          const leader = pos === 0;
          return (
            <li
              key={r.team}
              className={cn(
                "absolute inset-x-0 top-0 flex items-center gap-4 border-b border-white/10 px-5 sm:px-6",
                "motion-safe:transition-[transform,background-color] motion-safe:duration-700 motion-safe:ease-[var(--ease-stage)]",
                leader && "bg-white/[0.07]",
              )}
              style={{ height: ROW_H, transform: `translateY(${pos * ROW_H}px)` }}
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-tl-lg rounded-br-lg font-mono text-sm font-bold transition-colors duration-500",
                  leader ? "bg-accent text-accent-content" : "bg-white/10 text-white/70",
                )}
              >
                {pos + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold">{r.team}</span>
              {leader && (
                <Trophy key={`${r.team}-lead`} size={16} className="shrink-0 text-accent motion-safe:animate-[stage-pop_0.45s_var(--ease-stage)_both]" />
              )}
              <span className="relative">
                {r.delta > 0 && (
                  <span
                    key={r.tick}
                    className="absolute -left-12 top-1/2 font-mono text-xs font-bold text-accent opacity-0 motion-safe:animate-[stage-board-delta_1.4s_var(--ease-out)_both]"
                  >
                    +{r.delta}
                  </span>
                )}
                <FlipNumber value={r.score} minDigits={3} className="stage-display w-16 justify-end text-2xl" />
              </span>
            </li>
          );
        })}
      </ol>

      <div className="flex items-center justify-end gap-1.5 px-5 py-4 font-mono text-xs text-white/50 sm:px-6">
        <QrCode size={14} /> showlive · MESA22
      </div>
    </div>
  );
}
