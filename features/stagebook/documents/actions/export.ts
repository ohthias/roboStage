"use server";

import { limitAction } from "@/lib/security/limits";
import { and, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { documents } from "@/db/schema";
import { runAction } from "@/lib/action-result";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { checkExport } from "@/features/trust/lib/integrity.server";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { liveDocumentWhere } from "../lib/history-core";

/** Limite por exportação (cada página carrega o conteúdo inteiro). */
const EXPORT_MAX_PAGES = 150;

export type ExportedDocument = {
  id: string;
  title: string;
  icon: string | null;
  description: string | null;
  properties: Record<string, unknown>;
  content: Record<string, unknown> | null;
};

/**
 * Conteúdo de várias páginas para exportar em grupo. Só páginas vivas do
 * espaço de quem pede; ids de outro espaço ou na lixeira são ignorados.
 */
export async function getDocumentsForExport(ids: string[]) {
  return runAction(async () => {
    const clean = Array.isArray(ids) ? [...new Set(ids.slice(0, 1000).filter((id) => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))] : [];
    if (clean.length === 0) return [] as ExportedDocument[];
    if (clean.length > EXPORT_MAX_PAGES) {
      throw new ValidationError(`Exporte até ${EXPORT_MAX_PAGES} páginas por vez.`);
    }
    const scope = await resolveStagebookScope();
    await limitAction("bulkExport", scope.userId);
    const rows = await db
      .select({
        id: documents.id,
        title: documents.title,
        icon: documents.icon,
        description: documents.description,
        properties: documents.properties,
        content: documents.content,
      })
      .from(documents)
      .where(and(inArray(documents.id, clean), liveDocumentWhere(scope)));
    if (rows.length) {
      await recordAccountEvent(scope.userId, "exported", { count: rows.length });
      await checkExport(scope.userId);
    }
    return rows.map((r) => ({
      ...r,
      properties: (r.properties ?? {}) as Record<string, unknown>,
      content: (r.content ?? null) as Record<string, unknown> | null,
    })) satisfies ExportedDocument[];
  });
}
