import type { CycleSummary } from "../lib/cycles.server";
import { ToolProgress } from "@/components/kit";

const DAY = 86_400_000;
const at = (d: string) => new Date(`${d}T12:00:00`).getTime();
const now = () => Date.now();

/** Tempo decorrido × tarefas concluídas, lado a lado (sem "velocidade"). */
export function CycleProgress({ cycle }: { cycle: Pick<CycleSummary, "startsOn" | "endsOn" | "cards" | "status"> }) {
  const total = Math.max(1, Math.round((at(cycle.endsOn) - at(cycle.startsOn)) / DAY) + 1);
  const elapsed = Math.min(total, Math.max(0, Math.round((now() - at(cycle.startsOn)) / DAY) + 1));
  const timePct = cycle.status === "concluido" ? 100 : Math.round((elapsed / total) * 100);
  const taskPct = cycle.cards.total ? Math.round((cycle.cards.done / cycle.cards.total) * 100) : null;
  const left = total - elapsed;
  return (
    <div className="grid gap-1.5 text-xs">
      <div className="flex items-center gap-2">
        <span className="w-16 text-base-content/55">Tempo</span>
        <ToolProgress tone="info" className="h-1.5 flex-1" value={timePct} max={100} aria-label={`Tempo do ciclo: ${timePct}%`} />
        <span className="w-24 text-right text-base-content/55">{cycle.status === "concluido" ? "encerrado" : left > 0 ? `faltam ${left} ${left === 1 ? "dia" : "dias"}` : elapsed <= 0 ? "não começou" : "último dia"}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-16 text-base-content/55">Tarefas</span>
        <ToolProgress tone="success" className="h-1.5 flex-1" value={taskPct ?? 0} max={100} aria-label={`Tarefas concluídas: ${taskPct ?? 0}%`} />
        <span className="w-24 text-right text-base-content/55">{taskPct === null ? "sem tarefas" : `${cycle.cards.done}/${cycle.cards.total}`}</span>
      </div>
    </div>
  );
}
