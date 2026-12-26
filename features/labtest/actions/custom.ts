"use server";

// Modo Personalizado: testes do espaço de trabalho cujos parâmetros podem ser
// copiados para um teste novo (Personalizado e testes prontos do CalibraBot).

import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import { desc } from "drizzle-orm";
import { db } from "@/db/client";
import { tests } from "@/db/schema/labtest";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import { runAction } from "@/lib/action-result";
import { draftFromConfig, type CustomDraftParam } from "@/features/labtest/lib/custom-templates";

export interface CustomParamSource {
  id: string;
  name: string;
  mode: string;
  params: CustomDraftParam[];
}

async function customSourcesRecord(): Promise<CustomParamSource[]> {
  const scope = await resolveToolScope("labtest");
  const rows = await db
    .select({ id: tests.id, name: tests.name, mode: tests.mode, config: tests.config })
    .from(tests)
    .where(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }))
    .orderBy(desc(tests.createdAt))
    .limit(200);
  return rows.flatMap((row) => {
    if (row.mode === "runs") return [];
    const params = draftFromConfig(row.config);
    return params.length ? [{ id: row.id, name: row.name, mode: row.mode, params }] : [];
  });
}

export async function listCustomParamSources() {
  return runAction(() => customSourcesRecord());
}
