"use client";

import { useState } from "react";
import { ArrowLeftRight, ExternalLink, RefreshCw, UserRound } from "lucide-react";
import { cn, useToast } from "@robostage/stageui";
import { SEASONS } from "@/features/quickscout/lib/constants";
import { getJson, type ResourceState } from "@/features/quickscout/lib/client/use-quickscout";
import { countryLabel } from "@/features/quickscout/lib/event-types";
import { dateRange } from "@/features/quickscout/lib/format";
import type { EventBundle } from "@/features/quickscout/lib/types";
import { CalendarPill, DataPill, QsLink } from "../shared/Bits";
import { UpdatedAt } from "../shared/DataNotice";
import { useHub } from "./context";
import { TeamPicker } from "./TeamPicker";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";

/** Cabeçalho compacto: nome, situação, temporada, sincronização, atualizar, equipe, trocar evento. */
export function CompetitionHeader({ res, season, code }: { res: ResourceState<EventBundle>; season: number; code: string }) {
  const { bundle, team, teamName } = useHub();
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  const toast = (msg: string) => addToast(msg, "info");
  const e = bundle.event;
  const seasonName = SEASONS.find((s) => s.season === season)?.name ?? String(season);

  const refresh = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await getJson<{ accepted: boolean; cooldownSec: number }>(`/api/quickscout/refresh`, undefined, {
        method: "POST",
        body: JSON.stringify({ season, eventCode: code }),
        headers: { "Content-Type": "application/json" },
      });
      if (!r.accepted) toast(`Os dados foram atualizados há pouco. Nova atualização disponível em até ${Math.round(r.cooldownSec / 60) || 1} min.`);
      res.refresh();
    } catch (err) {
      toast((err as { message?: string }).message ?? "Não foi possível atualizar agora.");
    } finally {
      setTimeout(() => setBusy(false), 4000);
    }
  };

  return (
    <header className="rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 bg-base-100 px-4 py-3 shadow-[6px_6px_0_0_var(--color-secondary)] sm:px-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <CalendarPill status={bundle.calendar} />
        <DataPill status={bundle.data} />
        <span className="font-mono text-base-content/60">
          {e.code} · {seasonName}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl" title={e.name}>
            {e.name}
          </h1>
          <p className="truncate text-xs text-base-content/60">
            {dateRange(e.dateStart, e.dateEnd)} · {[e.city, e.stateProv, countryLabel(e.country)].filter(Boolean).join(", ")} · {e.typeLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-base-content/55" aria-live="polite">
            <UpdatedAt iso={bundle.sync.oldestFetchedAt ?? bundle.sync.generatedAt} />
          </span>
          <ToolButton type="button" onClick={refresh} disabled={busy} variant="ghost" className="gap-1.5" aria-label="Atualizar dados">
            <RefreshCw className={cn("size-4", (busy || res.loading) && "animate-spin motion-reduce:animate-none")} />
            <span className="hidden sm:inline">Atualizar</span>
          </ToolButton>
          <ToolButton type="button" onClick={() => setPicker(true)} variant={team ? "outline" : "primary"} className="gap-1.5">
            <UserRound className="size-4" />
            {team ? (
              <span className="max-w-[10rem] truncate">
                <span className="font-mono">{team}</span> <span className="hidden sm:inline">{teamName(team)}</span>
              </span>
            ) : (
              "Escolher equipe"
            )}
          </ToolButton>
          <QsLink href={`/ftc/scouting?season=${season}`} className={toolButton({ variant: "ghost", className: "gap-1.5" })} aria-label="Trocar de competição">
            <ArrowLeftRight className="size-4" />
            <span className="hidden sm:inline">Trocar</span>
          </QsLink>
          <a href={bundle.officialUrl} target="_blank" rel="noopener noreferrer" className={toolButton({ variant: "ghost", square: true, className: "hidden sm:inline-flex" })} aria-label="Abrir o evento no FTCScout" title="Ver no FTCScout">
            <ExternalLink className="size-4" />
          </a>
        </div>
      </div>
      <TeamPicker open={picker} onClose={() => setPicker(false)} />
    </header>
  );
}
