"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, requireUuid } from "@/features/stagebook/lib/validation";
import { createLink } from "../connections/lib/links.server";
import { isResourceKind } from "../shared/resources";
import { createCycleIn, deleteCycleIn, updateCycleIn, type CycleInput } from "./lib/cycles.server";

const PATH = "/dashboard/engrena/ciclos";

export async function createCycle(input: CycleInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const row = await createCycleIn(await resolveStagebookScope(), input);
    revalidatePath(PATH, "layout");
    return { id: row.id };
  });
}

export async function updateCycle(id: string, input: CycleInput): Promise<ActionResult> {
  return runAction(async () => {
    await updateCycleIn(await resolveStagebookScope(), requireUuid(id, "ciclo"), input);
    revalidatePath(PATH, "layout");
  });
}

export async function deleteCycle(id: string): Promise<ActionResult> {
  return runAction(async () => {
    await deleteCycleIn(await resolveStagebookScope(), requireUuid(id, "ciclo"));
    revalidatePath(PATH, "layout");
  });
}

/** Põe um recurso existente no ciclo (sem copiar). */
export async function addToCycle(cycleId: string, kind: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!isResourceKind(kind) || kind === "cycle" || kind === "project") throw new ValidationError("Tipo de recurso inválido.");
    const scope = await resolveStagebookScope();
    await createLink(scope, { sourceKind: "cycle", sourceId: requireUuid(cycleId, "ciclo"), targetKind: kind, targetId: requireUuid(id), relation: "contem" });
    revalidatePath(PATH, "layout");
  });
}
