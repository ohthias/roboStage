"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { switchStagebookScope } from "@/features/stagebook/actions/teams";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export function ActivateTeamButton({ teamId }: { teamId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function activate() {
    startTransition(async () => {
      await switchStagebookScope(teamId);
      router.refresh();
    });
  }

  return (
    <ToolButton
      type="button"
      variant="ghost" className="shrink-0 gap-1.5 text-info"
      onClick={activate}
      disabled={isPending}
    >
      <ArrowRightLeft size={14} />
      Usar esta equipe
    </ToolButton>
  );
}
