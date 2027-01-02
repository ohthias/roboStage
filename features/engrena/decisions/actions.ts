"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireUuid } from "@/features/stagebook/lib/validation";
import { createLink } from "../connections/lib/links.server";
import { isResourceKind } from "../shared/resources";
import { createDecisionIn, deleteDecisionIn, updateDecisionIn, type DecisionInput } from "./lib/decisions.server";

const PATH = "/dashboard/engrena/decisoes";

/**
 * Cria a decisão. `about` (opcional) liga a decisão ao recurso de onde ela
 * nasceu (teste, tarefa, página…) com a relação "decide" da Trama.
 */
export async function createDecision(input: DecisionInput & { about?: { kind: string; id: string } }): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const row = await createDecisionIn(scope, input);
    if (input.about && isResourceKind(input.about.kind)) {
      await createLink(scope, { sourceKind: "decision", sourceId: row.id, targetKind: input.about.kind, targetId: requireUuid(input.about.id), relation: "decide" });
    }
    revalidatePath(PATH, "layout");
    return { id: row.id };
  });
}

export async function updateDecision(id: string, input: DecisionInput): Promise<ActionResult> {
  return runAction(async () => {
    await updateDecisionIn(await resolveStagebookScope(), requireUuid(id, "decisão"), input);
    revalidatePath(PATH, "layout");
  });
}

export async function deleteDecision(id: string): Promise<ActionResult> {
  return runAction(async () => {
    await deleteDecisionIn(await resolveStagebookScope(), requireUuid(id, "decisão"));
    revalidatePath(PATH, "layout");
  });
}
