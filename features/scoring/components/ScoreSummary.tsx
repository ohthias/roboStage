"use client";

import { RotateCcw } from "lucide-react";
import { ToolButton, cn } from "@/components/stage";
import { computeMissionBreakdown } from "@/features/scoring/lib/scores";

type Mission = Parameters<typeof computeMissionBreakdown>[0];
type MissionResponses = NonNullable<Parameters<typeof computeMissionBreakdown>[1]>;

/*
  Resumo da pontuação da FLL, no mesmo desenho do resumo do Pontuador da OBR
  (features/leagues/obr/score/components/Pontuador.tsx → Summary):
  painel escuro com o total, linhas pontilhadas por missão e "Zerar" no rodapé.
  No desktop fica numa coluna lateral grudada abaixo do cronômetro; no celular
  a página mostra a ScoreBar no rodapé.
*/

type Props = {
  missions: Mission[];
  responses: { [missionId: string]: MissionResponses };
  total: number;
  onReset: () => void;
};

export function missionAnchor(id: string) {
  return `missao-${id}`;
}

export default function ScoreSummary({ missions, responses, total, onReset }: Props) {
  const rows = missions
    .filter((m) => m.id !== "GP")
    .map((m) => ({ id: m.id, name: m.name, ...computeMissionBreakdown(m, responses[m.id]) }));
  const scored = rows.filter((r) => r.total > 0).length;

  return (
    <div className="stage-paper overflow-hidden rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--stage-shadow)]">
      <div className="stage-night stage-texture relative px-5 pb-5 pt-4">
        <p className="stage-kicker opacity-70">/ PONTUAÇÃO</p>
        <p className="stage-display mt-1 text-6xl leading-none text-accent tabular-nums" aria-live="polite">
          {total}
        </p>
        <p className="mt-2 text-xs opacity-75">
          Missões pontuadas{" "}
          <span className="font-mono font-bold">
            {scored}/{rows.length}
          </span>
        </p>
      </div>

      <dl className="max-h-[calc(100dvh-var(--stage-nav-h)-23rem)] min-h-40 divide-y divide-dashed divide-base-300 overflow-y-auto px-5 [scrollbar-width:thin]">
        {rows.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <dt className="min-w-0">
              <a
                href={`#${missionAnchor(row.id)}`}
                className="flex min-w-0 items-center gap-2 text-base-content/70 hover:text-base-content"
              >
                <span className="font-mono text-[11px] font-bold text-secondary">{row.id}</span>
                <span className="truncate">{row.name}</span>
              </a>
            </dt>
            <dd
              className={cn(
                "font-mono font-bold tabular-nums",
                row.gated ? "text-warning" : row.total === 0 && "text-base-content/35",
              )}
              title={row.gated ? "Missão zerada por uma condição não atendida" : undefined}
            >
              {row.total}
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex items-center justify-between gap-3 border-t border-base-300 bg-base-200/50 px-5 py-3">
        <p className="text-[11px] leading-4 text-base-content/55">Soma automática das missões marcadas.</p>
        <ToolButton icon={<RotateCcw />} variant="ghost" onClick={onReset}>
          Zerar
        </ToolButton>
      </div>
    </div>
  );
}
