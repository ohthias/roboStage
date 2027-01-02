"use server";

import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireUuid } from "@/features/stagebook/lib/validation";
import { connectionsOf, type Connection } from "../connections/lib/links.server";
import { getBlock } from "./blocks.server";
import type { EngrenaBlock } from "./blocks";

/**
 * Dados dos blocos conectados do editor. Como as outras fontes dos embeds
 * (`useEmbedData`), lançam erro quando o item não está disponível.
 * `refId` = "tipo:id".
 */
export async function getEmbedEngrenaBlock(refId: string): Promise<EngrenaBlock> {
  const [kind, id] = String(refId).split(":");
  const block = await getBlock(await resolveStagebookScope(), kind, requireUuid(id));
  if (!block) throw new Error("Item indisponível neste espaço.");
  return block;
}

/** "Documentos relacionados": as conexões da Trama da página. */
export async function getEmbedRelated(documentId: string): Promise<{ connections: Connection[] }> {
  const scope = await resolveStagebookScope();
  return { connections: await connectionsOf(scope, "document", requireUuid(documentId)) };
}
