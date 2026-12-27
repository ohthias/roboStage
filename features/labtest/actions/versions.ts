"use server";

// ---------------------------------------------------------------------------
// Versões do experimento e conclusões de um teste. Mesmo escopo e regra de
// permissão do restante do LabTest (`creatorScopeWhere`): só quem enxerga o
// teste lê e escreve, e nada atravessa espaços de trabalho.
// ---------------------------------------------------------------------------

import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { testConclusions, testExecutions, testVersions, tests } from "@/db/schema/labtest";
import { StagebookAuthError, type StagebookScope } from "@/features/stagebook/lib/scope";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import { ValidationError, isUuid, requireUuid } from "@/features/stagebook/lib/validation";
import { runAction, type ActionResult } from "@/lib/action-result";
import {
  CONCLUSION_KINDS,
  parseVersionInput,
  type ConclusionKind,
  type TestConclusionDTO,
  type TestVersionDTO,
  type VersionInput,
} from "@/features/labtest/lib/versions";

async function ownedTest(scope: StagebookScope, testId: string) {
  if (!isUuid(testId)) throw new ValidationError("Teste não encontrado ou sem permissão.");
  const [test] = await db
    .select({ id: tests.id, status: tests.status })
    .from(tests)
    .where(and(eq(tests.id, testId), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })))
    .limit(1);
  if (!test) throw new ValidationError("Teste não encontrado ou sem permissão.");
  return test;
}

const toVersion = (row: typeof testVersions.$inferSelect, attempts: number): TestVersionDTO => ({
  id: row.id,
  number: row.number,
  name: row.name,
  description: row.description,
  hypothesis: row.hypothesis,
  changes: Array.isArray(row.changes) ? (row.changes as unknown[]).map(String) : [],
  references: Array.isArray(row.references)
    ? (row.references as { label?: unknown; url?: unknown }[]).map((r) => ({
        label: String(r?.label ?? ""),
        url: String(r?.url ?? ""),
      }))
    : [],
  createdAt: row.createdAt.toISOString(),
  attempts,
});

type Journal = { versions: TestVersionDTO[]; conclusions: TestConclusionDTO[] };

export async function getTestJournal(testId: string): Promise<ActionResult<Journal>> {
  return runAction(() => loadJournal(testId));
}

async function loadJournal(testId: string): Promise<Journal> {
  const scope = await resolveToolScope("labtest");
  await ownedTest(scope, testId);

  const [versionRows, counts, conclusionRows] = await Promise.all([
    db.select().from(testVersions).where(eq(testVersions.testId, testId)).orderBy(asc(testVersions.number)),
    db
      .select({ versionId: testExecutions.versionId, total: sql<number>`count(*)::int` })
      .from(testExecutions)
      .where(eq(testExecutions.testId, testId))
      .groupBy(testExecutions.versionId),
    db
      .select()
      .from(testConclusions)
      .where(eq(testConclusions.testId, testId))
      .orderBy(desc(testConclusions.createdAt)),
  ]);
  const countBy = new Map(counts.map((c) => [c.versionId, Number(c.total)]));

  return {
    versions: versionRows.map((row) => toVersion(row, countBy.get(row.id) ?? 0)),
    conclusions: conclusionRows.map((row) => ({
      id: row.id,
      kind: (CONCLUSION_KINDS.some((k) => k.value === row.kind) ? row.kind : "descoberta") as ConclusionKind,
      body: row.body,
      versionId: row.versionId,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/** Nova versão: vale para as próximas execuções; as antigas não mudam. */
export async function createTestVersion(testId: string, input: VersionInput) {
  return runAction(async () => {
    const scope = await resolveToolScope("labtest");
    await ownedTest(scope, testId);
    const data = parseVersionInput(input);

    for (let attempt = 1; ; attempt++) {
      try {
        const [created] = await db
          .insert(testVersions)
          .values({
            testId,
            ...data,
            number: sql<number>`(select coalesce(max(${testVersions.number}), 0) + 1 from ${testVersions} where ${testVersions.testId} = ${testId})`,
            createdBy: scope.userId,
          })
          .returning();
        revalidatePath(`/dashboard/labtest/${testId}`);
        return toVersion(created, 0);
      } catch (error) {
        const code = (error as { code?: unknown; cause?: { code?: unknown } })?.code ??
          (error as { cause?: { code?: unknown } })?.cause?.code;
        if (attempt >= 3 || code !== "23505") throw error;
      }
    }
  });
}

export async function createTestConclusion(
  testId: string,
  input: { kind: string; body: string; versionId?: string | null },
) {
  return runAction(async () => {
    const scope = await resolveToolScope("labtest");
    await ownedTest(scope, testId);
    const body = String(input.body ?? "").trim();
    if (!body) throw new ValidationError("Escreva a conclusão.");
    if (body.length > 1000) throw new ValidationError("A conclusão deve ter no máximo 1000 caracteres.");
    const kind = CONCLUSION_KINDS.find((k) => k.value === input.kind)?.value;
    if (!kind) throw new ValidationError("Tipo de conclusão inválido.");

    let versionId: string | null = null;
    if (input.versionId) {
      if (!isUuid(input.versionId)) throw new ValidationError("Versão inválida.");
      const [version] = await db
        .select({ id: testVersions.id })
        .from(testVersions)
        .where(and(eq(testVersions.id, input.versionId), eq(testVersions.testId, testId)))
        .limit(1);
      if (!version) throw new ValidationError("Versão inválida.");
      versionId = version.id;
    }

    const [created] = await db
      .insert(testConclusions)
      .values({ testId, kind, body, versionId, createdBy: scope.userId })
      .returning();
    revalidatePath(`/dashboard/labtest/${testId}`);
    return {
      id: created.id,
      kind: kind as ConclusionKind,
      body: created.body,
      versionId: created.versionId,
      createdAt: created.createdAt.toISOString(),
    } satisfies TestConclusionDTO;
  });
}

export async function deleteTestConclusion(testId: string, conclusionId: string) {
  return runAction(async () => {
    const scope = await resolveToolScope("labtest");
    await ownedTest(scope, testId);
    const target = and(eq(testConclusions.id, requireUuid(conclusionId, "Id da conclusão")), eq(testConclusions.testId, testId));
    const [existing] = await db.select({ createdBy: testConclusions.createdBy }).from(testConclusions).where(target).limit(1);
    if (!existing) return;
    // Mesma regra dos testes: na equipe, membros excluem só o que escreveram.
    if (scope.type === "team" && !canDeleteResource(scope.role, existing.createdBy, scope.userId)) {
      throw new StagebookAuthError("Só técnicos e mentores podem excluir conclusões de outras pessoas.");
    }
    await db.delete(testConclusions).where(target);
    revalidatePath(`/dashboard/labtest/${testId}`);
  });
}
