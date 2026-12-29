import "server-only";

import { and, count, eq, gte, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { accountEvents, anatixFrames, integrityEvents, testExecutions } from "@/db/schema";
import { hit } from "@/features/quickscout/lib/server/rate-limit";
import { scoreExecutions } from "@/features/stagebook/lib/training-core";
import { describeError } from "@/lib/security/log";
import { sha256 } from "@/lib/security/secrets";
import { TRUST } from "./catalog";
import { LIMITS, RULE_TEXT, adminBurst, bulkExport, executionBurst, repeatedDenials, repeatedReopen, scoreOutlier, telemetryIssues, type Alert } from "./integrity-rules";
import { notifyImportant, recordAccountEvent } from "./records.server";

/**
 * Onde o Stage Integrity olha (Termos, 8.1). Cada `check…` roda DEPOIS que a
 * ação da pessoa deu certo e nunca a desfaz, atrasa com erro ou impede.
 */
type Where = { userId: string; product: string; resourceId?: string | null; label?: string | null };

/** O mesmo aviso, sobre o mesmo item, não se repete antes disto. */
const QUIET_MS = 7 * 86_400_000;

async function raise(alert: Alert | null, at: Where): Promise<void> {
  if (!alert) return;
  const resourceId = at.resourceId ?? null;
  const same = and(
    eq(integrityEvents.userId, at.userId),
    eq(integrityEvents.rule, alert.rule),
    resourceId ? eq(integrityEvents.resourceId, resourceId) : sql`${integrityEvents.resourceId} is null`,
    or(inArray(integrityEvents.status, ["waiting", "answered", "technical"]), gte(integrityEvents.createdAt, new Date(Date.now() - QUIET_MS))),
  );
  const [known] = await db.select({ id: integrityEvents.id }).from(integrityEvents).where(same).limit(1);
  if (known) return;
  await db.insert(integrityEvents).values({ ...alert, userId: at.userId, product: at.product, resourceId, resourceLabel: at.label?.slice(0, 200) ?? null });
  await notifyImportant(at.userId, "Você pode nos explicar um registro?", `${RULE_TEXT[alert.rule]} Isto não é uma acusação.`, TRUST.tab("pedidos"));
  await recordAccountEvent(at.userId, "alert", { name: at.label ?? at.product });
}

async function quietly(run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.error("[integridade] verificação falhou:", describeError(error));
  }
}

const since = (ms: number) => new Date(Date.now() - ms);

export const checkExecution = (userId: string, test: { id: string; name: string }, execution: { id: string; versionId: string | null }) =>
  quietly(async () => {
    const at = { userId, product: "LabTest", resourceId: test.id, label: test.name };
    const [{ value: recent }] = await db
      .select({ value: count() })
      .from(testExecutions)
      .where(and(eq(testExecutions.testId, test.id), gte(testExecutions.createdAt, since(LIMITS.burstWindowMs))));
    await raise(executionBurst(recent), at);

    // Só compara com a mesma versão: robô novo é motivo para pontuar mais.
    const version = execution.versionId ? eq(testExecutions.versionId, execution.versionId) : sql`${testExecutions.versionId} is null`;
    const [{ value: total }] = await db.select({ value: count() }).from(testExecutions).where(and(eq(testExecutions.testId, test.id), version));
    if (total <= LIMITS.minHistory) return;
    const rows = await db
      .select()
      .from(testExecutions)
      .where(and(eq(testExecutions.testId, test.id), version))
      .orderBy(sql`${testExecutions.executionNumber} desc`)
      .limit(100);
    const scored = await scoreExecutions(rows);
    const score = scored.find((e) => e.id === execution.id)?.score ?? null;
    await raise(scoreOutlier(score, scored.flatMap((e) => (e.id !== execution.id && e.score !== null ? [e.score] : []))), at);
  });

async function countEvents(userId: string, kinds: string[], ms: number, test?: string): Promise<number> {
  const [{ value }] = await db
    .select({ value: count() })
    .from(accountEvents)
    .where(and(eq(accountEvents.userId, userId), inArray(accountEvents.kind, kinds), gte(accountEvents.createdAt, since(ms)), test ? sql`${accountEvents.data} ->> 'test' = ${test}` : undefined));
  return value;
}

export const checkReopen = (userId: string, test: { id: string; name: string }) =>
  quietly(async () => raise(repeatedReopen(await countEvents(userId, ["test_reopened"], LIMITS.reopenWindowMs, test.id)), { userId, product: "LabTest", resourceId: test.id, label: test.name }));

/** Chame quando o servidor recusar algo por falta de permissão. */
export const checkDenied = (userId: string, label: string) =>
  quietly(async () => {
    const { ok } = await hit(`denied:${sha256(userId)}`, LIMITS.denied - 1, LIMITS.deniedWindowSec);
    if (!ok) await raise(repeatedDenials(LIMITS.denied), { userId, product: "Painel", label });
  });

export const checkExport = (userId: string) =>
  quietly(async () => {
    const [row] = await db
      .select({ pages: sql<number>`coalesce(sum((${accountEvents.data} ->> 'count')::int), 0)::int` })
      .from(accountEvents)
      .where(and(eq(accountEvents.userId, userId), eq(accountEvents.kind, "exported"), gte(accountEvents.createdAt, since(LIMITS.exportWindowMs))));
    await raise(bulkExport(Number(row?.pages ?? 0)), { userId, product: "Documentos", label: "exportação de páginas" });
  });

export const checkAdmin = (userId: string, team: { id: string; name: string } | null) =>
  quietly(async () => {
    const [roleChanges, deletions] = await Promise.all([
      countEvents(userId, ["role_changed_by_me", "member_removed_by_me"], LIMITS.adminWindowMs),
      countEvents(userId, ["item_deleted"], LIMITS.adminWindowMs),
    ]);
    await raise(adminBurst({ roleChanges, deletions }), { userId, product: "Equipes", resourceId: team?.id, label: team?.name });
  });

/** Teto de leitura: sessão enorme não pode pesar no encerramento. */
const MAX_BATCHES = 400;

export const checkTelemetry = (userId: string, session: { id: string; label: string | null }) =>
  quietly(async () => {
    const rows = await db.select({ batch: anatixFrames.batch, frames: anatixFrames.frames }).from(anatixFrames).where(and(eq(anatixFrames.sessionId, session.id), ne(sql`jsonb_typeof(${anatixFrames.frames})`, "null"))).orderBy(anatixFrames.batch).limit(MAX_BATCHES);
    await raise(telemetryIssues(rows.map((r) => ({ batch: r.batch, frames: Array.isArray(r.frames) ? (r.frames as { t?: unknown }[]) : [] }))), { userId, product: "Anatix", resourceId: session.id, label: session.label });
  });
