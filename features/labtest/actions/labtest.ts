"use server";

import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import {
  resolveStagebookScope,
} from "@/features/stagebook/lib/scope";
import { creatorScopeWhere, scopeWhere } from "@/features/stagebook/lib/permissions";
import { and, desc, eq, lte, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { folders } from "@/db/schema/notebook";
import { tests, testExecutions, testVersions } from "@/db/schema/labtest";
import {
  normalizeStatus,
  TEST_REOPEN_DELAY_MS,
} from "@/features/labtest/lib/catalog";
import { createTestExecution as createTestExecutionAction } from "./create";
import { ValidationError, isUuid } from "@/features/stagebook/lib/validation";
import { checkReopen } from "@/features/trust/lib/integrity.server";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { runAction } from "@/lib/action-result";
import type { FolderOption } from "@/features/stagebook/types/folders";
import { loadLabTestViewData } from "@/features/labtest/lib/view-data.server";
import { applyPlan, type PlanDraft } from "@/features/labtest/lib/edit-plan";

export async function createTestExecution(input: {
  testId: string;
  notes?: string;
  results?: Record<string, unknown>;
  /** Operador da rodada (equipe): por padrão, quem lança. */
  operatorId?: string | null;
}) {
  return createTestExecutionAction(input);
}


export async function getLabTestViewData(testId: string) {
  return runAction(async () => loadLabTestViewData(await resolveToolScope("labtest"), testId));
}

// ---------------------------------------------------------------------------
// Edição dos dados do teste (/dashboard/labtest/[id]/edit): nome, descrição e
// pasta. Tags e marco são salvos pelas actions universais de etiquetas.
// ---------------------------------------------------------------------------

function assertTestId(testId: unknown) {
  if (!isUuid(testId)) throw new ValidationError("Teste não encontrado ou sem permissão.");
}

/** Pastas do scope atual, com o caminho completo ("Pai / Filho") e em ordem. */
async function listFolderOptions(
  scope: Awaited<ReturnType<typeof resolveStagebookScope>>,
): Promise<FolderOption[]> {
  const rows = await db
    .select({
      id: folders.id,
      parentId: folders.parentId,
      name: folders.name,
      icon: folders.icon,
      color: folders.color,
      position: folders.position,
    })
    .from(folders)
    .where(scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId }))
    .orderBy(folders.position, folders.name);

  const ids = new Set(rows.map((row) => row.id));
  const byParent = new Map<string | null, typeof rows>();
  for (const row of rows) {
    const key = row.parentId && ids.has(row.parentId) ? row.parentId : null;
    const siblings = byParent.get(key);
    if (siblings) siblings.push(row);
    else byParent.set(key, [row]);
  }

  const out: FolderOption[] = [];
  const walk = (parent: string | null, prefix: string, depth: number) => {
    if (depth > 20) return; // proteção contra ciclos
    for (const row of byParent.get(parent) ?? []) {
      const label = prefix ? `${prefix} / ${row.name}` : row.name;
      out.push({ id: row.id, label, color: row.color, icon: row.icon });
      walk(row.id, label, depth + 1);
    }
  };
  walk(null, "", 0);
  return out;
}

export async function getTestEditData(testId: string) {
  if (!isUuid(testId)) return null;
  const scope = await resolveToolScope("labtest");

  const [test] = await db
    .select({
      id: tests.id,
      name: tests.name,
      description: tests.description,
      folderId: tests.folderId,
      mode: tests.mode,
      season: tests.season,
      status: tests.status,
      completedAt: tests.completedAt,
      reopenedAt: tests.reopenedAt,
      config: tests.config,
      createdAt: tests.createdAt,
      updatedAt: tests.updatedAt,
    })
    .from(tests)
    .where(
      and(eq(tests.id, testId), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })),
    )
    .limit(1);

  if (!test) return null;

  const scopeOfTests = creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
  const [folderOptions, [executionStats], [lastExecution], [versionStats], siblings] = await Promise.all([
    listFolderOptions(scope),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(testExecutions)
      .where(eq(testExecutions.testId, testId)),
    db
      .select({ at: testExecutions.createdAt })
      .from(testExecutions)
      .where(eq(testExecutions.testId, testId))
      .orderBy(desc(testExecutions.createdAt))
      .limit(1),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(testVersions)
      .where(eq(testVersions.testId, testId)),
    // Nomes dos outros testes do espaço, para avisar de nome repetido.
    db
      .select({ name: tests.name })
      .from(tests)
      .where(and(ne(tests.id, testId), scopeOfTests))
      .limit(500),
  ]);

  return {
    test: {
      ...test,
      createdAt: test.createdAt.toISOString(),
      updatedAt: test.updatedAt.toISOString(),
    },
    folders: folderOptions,
    stats: {
      executions: Number(executionStats?.total ?? 0),
      lastExecutionAt: lastExecution?.at ? lastExecution.at.toISOString() : null,
      versions: Number(versionStats?.total ?? 0),
    },
    otherNames: siblings.map((s) => s.name),
  };
}

/**
 * Metas, objetivo e condições. Só mudam a leitura do resultado: as execuções
 * gravadas continuam iguais. O resto do `config` não é tocado.
 */
export async function updateTestPlan(testId: string, draft: PlanDraft) {
  return runAction(async () => {
    assertTestId(testId);
    const scope = await resolveToolScope("labtest");
    const whereScope = creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });

    const [existing] = await db
      .select({ mode: tests.mode, config: tests.config, status: tests.status })
      .from(tests)
      .where(and(eq(tests.id, testId), whereScope))
      .limit(1);
    if (!existing) throw new ValidationError("Teste não encontrado ou sem permissão para editá-lo.");
    if (normalizeStatus(existing.status) === "cancelado") {
      throw new ValidationError("Um teste cancelado não pode ter as metas alteradas.");
    }

    let config: Record<string, unknown>;
    try {
      config = applyPlan(existing.mode, existing.config, draft ?? {});
    } catch (error) {
      throw new ValidationError(error instanceof Error ? error.message : "Metas inválidas.");
    }

    // Só grava se o config não mudou desde a leitura (duas abas abertas).
    const [updated] = await db
      .update(tests)
      .set({ config, updatedAt: new Date() })
      .where(and(eq(tests.id, testId), sql`${tests.config} = ${JSON.stringify(existing.config)}::jsonb`, whereScope))
      .returning({ id: tests.id });
    if (!updated) {
      throw new ValidationError("O teste mudou enquanto você editava. Atualize a página e tente de novo.");
    }

    revalidatePath(`/dashboard/labtest/${testId}`);
    revalidatePath(`/dashboard/labtest/${testId}/edit`);
    return { ok: true as const };
  });
}

export async function updateTestCompletion(
  testId: string,
  action: "complete" | "reopen",
  confirmationName?: string,
) {
  return runAction(async () => {
    if (action !== "complete" && action !== "reopen") {
      throw new ValidationError("Ação de estado inválida.");
    }
    assertTestId(testId);

    const scope = await resolveToolScope("labtest");
    const whereScope = creatorScopeWhere(scope, {
      userId: tests.userId,
      teamId: tests.teamId,
    });

    const [existing] = await db
      .select({
        id: tests.id,
        name: tests.name,
        status: tests.status,
        completedAt: tests.completedAt,
      })
      .from(tests)
      .where(and(eq(tests.id, testId), whereScope))
      .limit(1);

    if (!existing) throw new ValidationError("Teste não encontrado ou sem permissão.");
    if (normalizeStatus(existing.status) === "cancelado") {
      throw new ValidationError("Um teste cancelado não pode ter o estado alterado.");
    }

    const now = new Date();
    if (action === "complete") {
      if (normalizeStatus(existing.status) === "concluido") {
        throw new ValidationError("Este teste já está concluído.");
      }

      const [updated] = await db
        .update(tests)
        .set({ status: "concluido", completedAt: now, updatedAt: now })
        .where(
          and(
            eq(tests.id, testId),
            eq(tests.status, existing.status),
            whereScope,
          ),
        )
        .returning({
          status: tests.status,
          completedAt: tests.completedAt,
          reopenedAt: tests.reopenedAt,
        });

      if (!updated) throw new ValidationError("O estado do teste mudou. Atualize a página e tente novamente.");
      revalidatePath("/dashboard/labtest");
      revalidatePath(`/dashboard/labtest/${testId}`);
      return updated;
    }

    if (normalizeStatus(existing.status) !== "concluido" || !existing.completedAt) {
      throw new ValidationError("Somente testes concluídos podem ser reabertos.");
    }
    if (confirmationName?.trim() !== existing.name) {
      throw new ValidationError("Digite exatamente o nome do teste para confirmar a reabertura.");
    }

    const reopenAfter = new Date(now.getTime() - TEST_REOPEN_DELAY_MS);
    if (existing.completedAt > reopenAfter) {
      throw new ValidationError("O teste só pode ser reaberto após permanecer concluído por 2 dias.");
    }

    const [updated] = await db
      .update(tests)
      .set({ status: "reaberto", reopenedAt: now, updatedAt: now })
      .where(
        and(
          eq(tests.id, testId),
          eq(tests.status, existing.status),
          lte(tests.completedAt, reopenAfter),
          whereScope,
        ),
      )
      .returning({
        status: tests.status,
        completedAt: tests.completedAt,
        reopenedAt: tests.reopenedAt,
      });

    if (!updated) throw new ValidationError("O estado do teste mudou. Atualize a página e tente novamente.");
    await recordAccountEvent(scope.userId, "test_reopened", { name: existing.name, test: testId });
    await checkReopen(scope.userId, { id: testId, name: existing.name });
    revalidatePath("/dashboard/labtest");
    revalidatePath(`/dashboard/labtest/${testId}`);
    return updated;
  });
}

export async function updateTestDetails(
  testId: string,
  input: { name: string; description?: string | null; folderId?: string | null },
) {
  return runAction(async () => {
    assertTestId(testId);
    const scope = await resolveToolScope("labtest");

    const name = String(input.name ?? "").trim();
    const description = String(input.description ?? "").trim();
    const folderId = input.folderId || null;

    if (!name) throw new ValidationError("Informe um nome para o teste.");
    if (name.length > 100) throw new ValidationError("O nome deve ter no máximo 100 caracteres.");
    if (description.length > 200) {
      throw new ValidationError("A descrição deve ter no máximo 200 caracteres.");
    }

    if (folderId) {
      if (!isUuid(folderId)) throw new ValidationError("Pasta inválida ou sem permissão.");
      const [folder] = await db
        .select({ id: folders.id })
        .from(folders)
        .where(
          and(
            eq(folders.id, folderId),
            scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId }),
          ),
        )
        .limit(1);
      if (!folder) throw new ValidationError("Pasta inválida ou sem permissão.");
    }

    const [previous] = await db
      .select({ folderId: tests.folderId })
      .from(tests)
      .where(
        and(eq(tests.id, testId), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })),
      )
      .limit(1);

    if (!previous) throw new ValidationError("Teste não encontrado ou sem permissão para editá-lo.");

    const [updated] = await db
      .update(tests)
      .set({ name, description: description || null, folderId, updatedAt: new Date() })
      .where(
        and(eq(tests.id, testId), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })),
      )
      .returning({ id: tests.id, name: tests.name });

    if (!updated) throw new ValidationError("Teste não encontrado ou sem permissão para editá-lo.");

    revalidatePath("/dashboard/labtest");
    revalidatePath(`/dashboard/labtest/${testId}`);
    revalidatePath("/dashboard/folders", "layout");
    for (const id of [previous.folderId, folderId]) {
      if (id) revalidatePath(`/dashboard/folders/${id}`);
    }

    return updated;
  });
}
