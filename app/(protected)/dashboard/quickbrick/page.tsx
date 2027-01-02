import Link from "next/link";
import { toolButton } from "@/components/kit";
import { Suspense } from "react";
import { SkeletonBlock } from "@robostage/stageui";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { NotebookShelf } from "@/features/quickbrick/notebook/components/NotebookShelf";
import { listNotebooks, listQuickbrickLeagues } from "@/features/quickbrick/shared/actions";
import { NotebookLead } from "@/features/bench/components/tool-leads";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { PersonalTransferButton } from "@/features/stagebook/components/transfer/personal-transfer-button";

export const metadata = { title: "QuickBrick Studio · RoboStage" };

export default async function QuickBrickStudioPage({ searchParams }: { searchParams: Promise<{ caderno?: string; novo?: string }> }) {
  const blocked = await unavailable("quickbrick");
  if (blocked) return blocked;

  const [notebooks, leagues, scope, { caderno, novo }] = await Promise.all([listNotebooks(), listQuickbrickLeagues(), resolveStagebookScope(), searchParams]);
  return (
    <NotebookShelf
      key={novo ?? ""}
      notebooks={notebooks}
      leagues={leagues}
      startCreating={novo === "1"}
      headerAction={
        <>
          <Link href="/dashboard/quickbrick/salas" className={toolButton()}>
            Salas da equipe
          </Link>
          <PersonalTransferButton kind="quickbrick" />
        </>
      }
      lead={
        <Suspense fallback={<SkeletonBlock className="h-56" />}>
          <NotebookLead scope={scope} notebooks={notebooks} wanted={caderno ?? null} />
        </Suspense>
      }
    />
  );
}
