"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChartSpline } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolSpinner } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { createBoardFromTest } from "../actions/integrations";

/** Na página de um teste: abre um quadro novo com o gráfico dele, já ligado aos números. */
export function ChartInThinkLab({ testId, disabled }: { testId: string; disabled?: boolean }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, start] = useTransition();
  return (
    <ToolButton
      icon={pending ? <ToolSpinner size="xs" /> : <ChartSpline />}
      disabled={disabled || pending}
      title={disabled ? "Registre uma execução para ter o que desenhar" : "Gráfico editável para slides, páginas e portfólio"}
      onClick={() =>
        start(async () => {
          const r = await createBoardFromTest(testId);
          if (r.ok) router.push(`/dashboard/thinklab/${r.data.id}`);
          else addToast(r.error, "error");
        })
      }
    >
      ThinkLab
    </ToolButton>
  );
}
