import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { toolButton } from "@/components/kit";
import { ToolFact, ToolHeader } from "@/components/kit/ToolPage";
import { listTags } from "@/features/stagebook/actions/tags";
import { LabelItems } from "@/features/stagebook/components/labels/label-items";
import { TagChip } from "@/features/stagebook/components/labels/tag-chip";
import { itemsWithTag } from "@/features/stagebook/lib/label-items.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata = { title: "Tag" };

export default async function TagPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A lista já vem só deste espaço: tag de outro não existe aqui.
  const tag = (await listTags()).find((t) => t.id === id);
  if (!tag) notFound();
  const items = await itemsWithTag(await resolveStagebookScope(), tag.id);
  return (
    <PageShell>
      <ToolHeader
        title={<TagChip tag={tag} size="md" className="!px-4 !py-1.5 !text-2xl !font-black" />}
        actions={
          <>
            <Link href="/dashboard/labels" className={toolButton({})}>
              Todas as tags
            </Link>
            <Link href={`/dashboard/calendar?tag=${tag.id}`} className={toolButton({})}>
              <CalendarDays size={15} aria-hidden /> Ver no calendário
            </Link>
          </>
        }
      >
        <ToolFact value={items.length} label={items.length === 1 ? "item com esta tag" : "itens com esta tag"} />
      </ToolHeader>
      <LabelItems items={items} empty="Nada leva esta tag ainda. Abra um card, uma página, um teste ou um evento e escolha a tag nele." />
    </PageShell>
  );
}
