import { CalendarDays, Clock, ExternalLink, MapPin, TimerReset } from "lucide-react";
import { ToolTag, toolButton, type ToolTagTone } from "@/components/kit";
import { FORMAT_LABEL, STATUS_LABEL, TYPE_LABEL, dateLabel, daysUntil, placeLabel, timeLabel, type EventStatus, type NectaEvent } from "../lib/event-core";
import AddToCalendar from "./AddToCalendar";
import { NewTabNote } from "@/components/kit/TextLink";

const STATUS_TONE: Record<EventStatus, ToolTagTone> = { confirmado: "success", a_confirmar: "outline", adiado: "warning", cancelado: "error" };
export const StatusTag = ({ status }: { status: EventStatus }) => <ToolTag tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</ToolTag>;

export function EventTags({ event: e }: { event: NectaEvent }) {
  return (
    <p className="flex flex-wrap gap-1.5">
      <StatusTag status={e.status} />
      <ToolTag tone="paper">{TYPE_LABEL[e.type]}</ToolTag>
      {e.league && <ToolTag tone="paper">{[e.league, e.modality].filter(Boolean).join(" ")}</ToolTag>}
      {e.stage && <ToolTag tone="paper">{e.stage}</ToolTag>}
      {e.format && <ToolTag tone="outline">{FORMAT_LABEL[e.format]}</ToolTag>}
    </p>
  );
}

const plural = (n: number) => (n === 0 ? "termina hoje" : n === 1 ? "termina amanhã" : `termina em ${n} dias`);
export function EventFacts({ event: e, today }: { event: NectaEvent; today: string }) {
  const place = placeLabel(e);
  const left = e.registrationDeadline ? daysUntil(e.registrationDeadline, today) : null;
  const row = "flex items-start gap-2 [&>svg]:mt-0.5 [&>svg]:shrink-0";
  return (
    <ul className="space-y-1.5 text-sm">
      <li className={row}>
        <CalendarDays size={16} aria-hidden />
        <time dateTime={e.start} className={e.status === "cancelado" || e.status === "adiado" ? "line-through" : "font-semibold"}>
          {dateLabel(e)}
        </time>
      </li>
      <li className={row}>
        <Clock size={16} aria-hidden /> {timeLabel(e)}
      </li>
      {place && (
        <li className={row}>
          <MapPin size={16} aria-hidden /> {place}
        </li>
      )}
      {left !== null && (
        <li className={row}>
          <TimerReset size={16} aria-hidden />
          {left < 0 ? "Inscrições encerradas" : `Inscrição até ${dateLabel({ start: e.registrationDeadline!, end: e.registrationDeadline! })}, ${plural(left)}`}
        </li>
      )}
    </ul>
  );
}

/** Ficha do evento no topo da publicação do NECTA. */
export function EventPanel({ event: e, today }: { event: NectaEvent; today: string }) {
  return (
    <section aria-label="Dados do evento" className="mx-auto mb-10 max-w-6xl space-y-4 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-200/60 p-6">
      <EventTags event={e} />
      <EventFacts event={e} today={today} />
      <div className="flex flex-wrap items-center gap-2">
        {e.url && (
          <a href={e.url} target="_blank" rel="noopener noreferrer" className={toolButton({ variant: "primary" })}>
            <ExternalLink size={16} aria-hidden /> Página oficial
          <NewTabNote /></a>
        )}
        <AddToCalendar slug={e.slug} title={e.title} canceled={e.status === "cancelado"} />
      </div>
    </section>
  );
}
