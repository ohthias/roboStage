import { ToolFact, ToolHeader } from "@/components/kit/ToolPage";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listTagsWithUsage } from "@/features/stagebook/actions/tags";
import { listMilestonesWithUsage } from "@/features/stagebook/actions/milestones";
import { LabelsManager } from "@/features/stagebook/components/labels/labels-manager";
import { PageShell } from "@robostage/stageui/platform/PageHeader";

export default async function LabelsPage() {
  const scope = await resolveStagebookScope();
  const [tags, milestones] = await Promise.all([listTagsWithUsage(), listMilestonesWithUsage()]);

  // Em equipes, excluir/mesclar fica com owner e mentor (mesma regra das actions).
  const canDelete = scope.type === "personal" || scope.role === "owner" || scope.role === "mentor";

  const openMilestones = milestones.filter((m) => !m.completedAt);
  const overdue = countOverdue(openMilestones);
  const unusedTags = tags.filter((t) => t.total === 0).length;

  return (
    <PageShell>
      <ToolHeader
        title="Tags e metas"
        description="Um catálogo só para Kanban, Documentos, Calendário, ThinkLab, LabTest, QuickBrick e Diário. Tags dizem do que um item trata; metas dizem para onde ele leva."
      >
        <div className="flex flex-wrap gap-3">
          <ToolFact label={tags.length === 1 ? "tag" : "tags"} value={tags.length} />
          <ToolFact label={openMilestones.length === 1 ? "meta em andamento" : "metas em andamento"} value={openMilestones.length} />
          <ToolFact label={overdue === 1 ? "meta atrasada" : "metas atrasadas"} value={overdue} />
          <ToolFact label={unusedTags === 1 ? "tag sem uso" : "tags sem uso"} value={unusedTags} />
        </div>
      </ToolHeader>

      <LabelsManager initialTags={tags} initialMilestones={milestones} canDelete={canDelete} />
    </PageShell>
  );
}

/** Metas abertas com o prazo já vencido. */
function countOverdue(list: { dueAt: string | null }[]) {
  const now = Date.now();
  return list.filter((m) => m.dueAt && new Date(m.dueAt).getTime() < now).length;
}
