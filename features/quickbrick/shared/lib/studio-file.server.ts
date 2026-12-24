import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { quickbrickNotebooks } from "@/db/schema";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import { requireUuid, ValidationError } from "@/features/stagebook/lib/validation";

/** Arquivo .io de um caderno do espaço ativo da pessoa logada. */
export async function getStudioFileForViewer(notebookId: string): Promise<{ key: string }> {
  requireUuid(notebookId, "caderno");
  const scope = await resolveStagebookScope();
  const [row] = await db
    .select({ key: quickbrickNotebooks.studioKey })
    .from(quickbrickNotebooks)
    .where(
      and(
        eq(quickbrickNotebooks.id, notebookId),
        creatorScopeWhere(scope, { userId: quickbrickNotebooks.userId, teamId: quickbrickNotebooks.teamId }),
      ),
    )
    .limit(1);
  if (!row?.key) throw new ValidationError("Nenhum arquivo do Studio enviado.");
  return { key: row.key };
}
