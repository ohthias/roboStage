import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { toolButton } from "@/components/kit";
import { ToolHeader } from "@/components/kit/ToolPage";
import { getMilestoneAccess, listMilestones } from "@/features/stagebook/actions/milestones";
import { GoalPanel } from "@/features/stagebook/components/labels/goal-panel";
import { DueBadge } from "@/features/stagebook/components/labels/goal-progress";
import { LabelItems } from "@/features/stagebook/components/labels/label-items";
import { itemsWithMilestone } from "@/features/stagebook/lib/label-items.server";
import { cardsByMilestone } from "@/features/stagebook/lib/labels-core";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { dueDay, formatDay } from "@/lib/day";

export const metadata = { title: "Meta" };

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const goal = (await listMilestones()).find((m) => m.id === id);
  if (!goal) notFound();
  const [items, { canManage }, cards] = await Promise.all([itemsWithMilestone(await resolveStagebookScope(), goal.id), getMilestoneAccess(), cardsByMilestone([goal.id])]);
  const due = goal.dueAt && dueDay(goal.dueAt);
  return (
    <PageShell>
      <ToolHeader
        title={goal.name}
        description={goal.description}
        actions={
          <>
            <Link href="/dashboard/labels?aba=metas" className={toolButton({})}>
              Todas as metas
            </Link>
            <Link href={`/dashboard/calendar?${due ? `date=${due}&` : ""}meta=${goal.id}`} className={toolButton({})}>
              <CalendarDays size={15} aria-hidden /> Ver no calendário
            </Link>
          </>
        }
      >
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <DueBadge milestone={goal} />
          {due && <span>{formatDay(due, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>}
        </p>
      </ToolHeader>
      <GoalPanel key={goal.completedAt ?? "aberta"} goal={goal} cards={cards.get(goal.id) ?? { done: 0, total: 0 }} canManage={canManage} />
      <LabelItems items={items} empty="Nada está ligado a esta meta ainda. Abra um card, uma página, um teste ou um evento e escolha a meta nele." />
    </PageShell>
  );
}
