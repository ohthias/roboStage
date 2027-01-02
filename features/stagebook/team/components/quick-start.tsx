"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { createTrainingSession } from "@/features/stagebook/actions/training";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

const defaultTitle = () =>
  `Treino de ${new Date().toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "")}`;

/**
 * "Começar um treino": nome opcional + botão. Cria a sessão já em andamento
 * e abre a página dela (sem nome, usa "Treino de <dia da semana>").
 */
export function QuickStart({ teamId }: { teamId: string }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [title, setTitle] = useState("");
  const [isPending, startTransition] = useTransition();

  function start() {
    startTransition(async () => {
      const result = await createTrainingSession(teamId, {
        title: title.trim() || defaultTitle(),
        kind: "treino",
        startNow: true,
      });
      if (!result.ok) {
        addToast(result.error, "error", 5000);
        return;
      }
      if (result.data.warning) addToast(result.data.warning, "warning", 5000);
      router.push(`/dashboard/team/${teamId}/treinos/${result.data.id}`);
    });
  }

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start();
      }}
    >
      <ToolInput
        className="h-9 min-w-0 flex-1"
        placeholder="Nome do treino (opcional)"
        maxLength={100}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        aria-label="Nome do treino"
      />
      <ToolButton type="submit" variant="primary" className="h-9 gap-1.5 px-4" disabled={isPending}>
        {isPending ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
        Iniciar agora
      </ToolButton>
    </form>
  );
}
