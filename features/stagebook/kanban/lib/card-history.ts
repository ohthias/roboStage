import "server-only";
import { describeError } from "@/lib/security/log";

import { db } from "@/db/client";
import { boardCardHistory } from "@/db/schema";

/**
 * Histórico de alterações de um card. Nunca derruba a ação principal: é
 * chamado depois da escrita e só loga erros.
 */
export async function logCardChange(input: {
  cardId: string;
  boardId: string;
  actorId: string | null;
  action: string;
  data?: Record<string, unknown>;
}) {
  try {
    await db.insert(boardCardHistory).values({ ...input, data: input.data ?? {} });
  } catch (error) {
    console.error("[kanban] falha ao registrar histórico do card:", describeError(error));
  }
}

export const HISTORY_TEXT: Record<string, string> = {
  created: "criou o card",
  updated: "editou",
  moved: "moveu para",
  completed: "concluiu",
  reopened: "reabriu",
  assigned: "atribuiu a",
  unassigned: "tirou a atribuição de",
  planning: "mudou o planejamento",
  subtask_added: "adicionou a subtarefa",
  subtask_done: "concluiu a subtarefa",
  subtask_reopened: "reabriu a subtarefa",
  subtask_removed: "removeu a subtarefa",
  dependency_added: "passou a depender de",
  dependency_removed: "deixou de depender de",
  recurred: "criou a próxima repetição",
  automation: "automação da coluna:",
};
