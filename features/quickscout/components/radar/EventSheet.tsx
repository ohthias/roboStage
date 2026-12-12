"use client";

/**
 * Card contextual do evento escolhido no mapa. No celular vira bottom sheet
 * não modal: o mapa continua respondendo por cima dele.
 */
import { ArrowRight, CalendarDays, MapPin, Star, Users, X } from "lucide-react";
import { ButtonLink, ChunkyProgress, SkeletonBlock, cn } from "@/components/stage";
import { eventPath, officialEventUrl } from "@/features/quickscout/lib/constants";
import { isPlainClick, startNavigation } from "../shared/NavigationLoader";
import { matchProgress } from "@/features/quickscout/lib/event-status";
import { countryLabel } from "@/features/quickscout/lib/event-types";
import { dateRange } from "@/features/quickscout/lib/format";
import type { EventBundle, EventListItem } from "@/features/quickscout/lib/types";
import { useQuickScout } from "@/features/quickscout/lib/client/use-quickscout";
import { useDemoHref } from "@/features/quickscout/lib/client/demo";
import { CalendarPill, DataPill, External } from "../shared/Bits";
import { UpdatedAt } from "../shared/DataNotice";

export function EventSheet({
  event,
  favorite,
  onToggleFavorite,
  onClose,
}: {
  event: EventListItem;
  favorite: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
}) {
  // Detalhes vêm do mesmo endpoint da central (cache compartilhado), sem atualização automática.
  const { data, loading } = useQuickScout<EventBundle>(`/api/quickscout/events/${event.season}/${event.code}`, { refreshSec: 0 });
  const progress = data ? matchProgress(data.matches) : null;
  const exploreHref = useDemoHref(eventPath(event.season, event.code));
  const place = [event.venue, event.city, event.stateProv, countryLabel(event.country)].filter(Boolean).join(", ");

  return (
    <aside
      aria-label={`Evento ${event.name}`}
      className={cn(
        "stage-paper pointer-events-auto z-30 flex flex-col gap-3 border border-base-300 bg-base-100 p-4 shadow-2xl",
        "fixed inset-x-0 bottom-0 max-h-[62vh] overflow-y-auto rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]",
        "md:absolute md:inset-x-auto md:bottom-4 md:left-4 md:max-h-[calc(100%-2rem)] md:w-[380px] md:rounded-tl-[1.5rem] md:rounded-br-[1.5rem] md:rounded-tr-none md:rounded-bl-none md:pb-4",
      )}
    >
      <div className="mx-auto h-1 w-10 rounded-full bg-base-300 md:hidden" aria-hidden />
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarPill status={event.calendar} />
          {data && <DataPill status={data.data} />}
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={onToggleFavorite} aria-pressed={favorite} aria-label={favorite ? "Remover dos favoritos" : "Favoritar evento"} className="grid size-9 place-items-center rounded-md hover:bg-base-200">
            <Star className={cn("size-5", favorite ? "fill-accent text-accent" : "text-base-content/50")} />
          </button>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-9 place-items-center rounded-md hover:bg-base-200">
            <X className="size-5" />
          </button>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-black leading-tight tracking-tight">{event.name}</h2>
        <p className="mt-0.5 font-mono text-xs text-base-content/55">
          {event.code} · {event.typeLabel}
          {event.typeName && event.typeName !== event.typeLabel ? ` (${event.typeName})` : ""}
        </p>
      </div>

      <dl className="grid gap-1.5 text-sm">
        <div className="flex gap-2">
          <dt className="sr-only">Datas</dt>
          <CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0 text-base-content/50" />
          <dd>
            {dateRange(event.dateStart, event.dateEnd)}
            {event.timezoneUnknown && <span className="text-base-content/50"> · fuso não informado</span>}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Local</dt>
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-base-content/50" />
          <dd>
            {place || "Local a definir"}
            {event.coordinates?.source === "geocoded" && <span className="text-base-content/50"> · posição aproximada</span>}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Equipes</dt>
          <Users aria-hidden className="mt-0.5 size-4 shrink-0 text-base-content/50" />
          <dd>{loading && !data ? <SkeletonBlock className="h-4 w-24" /> : data?.teams.length ? `${data.teams.length} equipes inscritas` : "Equipes ainda não informadas"}</dd>
        </div>
      </dl>

      {progress && (
        <div>
          <ChunkyProgress value={Math.round(progress.ratio * 100)} label={`Qualificatórias: ${progress.played} de ${progress.total}`} />
        </div>
      )}

      <p className="text-xs text-base-content/55">
        <UpdatedAt iso={data?.sync.oldestFetchedAt ?? data?.sync.generatedAt} />
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={exploreHref} onClick={(e) => isPlainClick(e) && startNavigation(exploreHref)} tone="primary" iconRight={<ArrowRight className="size-4" />} className="flex-1 justify-center">
          Explorar competição
        </ButtonLink>
        <External href={officialEventUrl(event.season, event.code)} className="text-xs">
          Página oficial
        </External>
      </div>
    </aside>
  );
}
