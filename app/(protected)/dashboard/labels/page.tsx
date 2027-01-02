import { ToolFact, ToolHeader } from "@/components/kit/ToolPage";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { listMilestonesWithUsage } from "@/features/stagebook/actions/milestones";
import { listTagsWithUsage } from "@/features/stagebook/actions/tags";
import { LabelsManager } from "@/features/stagebook/components/labels/labels-manager";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { isLate } from "@/lib/day";

export const metadata = { title: "Tags e metas" };

export default async function LabelsPage({ searchParams }: { searchParams: Promise<{ aba?: string; nova?: string }> }) {
  const { aba, nova } = await searchParams;
  const scope = await resolveStagebookScope();
  const [tags, milestones] = await Promise.all([listTagsWithUsage(), listMilestonesWithUsage()]);

  // Em equipes, excluir/juntar fica com owner e mentor (mesma regra das actions).
  const canDelete = scope.type === "personal" || scope.role === "owner" || scope.role === "mentor";
  const open = milestones.filter((m) => !m.completedAt);
  const late = open.filter((m) => isLate(m.dueAt)).length;
  const tab = aba === "metas" ? "milestones" : "tags";

  return (
    <PageShell>
      <ToolHeader title="Tags e metas" description="Um catálogo só para todas as ferramentas. Mudou o nome ou a cor aqui, mudou em todas.">
        <ToolFact label={tags.length === 1 ? "tag" : "tags"} value={tags.length} />
        <ToolFact label={open.length === 1 ? "meta em andamento" : "metas em andamento"} value={open.length} />
        {late > 0 && <ToolFact tone="error" label={late === 1 ? "meta atrasada" : "metas atrasadas"} value={late} />}
      </ToolHeader>
      <LabelsManager key={`${tab}:${nova ?? ""}`} initialTab={tab} startCreating={nova === "1"} initialTags={tags} initialMilestones={milestones} canDelete={canDelete} />
    </PageShell>
  );
}
