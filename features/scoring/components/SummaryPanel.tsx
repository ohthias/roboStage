"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { ToolButton, cn } from "@robostage/stageui";
import { missionAnchor } from "./MissionShell";

export type SummaryRow = { id: string; name: string; total: number | string; gated?: boolean };

/*
  Resumo da pontuação, no mesmo desenho do resumo do Pontuador da OBR: painel
  escuro com o total, linhas pontilhadas por missão e "Zerar" no rodapé.
  No desktop fica numa coluna lateral grudada abaixo do cronômetro; no celular
  a página mostra a ScoreBar no rodapé.
*/
export function SummaryPanel({ total, max, note, head, rows, footer, actions, onReset }: {
  total: number | string;
  max?: number;
  /** Linha abaixo do total ("Missões pontuadas 3/17"). */
  note?: ReactNode;
  /** Troca o total por outro conteúdo no painel escuro (placar de duas alianças). */
  head?: ReactNode;
  rows: SummaryRow[];
  footer: string;
  actions?: ReactNode;
  onReset: () => void;
}) {
  return (
    <div className="stage-paper overflow-hidden rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--stage-shadow)]">
      <div className="stage-night stage-texture relative px-5 pb-5 pt-4">
        <p className="stage-kicker opacity-70">/ PONTUAÇÃO</p>
        {head ?? (
          <p className="stage-display mt-1 text-6xl leading-none text-accent tabular-nums" aria-live="polite">
            {total}
            {max !== undefined && <span className="ml-2 font-mono text-sm font-bold not-italic text-white/75">de {max}</span>}
          </p>
        )}
        {note && <p className="mt-2 text-xs opacity-75">{note}</p>}
      </div>

      <dl className="max-h-[calc(100dvh-var(--stage-nav-h)-23rem)] min-h-40 divide-y divide-dashed divide-base-300 overflow-y-auto px-5 [scrollbar-width:thin]">
        {rows.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <dt className="min-w-0">
              <a href={`#${missionAnchor(row.id)}`} className="flex min-w-0 items-center gap-2 text-base-content/70 hover:text-base-content">
                <span className="font-mono text-[11px] font-bold text-secondary">{row.id}</span>
                <span className="truncate">{row.name}</span>
              </a>
            </dt>
            <dd
              className={cn("font-mono font-bold tabular-nums", row.gated ? "text-warning" : row.total === 0 && "text-base-content/35")}
              title={row.gated ? "Missão zerada por uma condição não atendida" : undefined}
            >
              {row.total}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center justify-between gap-3 border-t border-base-300 bg-base-200/50 px-5 py-3">
        <p className="text-[11px] leading-4 text-base-content/55">{footer}</p>
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          <ToolButton icon={<RotateCcw />} variant="ghost" onClick={onReset}>
            Zerar
          </ToolButton>
        </div>
      </div>
    </div>
  );
}
