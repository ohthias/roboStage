import type { CalendarEventRow } from "@/db/schema";
import { icsLines, icsText, icsUtc } from "@/features/events/lib/event-core";
import { BRASILIA_OFFSET, addDays, floatingDay, minutesOfDay, toField } from "@/lib/day";
import { cleanEventRecurrence, type EventRecurrence } from "./recurrence";

const compact = (day: string) => day.replace(/-/g, "");
const WEEK = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const STATUS: Record<string, string> = { tentativo: "TENTATIVE", cancelado: "CANCELLED" };

type Row = Pick<CalendarEventRow, "id" | "title" | "description" | "startAt" | "endAt" | "allDay" | "status" | "location" | "recurrence" | "reminderMinutes" | "updatedAt">;

/** Horário local com o fuso: em UTC, "toda terça às 22h" viraria quarta em outros aplicativos. */
const local = (at: Date) => `${compact(toField(at).slice(0, 10))}T${toField(at).slice(11).replace(":", "")}00`;

function rrule(r: EventRecurrence, allDay: boolean): string {
  const until = r.until ? (allDay ? compact(r.until) : icsUtc(new Date(Date.parse(`${r.until}T23:59:59Z`) + BRASILIA_OFFSET))) : null;
  return [
    `FREQ=${r.freq.toUpperCase()}`,
    r.interval > 1 && `INTERVAL=${r.interval}`,
    r.byWeekday?.length && `BYDAY=${r.byWeekday.map((d) => WEEK[d]).join(",")}`,
    until ? `UNTIL=${until}` : r.count && `COUNT=${r.count}`,
  ]
    .filter(Boolean)
    .join(";");
}

function vevent(e: Row): string[] {
  const rule = cleanEventRecurrence(e.recurrence);
  const start = e.allDay ? floatingDay(e.startAt) : "";
  const hour = String(Math.floor(minutesOfDay(e.startAt) / 60)).padStart(2, "0") + String(minutesOfDay(e.startAt) % 60).padStart(2, "0") + "00";
  const TZ = "TZID=America/Sao_Paulo";
  return [
    "BEGIN:VEVENT",
    `UID:${e.id}@calendario.robostage.com.br`,
    `DTSTAMP:${icsUtc(e.updatedAt)}`,
    ...(e.allDay
      ? [`DTSTART;VALUE=DATE:${compact(start)}`, `DTEND;VALUE=DATE:${compact(addDays(e.endAt ? floatingDay(e.endAt) : start, 1))}`]
      : [`DTSTART;${TZ}:${local(e.startAt)}`, ...(e.endAt ? [`DTEND;${TZ}:${local(e.endAt)}`] : [])]),
    ...(rule ? [`RRULE:${rrule(rule, e.allDay)}`] : []),
    ...(rule?.except ?? []).map((d) => (e.allDay ? `EXDATE;VALUE=DATE:${compact(d)}` : `EXDATE;${TZ}:${compact(d)}T${hour}`)),
    `SUMMARY:${icsText(e.title)}`,
    ...(e.description ? [`DESCRIPTION:${icsText(e.description)}`] : []),
    ...(e.location ? [`LOCATION:${icsText(e.location)}`] : []),
    `STATUS:${STATUS[e.status] ?? "CONFIRMED"}`,
    ...(e.reminderMinutes != null ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(e.title)}`, `TRIGGER:-PT${e.reminderMinutes}M`, "END:VALARM"] : []),
    "END:VEVENT",
  ];
}

/** Calendário inteiro em .ics (RFC 5545). Séries saem como série, com os dias tirados. */
export function toCalendarIcs(rows: Row[]): string {
  return icsLines([
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RoboStage//Calendario//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:America/Sao_Paulo",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...rows.flatMap(vevent),
    "END:VCALENDAR",
  ]);
}
