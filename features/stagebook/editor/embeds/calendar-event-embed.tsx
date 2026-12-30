"use client";

import { CalendarDays, Clock, MapPin } from "lucide-react";
import { EVENT_TYPES, EVENT_TYPE_COLOR } from "@/features/stagebook/calendar/lib/constants";
import { dayKey, floatingDay, formatDay, formatTime } from "@/lib/day";
import { EmbedShell, EmbedSkeleton } from "./embed-shell";
import { useEmbedData } from "./embed-data";
import { EMBED_HREF } from "./embed-types";
import { ToolTag } from "@/components/kit";
import { ToolBadge } from "@robostage/stageui/tool/Tool";

const LONG = { weekday: "long", day: "2-digit", month: "long", year: "numeric" } as const;
const time = formatTime;

export function CalendarEventEmbed({
  refId,
  label,
  onRemove,
}: {
  refId: string;
  label: string;
  onRemove: () => void;
}) {
  const { data, error, loading, refresh } = useEmbedData("calendar-event", refId);

  const color = data ? (data.color ?? EVENT_TYPE_COLOR[data.type] ?? EVENT_TYPE_COLOR.outro) : "#475569";
  const typeLabel = data ? EVENT_TYPES.find((t) => t.value === data.type)?.label ?? data.type : "";
  // Dia inteiro é só a data; hora marcada é a de Brasília.
  const day = (iso: string) => (data?.allDay ? floatingDay(iso) : dayKey(iso));
  const longDate = (iso: string) => formatDay(day(iso), LONG);
  const sameDay = data?.endAt && day(data.endAt) === day(data.startAt);

  let when = "";
  if (data) {
    if (data.allDay) {
      when = data.endAt && !sameDay ? `${longDate(data.startAt)} → ${longDate(data.endAt)}` : longDate(data.startAt);
    } else if (data.endAt && sameDay) {
      when = `${longDate(data.startAt)}, ${time(data.startAt)} – ${time(data.endAt)}`;
    } else if (data.endAt) {
      when = `${longDate(data.startAt)} ${time(data.startAt)} → ${longDate(data.endAt)} ${time(data.endAt)}`;
    } else {
      when = `${longDate(data.startAt)}, ${time(data.startAt)}`;
    }
  }

  return (
    <EmbedShell
      kind="calendar-event"
      icon={CalendarDays}
      href={EMBED_HREF["calendar-event"](refId)}
      loading={loading}
      error={error}
      fallbackLabel={label}
      onRefresh={refresh}
      onRemove={onRemove}
    >
      {!data ? (
        <EmbedSkeleton />
      ) : (
        <div className="flex gap-4 p-4">
          <div
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: color }}
          >
            <span className="text-2xl font-bold leading-none">{Number(day(data.startAt).slice(8))}</span>
            <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wide opacity-90">
              {formatDay(day(data.startAt), { month: "short" }).replace(".", "")}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-semibold leading-snug">{data.title}</h4>
              <ToolTag
                className="text-white"
                style={{ backgroundColor: color }}
              >
                {typeLabel}
              </ToolTag>
              {data.status && data.status !== "confirmado" && (
                <ToolBadge tone="paper" className="capitalize">{data.status}</ToolBadge>
              )}
            </div>

            <p className="flex items-center gap-1.5 text-sm text-base-content/65">
              <Clock size={13} className="shrink-0" />
              <span className="first-letter:uppercase">{when}</span>
            </p>

            {data.location && (
              <p className="flex items-center gap-1.5 text-sm text-base-content/65">
                <MapPin size={13} className="shrink-0" />
                <span className="truncate">{data.location}</span>
              </p>
            )}

            {data.description && (
              <p className="line-clamp-3 whitespace-pre-line text-sm text-base-content/60">
                {data.description}
              </p>
            )}
          </div>
        </div>
      )}
    </EmbedShell>
  );
}
