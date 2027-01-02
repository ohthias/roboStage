"use server";

/**
 * QuickBrick Studio (OBR Resgate) × LabTest — leitura dos testes do espaço
 * atual para os diagramas do caderno. Só lê: nada no LabTest é alterado.
 * O escopo é o mesmo do LabTest (`creatorScopeWhere`): um caderno de equipe
 * enxerga os testes da equipe; o espaço pessoal, os testes pessoais.
 */

import { and, desc, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { testExecutions, tests } from "@/db/schema/labtest";
import { requireAccountCapability, resolveToolScope } from "@/features/account/lib/capabilities.server";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import { ValidationError, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import { getObrArena } from "@/features/labtest/lib/obr";
import { classifyTest, customFields, extractSync, feedsChallenges } from "./lib/labtest-extract";
import { MAX_LINKS, sanitizeMapping, type CustomMapping, type LabTestSummary, type SyncPayload } from "./lib/labtest-sync";

const testScope = async () => {
  // caderno do QuickBrick lendo testes do LabTest: precisa dos dois
  const scope = await resolveToolScope("quickbrick");
  await requireAccountCapability(scope.userId, "labtest");
  return creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
};

/** Testes da OBR Resgate (Competitivo e CalibraBot) e Personalizados do espaço atual. */
export async function listObrLabTests(): Promise<ActionResult<LabTestSummary[]>> {
  return runAction(async () => {
    const rows = await db
      .select({ id: tests.id, name: tests.name, mode: tests.mode, config: tests.config, updatedAt: tests.updatedAt })
      .from(tests)
      .where(and(await testScope(), inArray(tests.mode, ["runs", "calibrabot", "custom"])))
      .orderBy(desc(tests.updatedAt))
      .limit(300);

    const classified = rows.flatMap((r) => {
      const c = classifyTest(r);
      return c ? [{ row: r, c }] : [];
    });
    if (!classified.length) return [];

    const counts = await db
      .select({ id: testExecutions.testId, n: sql<number>`count(*)::int` })
      .from(testExecutions)
      .where(inArray(testExecutions.testId, classified.map((x) => x.row.id)))
      .groupBy(testExecutions.testId);
    const countOf = new Map(counts.map((r) => [r.id, r.n]));

    return classified.map(({ row, c }) => ({
      id: row.id,
      name: row.name,
      kind: c.kind,
      detail: c.detail,
      executions: countOf.get(row.id) ?? 0,
      updatedAt: new Date(row.updatedAt).toISOString(),
      ...(c.kind === "personalizado" ? { fields: customFields(row.config) } : {}),
      ...(c.kind === "rodada" ? { arena: getObrArena(row.config) } : {}),
      ...(feedsChallenges(c) ? {} : { noChallenge: true }),
    }));
  });
}

/**
 * Lê as execuções dos testes pedidos e devolve o que entra nos diagramas.
 * Testes que não existem mais (ou saíram do espaço) voltam em `missing`.
 */
export async function syncObrLabTests(
  requests: { testId: string; mapping?: CustomMapping | null }[],
): Promise<ActionResult<{ payloads: SyncPayload[]; missing: string[] }>> {
  return runAction(async () => {
    if (!Array.isArray(requests) || requests.length === 0) return { payloads: [], missing: [] };
    if (requests.length > MAX_LINKS) throw new ValidationError(`Vincule no máximo ${MAX_LINKS} testes por diagrama.`);
    const ids = requests.map((r) => requireUuid(r.testId, "teste"));

    const rows = await db
      .select({ id: tests.id, name: tests.name, mode: tests.mode, config: tests.config })
      .from(tests)
      .where(and(await testScope(), inArray(tests.id, ids)));
    const executions = rows.length
      ? await db
          .select({
            id: testExecutions.id,
            testId: testExecutions.testId,
            executionNumber: testExecutions.executionNumber,
            results: testExecutions.results,
            createdAt: testExecutions.createdAt,
          })
          .from(testExecutions)
          .where(inArray(testExecutions.testId, rows.map((r) => r.id)))
      : [];

    const byTest = new Map<string, typeof executions>();
    for (const e of executions) byTest.set(e.testId, [...(byTest.get(e.testId) ?? []), e]);

    const payloads: SyncPayload[] = [];
    const missing: string[] = [];
    for (const req of requests) {
      const row = rows.find((r) => r.id === req.testId);
      const payload = row && extractSync(row, byTest.get(row.id) ?? [], sanitizeMapping(req.mapping));
      if (payload) payloads.push(payload);
      else missing.push(req.testId);
    }
    return { payloads, missing };
  });
}
