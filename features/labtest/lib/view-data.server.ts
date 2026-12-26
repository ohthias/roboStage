import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { testExecutions, tests } from "@/db/schema/labtest";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { buildLabTestViewData } from "./view-data";

/** Dados de um teste do espaço, para a página do LabTest e para o gráfico dentro de documentos. */
export async function loadLabTestViewData(scope: StagebookScope, testId: string) {
  const test = await db.query.tests.findFirst({
    where: and(eq(tests.id, testId), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })),
  });
  if (!test) throw new ValidationError("Teste não encontrado.");

  const executionRows = await db
    .select()
    .from(testExecutions)
    .where(eq(testExecutions.testId, testId))
    .orderBy(testExecutions.executionNumber);
  return buildLabTestViewData(test, executionRows);
}
