import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { PersonalTransferButton } from "@/features/stagebook/components/transfer/personal-transfer-button";

import { createThinkLab, listThinkLabsByUserId } from "@/features/thinklab/actions/thinklab";
import { ThinkLabList, type ThinkLabListItem } from "@/features/thinklab/components/ThinkLabList";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { listMilestones } from "@/features/stagebook/actions/milestones";
import { PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { StickerTag } from "@robostage/stageui";

export default async function ThinkLabDashboard({
  searchParams,
}: {
  searchParams?: Promise<{ folderId?: string }>;
}) {
  const thinkLabs = await listThinkLabsByUserId();
  // Tags e milestones universais (mesmo catálogo de Kanban, StageBook, Calendário e LabTest).
  const [tagsByBoard, milestoneList] = await Promise.all([
    getResourcesTags("thinklab", thinkLabs.map((t) => t.id)),
    listMilestones(),
  ]);
  const milestoneById = new Map(milestoneList.map((m) => [m.id, m]));
  const selectedFolderId = (await searchParams)?.folderId ?? null;

  async function create() {
    "use server";

    const created = await createThinkLab("Novo ThinkLab", null, {}, selectedFolderId);
    redirect(`/dashboard/thinklab/${created.id}`);
  }

  const items: ThinkLabListItem[] = thinkLabs.map((t) => {
    const config = t.config as { elements?: ThinkLabListItem["elements"] } | null | undefined;
    return {
      id: t.id,
      name: t.name,
      description: t.description,
      elements: config?.elements ?? [],
      updatedAt: (t.updatedAt ?? t.createdAt)?.toISOString() ?? null,
      tags: tagsByBoard[t.id] ?? [],
      milestone: t.milestoneId ? (milestoneById.get(t.milestoneId) ?? null) : null,
    };
  });

  return (
    <PageShell>
      <PageHeader
        kicker="Ideias e projetos"
        title="Think"
        highlight="Lab"
        highlightTone="accent"
        description="Organize ideias, conecte conceitos e desenvolva soluções para seus projetos em um espaço visual."
        sticker="flower"
        stickerTone="primary"
        actions={
          <>
            <span title="Em desenvolvimento — esta ferramenta ainda não é a versão final.">
              <StickerTag tone="accent" className="mr-2 hidden sm:inline-flex">Beta</StickerTag>
            </span>
            <PersonalTransferButton kind="thinklab" />
            <form action={create}>
              <button type="submit" className={`${kit.btn} ${kit.sm} ${kit.primary} w-full rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm sm:w-auto`}>
                <Plus />
                Novo ThinkLab
              </button>
            </form>
          </>
        }
      />
      <ThinkLabList items={items} onCreate={create} />
    </PageShell>
  );
}
