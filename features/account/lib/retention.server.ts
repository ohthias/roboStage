import "server-only";

import { and, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { accountEvents, accountGuardians, calendarRemindersSent, eetGuardianRequests, eetStories, engrenaRecentItems, examAttempts, integrityEvents, notifications, quickscoutRateLimits, safetyCases, trustAuditLog } from "@/db/schema";

/**
 * Prazos de guarda (LGPD, arts. 15 e 16). São os mesmos da seção 10 da
 * Política de Privacidade: mudou aqui, mude lá.
 */
export const RETENTION_DAYS = {
  notifications: 365,
  recentItems: 365,
  remindersSent: 90,
  rateLimits: 1,
  guestAttempts: 365,
  accountEvents: 365,
  alertsClosed: 180,
  alertsConfirmed: 2 * 365,
  casesClosed: 2 * 365,
  /** O banco recusa apagar antes disto (drizzle/0030). */
  audit: 5 * 366,
} as const;

const daysAgo = (days: number, now: Date) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

export async function applyRetention(now = new Date()) {
  const removed = {
    notificacoes: (await db.delete(notifications).where(lt(notifications.createdAt, daysAgo(RETENTION_DAYS.notifications, now))).returning({ id: notifications.id })).length,
    recentes: (await db.delete(engrenaRecentItems).where(lt(engrenaRecentItems.visitedAt, daysAgo(RETENTION_DAYS.recentItems, now))).returning({ id: engrenaRecentItems.id })).length,
    lembretes: (await db.delete(calendarRemindersSent).where(lt(calendarRemindersSent.sentAt, daysAgo(RETENTION_DAYS.remindersSent, now))).returning({ id: calendarRemindersSent.id })).length,
    limites: (await db.delete(quickscoutRateLimits).where(lt(quickscoutRateLimits.windowStart, daysAgo(RETENTION_DAYS.rateLimits, now))).returning({ key: quickscoutRateLimits.key })).length,
    provasSemLogin: (await db.delete(examAttempts).where(and(isNotNull(examAttempts.tokenHash), lt(examAttempts.startedAt, daysAgo(RETENTION_DAYS.guestAttempts, now)))).returning({ id: examAttempts.id })).length,
    pedidosAoResponsavel: 0,
    historicoDaConta: (await db.delete(accountEvents).where(lt(accountEvents.createdAt, daysAgo(RETENTION_DAYS.accountEvents, now))).returning({ id: accountEvents.id })).length,
    alertas: (
      await db
        .delete(integrityEvents)
        .where(
          or(
            and(eq(integrityEvents.status, "closed"), lt(integrityEvents.updatedAt, daysAgo(RETENTION_DAYS.alertsClosed, now))),
            and(eq(integrityEvents.status, "confirmed"), lt(integrityEvents.updatedAt, daysAgo(RETENTION_DAYS.alertsConfirmed, now))),
          ),
        )
        .returning({ id: integrityEvents.id })
    ).length,
    casos: (await db.delete(safetyCases).where(lt(safetyCases.closedAt, daysAgo(RETENTION_DAYS.casesClosed, now))).returning({ id: safetyCases.id })).length,
    auditoria: (await db.delete(trustAuditLog).where(lt(trustAuditLog.createdAt, daysAgo(RETENTION_DAYS.audit, now))).returning({ id: trustAuditLog.id })).length,
    responsaveisDeContas: (
      await db
        .delete(accountGuardians)
        .where(
          or(
            and(isNull(accountGuardians.decision), lt(accountGuardians.expiresAt, now)),
            and(inArray(accountGuardians.decision, ["declined", "revoked"]), lt(accountGuardians.decidedAt, daysAgo(30, now))),
          ),
        )
        .returning({ id: accountGuardians.id })
    ).length,
  };

  // Responsável não respondeu no prazo: o relato volta a ser rascunho.
  const expired = and(isNull(eetGuardianRequests.decision), lt(eetGuardianRequests.expiresAt, now));
  const stale = await db.select({ storyId: eetGuardianRequests.storyId }).from(eetGuardianRequests).where(expired);
  if (stale.length) {
    await db
      .update(eetStories)
      .set({ status: "draft", submittedAt: null, consentAt: null, updatedAt: now })
      .where(
        and(
          inArray(eetStories.id, stale.map((r) => r.storyId)),
          isNull(eetStories.guardianConsentAt),
          or(eq(eetStories.status, "pending"), eq(eetStories.status, "in_review")),
          // Pedido mais novo ainda no prazo: mantém o envio.
          sql`not exists (select 1 from eet_guardian_requests g where g.story_id = "eet_stories"."id" and g.decision is null and g.expires_at >= ${now.toISOString()}::timestamptz)`,
        ),
      );
  }
  // Nome e e-mail do responsável só ficam enquanto servem de prova da autorização.
  removed.pedidosAoResponsavel = (
    await db
      .delete(eetGuardianRequests)
      .where(or(expired, and(inArray(eetGuardianRequests.decision, ["declined", "revoked"]), lt(eetGuardianRequests.decidedAt, daysAgo(30, now)))))
      .returning({ id: eetGuardianRequests.id })
  ).length;
  return removed;
}
