import "server-only";

import { and, gte, isNotNull, isNull, lte, or, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarEvents, type CalendarEventRow } from "@/db/schema";
import { DAY_MS } from "@/lib/day";
import { cleanEventRecurrence, occurrencesBetween } from "./recurrence";

export type Occurrence = CalendarEventRow & {
  /** Início e fim da série (iguais aos do evento quando ele não se repete). */
  seriesStartAt: Date;
  seriesEndAt: Date | null;
  /** Não é a primeira da série. */
  occurrence: boolean;
};

/** Duração de um evento sem fim marcado, só para desenhar e comparar horários. */
export const DEFAULT_MINUTES = 60;

/**
 * Eventos que tocam o intervalo, com as séries abertas uma a uma. Toda lista de
 * eventos passa por aqui: quem lê `calendar_events` direto mostra só a primeira
 * vez de um treino que se repete.
 */
export async function eventsBetween(owner: SQL | undefined, from: Date, to: Date, extra?: SQL): Promise<Occurrence[]> {
  const [single, series] = await Promise.all([
    db
      .select()
      .from(calendarEvents)
      .where(
        and(
          owner,
          extra,
          isNull(calendarEvents.recurrence),
          lte(calendarEvents.startAt, to),
          // Sem fim marcado, vale o começo. (Antes, todo evento antigo sem fim entrava em qualquer período.)
          or(gte(calendarEvents.startAt, from), gte(calendarEvents.endAt, from)),
        ),
      ),
    db.select().from(calendarEvents).where(and(owner, extra, isNotNull(calendarEvents.recurrence), lte(calendarEvents.startAt, to))),
  ]);
  const expanded = series.flatMap((event): Occurrence[] => {
    const rule = cleanEventRecurrence(event.recurrence);
    if (!rule) return [{ ...event, seriesStartAt: event.startAt, seriesEndAt: event.endAt, occurrence: false }];
    const duration = event.endAt ? event.endAt.getTime() - event.startAt.getTime() : 0;
    return occurrencesBetween(event.startAt, rule, new Date(from.getTime() - duration), to, event.allDay).map((start) => ({
      ...event,
      startAt: start,
      endAt: event.endAt ? new Date(start.getTime() + duration) : null,
      seriesStartAt: event.startAt,
      seriesEndAt: event.endAt,
      occurrence: start.getTime() !== event.startAt.getTime(),
    }));
  });
  return [...single.map((e) => ({ ...e, seriesStartAt: e.startAt, seriesEndAt: e.endAt, occurrence: false })), ...expanded].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}

/** Os próximos eventos, começando pelo que está acontecendo. Cancelado não conta. */
export async function upcomingEvents(owner: SQL | undefined, { from = new Date(), days = 366, limit = 8, extra }: { from?: Date; days?: number; limit?: number; extra?: SQL } = {}) {
  return (await eventsBetween(owner, from, new Date(from.getTime() + days * DAY_MS), extra)).filter((e) => e.status !== "cancelado").slice(0, limit);
}
