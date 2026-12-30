"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, RotateCcw } from "lucide-react";
import { InlineAlert, ToolButton } from "@robostage/stageui";
import { setMilestoneCompleted, toggleMilestoneCriterion } from "@/features/stagebook/actions/milestones";
import { GoalCriteria } from "@/features/stagebook/components/goals/goal-ui";
import { resolveLabelColor } from "@/features/stagebook/lib/label-colors";
import type { MilestoneDTO } from "@/features/stagebook/types/labels";
import { GoalMeter } from "./goal-progress";

/** Progresso e critérios da meta. Marcar é de qualquer membro; concluir, da equipe técnica. */
export function GoalPanel({ goal, cards, canManage }: { goal: MilestoneDTO; cards: { done: number; total: number }; canManage: boolean }) {
  const router = useRouter();
  const [criteria, setCriteria] = useState(goal.criteria);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const done = criteria.filter((c) => c.done).length + cards.done;
  const total = criteria.length + cards.total;
  const ready = total > 0 && done === total && !goal.completedAt;
  const complete = (on: boolean) =>
    start(async () => {
      setError(null);
      const r = await setMilestoneCompleted(goal.id, on).catch(() => null);
      if (!r?.ok) setError(r?.error ?? "Sem conexão. Tente de novo.");
      else router.refresh();
    });
  return (
    <section aria-label="Progresso" className="max-w-2xl space-y-3">
      <GoalMeter done={done} total={total} color={resolveLabelColor(goal.color, goal.name)} />
      {criteria.length > 0 && <GoalCriteria criteria={goal.criteria} disabled={!!goal.completedAt} onToggle={(id, on) => toggleMilestoneCriterion(goal.id, id, on)} onError={setError} onChange={(m) => setCriteria(m.criteria)} />}
      {cards.total > 0 && (
        <p className="text-sm text-base-content/80">
          {cards.done} de {cards.total} {cards.total === 1 ? "tarefa concluída" : "tarefas concluídas"} no Kanban.
        </p>
      )}
      {error && <InlineAlert type="error">{error}</InlineAlert>}
      {canManage && (
        <p className="flex flex-wrap items-center gap-3">
          {ready && <span className="text-sm font-semibold">Tudo cumprido.</span>}
          <ToolButton variant={ready ? "primary" : "outline"} icon={goal.completedAt ? <RotateCcw /> : <Check />} disabled={busy} onClick={() => complete(!goal.completedAt)}>
            {goal.completedAt ? "Reabrir meta" : "Concluir meta"}
          </ToolButton>
        </p>
      )}
    </section>
  );
}
