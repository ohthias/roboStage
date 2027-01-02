import "server-only";

import { cache } from "react";
import { nectaKindOf } from "@robostage/stageui";
import { SUMMARY_COLUMNS, fetchNews, isNewsSlug, toSummary, type NewsRow } from "@/features/institutional/lib/news";
import { EVENT_COLUMNS, byDate, toEvent, type EventColumns, type NectaEvent } from "./event-core";

export type EventsState = "ok" | "off" | "error" | "columns";

/** Publicações do tipo Evento com data. O NECTA é a única fonte: não há outro cadastro. */
export const getEvents = cache(async (fresh = false): Promise<{ state: EventsState; events: NectaEvent[] }> => {
  const { state, rows } = await fetchNews<NewsRow & EventColumns>({ select: `${SUMMARY_COLUMNS},${EVENT_COLUMNS}`, event_start: "not.is.null", order: "event_start.asc" }, fresh);
  const events = (rows as (NewsRow & EventColumns)[])
    .filter((r) => r.title && isNewsSlug(r.slug) && nectaKindOf(r.category, r.tags) === "evento")
    .flatMap((r) => toEvent(toSummary(r), r) ?? []);
  return { state, events: events.sort(byDate) };
});

export const getEvent = async (slug: string) => (await getEvents()).events.find((e) => e.slug === slug) ?? null;
