import "server-only";

import { eq, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarEvents } from "@/db/schema";
import { notifyUsers } from "@/features/stagebook/lib/notify-internal";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import { addDays, changesBetween, leaguesOf, snapshotKey, snapshotOf, type EventSnapshot, type NectaEvent } from "./event-core";
import { dayKey } from "@/lib/day";
import { getEvents } from "./events.server";

export const REMOVED = "removido";

/** O que mudou no NECTA desde que o compromisso foi adicionado ou confirmado. */
export function pendingChange(row: { nectaSnapshot: Record<string, unknown> | null }, event: NectaEvent | null): { key: string; changes: string[]; event: NectaEvent | null } | null {
  if (!event) return { key: REMOVED, changes: ["O evento saiu do calendário do NECTA. Confira com a organização."], event: null };
  const changes = row.nectaSnapshot ? changesBetween(row.nectaSnapshot as EventSnapshot, snapshotOf(event)) : [];
  return changes.length ? { key: snapshotKey(snapshotOf(event)), changes, event } : null;
}

/**
 * Avisa quem adicionou um evento que mudou. Um aviso por mudança; o compromisso
 * não é tocado, porque quem decide é a pessoa. Roda quando o editor salva e uma
 * vez por dia, para o caso de a chamada do editor falhar.
 */
export async function notifyEventChanges(): Promise<{ checked: number; notified: number }> {
  const { state, events } = await getEvents(true);
  // NECTA fora do ar não é "todos os eventos sumiram".
  if (state !== "ok") return { checked: 0, notified: 0 };
  const bySlug = new Map(events.map((e) => [e.slug, e]));
  const rows = await db
    .select({ id: calendarEvents.id, title: calendarEvents.title, startAt: calendarEvents.startAt, endAt: calendarEvents.endAt, by: calendarEvents.createdBy, nectaSlug: calendarEvents.nectaSlug, nectaSnapshot: calendarEvents.nectaSnapshot, nectaNotified: calendarEvents.nectaNotified })
    .from(calendarEvents)
    .where(isNotNull(calendarEvents.nectaSlug));
  let notified = 0;
  for (const row of rows) {
    // Compromisso que já passou não gera aviso.
    if ((row.endAt ?? row.startAt).getTime() < Date.now() - 86_400_000) continue;
    const change = pendingChange(row, bySlug.get(row.nectaSlug!) ?? null);
    if (!change) {
      if (row.nectaNotified) await db.update(calendarEvents).set({ nectaNotified: null }).where(eq(calendarEvents.id, row.id));
      continue;
    }
    if (change.key === row.nectaNotified) continue;
    await db.update(calendarEvents).set({ nectaNotified: change.key }).where(eq(calendarEvents.id, row.id));
    await notifyUsers([row.by], {
      type: "event.changed",
      title: `Mudou: ${row.title}`,
      message: `${change.changes.join(" ")} Seu calendário continua igual até você confirmar.`,
      data: { href: `/dashboard/calendar?date=${dayKey(row.startAt)}&evento=${row.id}`, eventId: row.id },
    });
    notified++;
  }
  return { checked: rows.length, notified };
}

/** Camada "Eventos das minhas ligas": um item por dia, só leitura. */
export async function leagueEventsInRange(userId: string, from: string, to: string) {
  const mine = leaguesOf((await getUserLeagues(userId)).map((l) => `${l.code} ${l.name}`));
  if (!mine.length) return [];
  const { events } = await getEvents();
  return events
    .filter((e) => e.league && mine.includes(e.league) && e.status !== "cancelado" && e.start <= to && e.end >= from)
    .flatMap((e) => {
      const days: string[] = [];
      for (let d = e.start < from ? from : e.start; d <= e.end && d <= to && days.length < 42; d = addDays(d, 1)) days.push(d);
      return days.map((d) => ({ id: `${e.slug}:${d}`, kind: "necta" as const, title: e.title, at: d, href: `/news/${encodeURIComponent(e.slug)}`, context: `Evento ${e.league} no NECTA` }));
    });
}
