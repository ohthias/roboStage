import { ToolHeader } from "@/components/kit/ToolPage";
import { redirect } from "next/navigation";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { listMilestones } from "@/features/stagebook/actions/milestones";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { PersonalTransferButton } from "@/features/stagebook/components/transfer/personal-transfer-button";
import { createBoard, listThinkLabsByUserId } from "@/features/thinklab/actions/thinklab";
import { ThinkLabList, type ThinkLabListItem } from "@/features/thinklab/components/ThinkLabList";
import { previewBoard } from "@/features/thinklab/lib/board";
import { myLeagueKeys } from "@/features/thinklab/lib/my-leagues";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { unwrapAction } from "@/lib/action-result";

export default async function ThinkLabPage({ searchParams }: { searchParams?: Promise<{ folderId?: string; novo?: string }> }) {
  const { folderId, novo } = (await searchParams) ?? {};
  const [rows, milestones, leagues] = await Promise.all([listThinkLabsByUserId(), listMilestones(), resolveStagebookScope().then((s) => myLeagueKeys(s.userId))]);
  const tags = await getResourcesTags("thinklab", rows.map((r) => r.id));
  const milestoneById = new Map(milestones.map((m) => [m.id, m]));

  async function create(template: string | null) {
    "use server";
    const { id } = unwrapAction(await createBoard({ template, folderId }));
    redirect(`/dashboard/thinklab/${id}`);
  }

  const items: ThinkLabListItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    board: previewBoard(r.config),
    updatedAt: r.updatedAt.toISOString(),
    tags: tags[r.id] ?? [],
    milestone: r.milestoneId ? (milestoneById.get(r.milestoneId) ?? null) : null,
  }));

  return (
    <PageShell>
      <ToolHeader
        title="ThinkLab"
        description="Gráficos, diagramas e desenhos para o caderno, os slides e o dia a dia da equipe."
        actions={<PersonalTransferButton kind="thinklab" />}
      />
      <ThinkLabList items={items} leagues={leagues} onCreate={create} openTemplates={novo === "modelo"} />
    </PageShell>
  );
}
