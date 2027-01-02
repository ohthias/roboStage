"use client";

import { cn } from "@robostage/stageui/lib";
import { ToolBadge } from "@robostage/stageui/tool/Tool";
import { dueIn, formatDue } from "@/lib/day";
import type { MilestoneDTO } from "@/features/stagebook/types/labels";

/** Prazo da meta em palavras. Vence no fim do dia, não à meia-noite de véspera. */
export function DueBadge({ milestone }: { milestone: Pick<MilestoneDTO, "dueAt" | "completedAt"> }) {
  if (milestone.completedAt) return <ToolBadge tone="success">Concluída</ToolBadge>;
  if (!milestone.dueAt) return <ToolBadge>Sem prazo</ToolBadge>;
  const d = dueIn(milestone.dueAt);
  if (d < 0) return <ToolBadge className="bg-error/10 text-error">Atrasada {d === -1 ? "1 dia" : `${-d} dias`}</ToolBadge>;
  if (d <= 7) return <ToolBadge tone="warning">{d === 0 ? "Vence hoje" : d === 1 ? "Vence amanhã" : `Vence em ${d} dias`}</ToolBadge>;
  return <ToolBadge>{formatDue(milestone.dueAt)}</ToolBadge>;
}

/** Critérios e tarefas cumpridos, em barra e em número. */
export function GoalMeter({ done, total, color, className }: { done: number; total: number; color: string; className?: string }) {
  if (!total) return <p className={cn("text-[13px] text-base-content/75", className)}>Sem critérios nem tarefas para medir.</p>;
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div role="meter" aria-label="Progresso da meta" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-valuetext={`${done} de ${total}`} className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-base-300">
        <div className="h-full rounded-full" style={{ width: `${(done / total) * 100}%`, backgroundColor: done === total ? "var(--color-success)" : color }} />
      </div>
      <span className="shrink-0 text-[13px] font-medium tabular-nums">
        {done} de {total}
      </span>
    </div>
  );
}
