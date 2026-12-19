"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, requireUuid } from "@/features/stagebook/lib/validation";
import { isResourceKind } from "../shared/resources";
import {
  addToProjectIn,
  createProjectIn,
  deleteProjectIn,
  setProjectMemberIn,
  updateProjectIn,
  type ProjectInput,
  type ProjectPatch,
} from "./lib/projects.server";

const PATH = "/dashboard/engrena";

export async function createProject(input: ProjectInput): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    const project = await createProjectIn(scope, input);
    revalidatePath(PATH, "layout");
    return { id: project.id };
  });
}

export async function updateProject(id: string, patch: ProjectPatch): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await updateProjectIn(scope, requireUuid(id, "projeto"), patch);
    revalidatePath(PATH, "layout");
  });
}

export async function deleteProject(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await deleteProjectIn(scope, requireUuid(id, "projeto"));
    revalidatePath(PATH, "layout");
  });
}

export async function setProjectMember(projectId: string, userId: string, role: "responsavel" | "participante" | null): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    if (typeof userId !== "string" || !userId || userId.length > 120) throw new ValidationError("Pessoa inválida.");
    await setProjectMemberIn(scope, requireUuid(projectId, "projeto"), userId, role);
    revalidatePath(PATH, "layout");
  });
}

export async function addResourceToProject(projectId: string, kind: string, resourceId: string): Promise<ActionResult> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    if (!isResourceKind(kind) || kind === "project") throw new ValidationError("Tipo de recurso inválido.");
    await addToProjectIn(scope, requireUuid(projectId, "projeto"), kind, requireUuid(resourceId, "recurso"));
    revalidatePath(PATH, "layout");
  });
}
