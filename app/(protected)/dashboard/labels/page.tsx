import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listTagsWithUsage } from "@/features/stagebook/actions/tags";
import { listMilestonesWithUsage } from "@/features/stagebook/actions/milestones";
import { LabelsManager } from "@/features/stagebook/components/labels/labels-manager";
import { HeaderStat, PageHeader, PageShell } from "@/components/stage/platform/PageHeader";

export default async function LabelsPage() {
  const scope = await resolveStagebookScope();
  const [tags, milestones] = await Promise.all([listTagsWithUsage(), listMilestonesWithUsage()]);

  // Em equipes, excluir/mesclar fica com owner e mentor (mesma regra das actions).
  const canDelete = scope.type === "personal" || scope.role === "owner" || scope.role === "mentor";

  const openMilestones = milestones.filter((m) => !m.completedAt);
  const overdue = countOverdue(openMilestones);
  const unusedTags = tags.filter((t) => t.total === 0).length;

  return (
    <PageShell width="lg">
      <PageHeader
        kicker={scope.type === "personal" ? "Organizar · espaço pessoal" : "Organizar · equipe"}
        title="Tags &"
        highlight="metas"
        sticker="sparkle"
        description="Um catálogo só para Kanban, StageBook, Calendário, ThinkLab, LabTest, QuickBrick e Diário. Tags dizem do que um item trata; metas dizem para onde ele leva."
      >
        <div className="flex flex-wrap gap-3">
          <HeaderStat filled label={tags.length === 1 ? "tag" : "tags"} value={tags.length} />
          <HeaderStat label={openMilestones.length === 1 ? "meta em andamento" : "metas em andamento"} value={openMilestones.length} />
          <HeaderStat label={overdue === 1 ? "meta atrasada" : "metas atrasadas"} value={overdue} />
          <HeaderStat label={unusedTags === 1 ? "tag sem uso" : "tags sem uso"} value={unusedTags} />
        </div>
      </PageHeader>

      <LabelsManager initialTags={tags} initialMilestones={milestones} canDelete={canDelete} />
    </PageShell>
  );
}

/** Metas abertas com o prazo já vencido. */
function countOverdue(list: { dueAt: string | null }[]) {
  const now = Date.now();
  return list.filter((m) => m.dueAt && new Date(m.dueAt).getTime() < now).length;
}
