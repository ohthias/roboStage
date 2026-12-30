import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { boardCards, testConclusions, testExecutions, testVersions, tests } from "@/db/schema";
import { connectionsOf } from "@/features/engrena/connections/lib/links.server";
import { creatorScopeWhere } from "@/features/stagebook/lib/permissions";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { scoreExecutions } from "@/features/stagebook/lib/training-core";
import { isUuid } from "@/features/stagebook/lib/validation";
import type { TestFacts } from "./thread";

export type FocusRun = { id: string; number: number; score: number | null; versionId: string | null; at: string };
export type FocusVersion = { id: string; number: number; name: string; changes: string[] };
export type FocusTest = TestFacts & { scored: FocusRun[]; versions: FocusVersion[]; mode: string };

/** Os testes do espaço, do usado por último ao mais antigo. */
export async function recentTests(scope: StagebookScope, limit = 6) {
  const lastRun = sql<string | null>`max(${testExecutions.createdAt})`;
  return db
    .select({ id: tests.id, name: tests.name, mode: tests.mode, lastRun, runs: sql<number>`count(${testExecutions.id})`.mapWith(Number) })
    .from(tests)
    .leftJoin(testExecutions, eq(testExecutions.testId, tests.id))
    .where(creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId }))
    .groupBy(tests.id)
    .orderBy(desc(sql`coalesce(max(${testExecutions.createdAt}), ${tests.updatedAt})`))
    .limit(limit);
}

/** Tudo o que a bancada mostra de um teste. `null` quando ele não é deste espaço. */
export async function loadFocusTest(scope: StagebookScope, testId: string): Promise<FocusTest | null> {
  if (!isUuid(testId)) return null;
  const [test] = await db
    .select({ id: tests.id, name: tests.name, mode: tests.mode })
    .from(tests)
    .where(and(eq(tests.id, testId), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })))
    .limit(1);
  if (!test) return null;
  const [rows, [{ total }], versions, [conclusion], links] = await Promise.all([
    db.select().from(testExecutions).where(eq(testExecutions.testId, testId)).orderBy(desc(testExecutions.executionNumber)).limit(150),
    db.select({ total: sql<number>`count(*)`.mapWith(Number) }).from(testExecutions).where(eq(testExecutions.testId, testId)),
    db.select().from(testVersions).where(eq(testVersions.testId, testId)).orderBy(testVersions.number),
    db.select({ body: testConclusions.body, kind: testConclusions.kind }).from(testConclusions).where(eq(testConclusions.testId, testId)).orderBy(desc(testConclusions.createdAt)).limit(1),
    connectionsOf(scope, "test", testId),
  ]);
  const scores = new Map((await scoreExecutions(rows)).map((s) => [s.id, s.score]));
  const task = links.find((l) => l.resource.kind === "card")?.resource ?? null;
  const page = links.find((l) => l.resource.kind === "document")?.resource ?? null;
  const [card] = task ? await db.select({ done: boardCards.completedAt }).from(boardCards).where(eq(boardCards.id, task.id)).limit(1) : [];
  const last = versions.at(-1) ?? null;
  return {
    ...test,
    runs: total,
    lastRun: rows[0]?.createdAt.toISOString() ?? null,
    version: last && { id: last.id, name: last.name, number: last.number },
    conclusion: conclusion ?? null,
    task: task && { title: task.title, href: task.href, done: !!card?.done },
    page: page && { title: page.title, href: page.href },
    scored: rows
      .map((r) => ({ id: r.id, number: r.executionNumber, score: scores.get(r.id) ?? null, versionId: r.versionId, at: r.createdAt.toISOString() }))
      .reverse(),
    versions: versions.map((v) => ({ id: v.id, number: v.number, name: v.name, changes: Array.isArray(v.changes) ? (v.changes as unknown[]).map(String) : [] })),
  };
}

/** O teste em foco: o pedido na URL ou o usado por último. */
export async function focusTest(scope: StagebookScope, wanted: string | null) {
  const others = await recentTests(scope);
  const id = wanted && isUuid(wanted) ? wanted : others[0]?.id;
  const focus = id ? ((await loadFocusTest(scope, id)) ?? (others[0] && id !== others[0].id ? await loadFocusTest(scope, others[0].id) : null)) : null;
  return { focus, others };
}
export type Focus = Awaited<ReturnType<typeof focusTest>>;

export type VersionStats = { id: string | null; label: string; number: number | null; changes: string[]; runs: FocusRun[]; mean: number; delta: number | null };

/** Execuções com placar, separadas pela versão em que rodaram. A diferença é contra a versão anterior com dados. */
export function byVersion(focus: Pick<FocusTest, "scored" | "versions">): VersionStats[] {
  const groups: { v: FocusVersion | null }[] = [{ v: null }, ...focus.versions.map((v) => ({ v }))];
  let before: number | null = null;
  return groups.flatMap(({ v }) => {
    const runs = focus.scored.filter((r) => r.score !== null && (r.versionId ?? null) === (v?.id ?? null));
    if (!runs.length) return [];
    const mean = runs.reduce((s, r) => s + r.score!, 0) / runs.length;
    const delta = before === null ? null : mean - before;
    before = mean;
    return [{ id: v?.id ?? null, label: v?.name ?? "Antes de registrar versões", number: v?.number ?? null, changes: v?.changes ?? [], runs, mean, delta }];
  });
}
