"use client";

import Link from "next/link";
import { Bell, ClipboardCheck, Flag, KanbanSquare, Lock, Newspaper, Repeat, Target, type LucideIcon } from "lucide-react";
import { cn } from "@robostage/stageui/lib";
import { DocIcon } from "@/features/stagebook/editor/doc-icon";
import { readableTextColor } from "@/features/stagebook/lib/label-colors";
import { formatDay, formatTime } from "@/lib/day";
import { EVENT_TYPE_COLOR } from "../lib/constants";
import { spanOf } from "../lib/layout";
import type { CalendarCategory, CalendarDeadline, CalendarEventClient } from "../types";

export const colorOf = (event: CalendarEventClient, categories: CalendarCategory[]) =>
  event.color || categories.find((c) => c.id === event.categoryId)?.color || EVENT_TYPE_COLOR[event.type] || EVENT_TYPE_COLOR.outro;

export const short = (day: string) => formatDay(day, { day: "numeric", month: "short" }).replace(".", "");

/** "Dia inteiro", "19:00 às 21:00" ou, se passa do dia, "12 de jan, 19:00 a 13 de jan, 02:00". */
export function timeLabel(event: CalendarEventClient) {
  const { from, to } = spanOf(event);
  if (event.allDay) return from === to ? "Dia inteiro" : `${short(from)} a ${short(to)}`;
  if (!event.endAt) return formatTime(event.startAt);
  return from === to ? `${formatTime(event.startAt)} às ${formatTime(event.endAt)}` : `${short(from)}, ${formatTime(event.startAt)} a ${short(to)}, ${formatTime(event.endAt)}`;
}

const STATUS_NOTE: Record<string, string> = { tentativo: "a confirmar", cancelado: "cancelado" };
export const statusNote = (event: CalendarEventClient) => STATUS_NOTE[event.status];

/** Nome completo para o leitor de tela e o `title`. */
export const eventName = (event: CalendarEventClient, editable: boolean) =>
  [event.title, timeLabel(event), statusNote(event), event.location, event.teamName, !editable && "só leitura"].filter(Boolean).join(", ");

export function EventMarks({ event, editable, size = 11 }: { event: CalendarEventClient; editable: boolean; size?: number }) {
  return (
    <>
      {Boolean(event.recurrence) && <Repeat size={size} className="shrink-0" aria-hidden />}
      {event.reminderMinutes != null && <Bell size={size} className="shrink-0" aria-hidden />}
      {!editable && <Lock size={size} className="shrink-0" aria-hidden />}
    </>
  );
}

/** Cor do evento. A confirmar fica só com o contorno; cancelado, riscado. */
export function eventStyle(event: CalendarEventClient, color: string) {
  return event.status === "tentativo" || event.status === "cancelado"
    ? { className: cn("border-2 border-dashed bg-base-100 text-base-content", event.status === "cancelado" && "line-through opacity-75"), style: { borderColor: color } }
    : { className: "", style: { backgroundColor: color, color: readableTextColor(color) } };
}

export function EventIcon({ event, size = 12 }: { event: CalendarEventClient; size?: number }) {
  return event.icon ? <DocIcon value={event.icon} size={size} fallback={null} className="shrink-0" /> : null;
}

const DEADLINE_ICON: Record<CalendarDeadline["kind"], LucideIcon> = { milestone: Flag, card: KanbanSquare, cycle: Target, exam: ClipboardCheck, necta: Newspaper };

/** Prazo de outra ferramenta: contorno, para não parecer compromisso com hora. */
export function DeadlineLink({ deadline, className }: { deadline: CalendarDeadline; className?: string }) {
  const Icon = DEADLINE_ICON[deadline.kind];
  return (
    <Link
      href={deadline.href}
      title={`${deadline.context ?? "Prazo"}: ${deadline.title}`}
      className={cn(
        "flex min-w-0 items-center gap-1 rounded-[4px] border border-base-content/30 bg-base-100 px-1.5 text-xs font-medium text-base-content/85 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary",
        className,
      )}
    >
      <Icon size={11} className="shrink-0" style={deadline.color ? { color: deadline.color } : undefined} fill={deadline.kind === "milestone" && deadline.color ? deadline.color : "none"} aria-hidden />
      <span className="truncate">{deadline.title}</span>
    </Link>
  );
}
