"use server";

import { limitAction } from "@/lib/security/limits";
import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError, requireUuid } from "@/features/stagebook/lib/validation";
import { assetUrl, confirmAssetUpload, deleteAssetIn, prepareAssetUpload, updateAssetIn, type ConfirmAssetInput } from "./lib/assets.server";
import type { AssetSource } from "./lib/asset-core";

const PATH = "/dashboard/engrena/acervo";

export async function requestAssetUpload(input: { fileName: string; size: number }): Promise<ActionResult<{ key: string; uploadUrl: string }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    await limitAction("upload", scope.userId);
    return prepareAssetUpload(scope, input);
  });
}

export async function finishAssetUpload(input: ConfirmAssetInput): Promise<ActionResult<{ id: string; reused: boolean }>> {
  return runAction(async () => {
    const scope = await resolveStagebookScope();
    if (input.projectId) requireUuid(input.projectId, "projeto");
    const { asset, reused } = await confirmAssetUpload(scope, input);
    revalidatePath(PATH);
    return { id: asset.id, reused };
  });
}

export async function updateAsset(
  id: string,
  patch: { title?: string; description?: string; season?: string; category?: string },
): Promise<ActionResult> {
  return runAction(async () => {
    await updateAssetIn(await resolveStagebookScope(), requireUuid(id, "arquivo"), patch);
    revalidatePath(PATH);
  });
}

export async function deleteAsset(id: string): Promise<ActionResult> {
  return runAction(async () => {
    await deleteAssetIn(await resolveStagebookScope(), requireUuid(id, "arquivo"));
    revalidatePath(PATH);
  });
}

const SOURCES: AssetSource[] = ["acervo", "quickbrick-photo", "studio"];

export async function getAssetUrl(source: string, id: string): Promise<ActionResult<{ url: string; fileName: string; contentType: string }>> {
  return runAction(async () => {
    if (!SOURCES.includes(source as AssetSource)) throw new ValidationError("Origem inválida.");
    return assetUrl(await resolveStagebookScope(), source as AssetSource, requireUuid(id, "arquivo"));
  });
}
