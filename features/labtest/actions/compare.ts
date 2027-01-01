"use server";

// Dados da comparação de estratégias: só testes do mesmo espaço de trabalho
// (a mesma regra de escopo do resto do LabTest).

import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { testExecutions, tests } from "@/db/schema/labtest";
import { MISSIONS_CATALOG } from "@/lib/data/static-data";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import { ValidationError, isUuid } from "@/features/stagebook/lib/validation";
import { buildLabTestViewData } from "@/features/labtest/lib/view-data";
import { scoreEntries } from "@/features/labtest/lib/execution-score";
import type { FllMissionDefinition } from "@/features/labtest/lib/fll";
import { readProtocolConfig, resolveTestProtocol } from "@/features/labtest/protocols/runtime";
import { getProtocol } from "@/features/labtest/competitions/registry";
import { runAction } from "@/lib/action-result";
import { entryFacts, summarizeGroup, type GroupSummary } from "@/features/labtest/analytics/compare";

export interface ComparisonData {
  groups: (GroupSummary & { testNames: { id: string; name: string; protocol: string | null }[] })[];
  /** Testes da comparação que sumiram ou saíram do espaço. */
  missing: number;
}

/** Testes que podem entrar numa comparação (mesma competição/modalidade). */
async function listComparableRecords(competition: string, modality: string) {
  const scope = await resolveToolScope("labtest");
  const rows = await db
    .select({ id: tests.id, name: tests.name, mode: tests.mode, config: tests.config, createdAt: tests.createdAt })
    .from(tests)
    .where(and(eq(tests.mode, "runs"), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })))
    .orderBy(asc(tests.name));
  return rows.flatMap((row) => {
    const p = resolveTestProtocol(row);
    if (!p || p.compares || p.competition !== competition || p.modality !== modality) return [];
    return [{ id: row.id, name: row.name, protocol: p.name }];
  });
}

async function strategyComparisonRecord(testId: string): Promise<ComparisonData> {
  if (!isUuid(testId)) throw new ValidationError("Teste não encontrado ou sem permissão.");
  const scope = await resolveToolScope("labtest");
  const inScope = creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
  const [own] = await db.select().from(tests).where(and(eq(tests.id, testId), inScope)).limit(1);
  if (!own) throw new ValidationError("Teste não encontrado ou sem permissão.");
  const config = readProtocolConfig(own.config);
  const protocol = config ? getProtocol(config.protocol.id) : null;
  if (!config?.compare || !protocol?.compares) throw new ValidationError("Este teste não é uma comparação de estratégias.");

  const ids = [...new Set(config.compare.groups.flatMap((g) => g.testIds))];
  const testRows = ids.length ? await db.select().from(tests).where(and(inArray(tests.id, ids), inScope)) : [];
  const execRows = testRows.length
    ? await db.select().from(testExecutions).where(inArray(testExecutions.testId, testRows.map((t) => t.id)))
    : [];

  const facts = testRows.flatMap((test) => {
    const execs = execRows.filter((e) => e.testId === test.id).sort((a, b) => a.executionNumber - b.executionNumber);
    const view = buildLabTestViewData(test, execs);
    const missions = test.season ? ((MISSIONS_CATALOG[String(test.season)] ?? null) as FllMissionDefinition[] | null) : null;
    const scores = scoreEntries(view.test, view.fields, view.entries, missions);
    return view.entries.map((entry) => entryFacts(test.id, entry, scores.get(entry.id) ?? null));
  });

  const period = {
    from: typeof config.settings.de === "string" ? config.settings.de : null,
    to: typeof config.settings.ate === "string" ? config.settings.ate : null,
  };
  const byId = new Map(testRows.map((t) => [t.id, t]));
  return {
    missing: ids.filter((id) => !byId.has(id)).length,
    groups: config.compare.groups.map((g) => ({
      ...summarizeGroup(g, facts, period),
      testNames: g.testIds
        .map((id) => byId.get(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .map((t) => ({ id: t.id, name: t.name, protocol: resolveTestProtocol(t)?.name ?? null })),
    })),
  };
}

export async function listComparableTests(competition: string, modality: string) {
  return runAction(() => listComparableRecords(String(competition), String(modality)));
}

export async function getStrategyComparison(testId: string) {
  return runAction(() => strategyComparisonRecord(String(testId)));
}
