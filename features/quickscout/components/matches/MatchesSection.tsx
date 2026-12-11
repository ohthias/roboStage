"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Chip, ToolEmpty } from "@/components/stage";
import { teamMatches } from "@/features/quickscout/lib/matches";
import type { QsMatch } from "@/features/quickscout/lib/types";
import { useHub } from "../competition/context";
import { SectionLabel } from "../shared/Bits";
import { MatchDetail, MatchRow } from "./MatchRow";

type Filter = "todas" | "minha" | "proximas" | "concluidas" | "qual" | "playoff";
const FILTERS: { key: Filter; label: string; test: (m: QsMatch, team?: number) => boolean }[] = [
  { key: "todas", label: "Todas", test: () => true },
  { key: "minha", label: "Minha equipe", test: (m, t) => !!t && [...m.red.teams, ...m.blue.teams].some((x) => x.team === t) },
  { key: "proximas", label: "Próximas", test: (m) => !m.played },
  { key: "concluidas", label: "Concluídas", test: (m) => m.played },
  { key: "qual", label: "Qualificatórias", test: (m) => m.level === "qual" },
  { key: "playoff", label: "Playoffs", test: (m) => m.level === "playoff" },
];

export function MatchesSection() {
  const { bundle, analytics, team, openTeam, goto } = useHub();
  const params = useSearchParams();
  const [filter, setFilter] = useState<Filter>(team ? "minha" : "todas");
  const selectedKey = params.get("match")?.toUpperCase();
  const tz = bundle.event.timezone;

  const list = useMemo(() => bundle.matches.filter((m) => FILTERS.find((f) => f.key === filter)!.test(m, team)), [bundle.matches, filter, team]);
  const selectedIdx = selectedKey ? list.findIndex((m) => m.key === selectedKey) : -1;
  const selected = selectedIdx >= 0 ? list[selectedIdx] : selectedKey ? bundle.matches.find((m) => m.key === selectedKey) : undefined;
  const open = (m?: QsMatch) => goto("partidas", { match: m?.key });

  const quals = bundle.matches.filter((m) => m.level === "qual");
  const playoffs = bundle.matches.filter((m) => m.level === "playoff");

  if (!bundle.matches.length) {
    return <ToolEmpty title="Agenda ainda não publicada" description="Quando a FIRST publicar as partidas deste evento, elas aparecem aqui com horários e placares." />;
  }

  return (
    <div className="space-y-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Filtrar partidas">
        {FILTERS.filter((f) => f.key !== "minha" || team).map((f) => (
          <Chip key={f.key} onClick={() => setFilter(f.key)} active={filter === f.key} tone="ink" className="shrink-0">
            {f.label}
          </Chip>
        ))}
      </div>
      <p className="text-xs text-base-content/60">
        {quals.filter((m) => m.played).length}/{quals.length} qualificatórias concluídas{playoffs.length ? ` · ${playoffs.filter((m) => m.played).length}/${playoffs.length} de playoffs` : ""}. Riscado = não entrou em campo; * = substituta.
      </p>

      <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
        <div>
          {(["qual", "playoff"] as const).map((lv) => {
            const group = list.filter((m) => m.level === lv);
            if (!group.length) return null;
            return (
              <section key={lv} className="mb-4">
                <SectionLabel>{lv === "qual" ? "Qualificatórias" : "Playoffs"}</SectionLabel>
                <ul className="overflow-hidden rounded-tl-xl rounded-br-xl border border-b-0 border-base-300 bg-base-100">
                  {group.map((m) => (
                    <MatchRow key={m.key} m={m} tz={tz} highlight={team} analytics={analytics} onOpen={open} onTeam={openTeam} selected={m.key === selected?.key} />
                  ))}
                </ul>
              </section>
            );
          })}
          {!list.length && <ToolEmpty title="Nenhuma partida neste filtro" />}
        </div>
        <div className="order-first lg:sticky lg:top-[calc(var(--stage-nav-h)+1rem)] lg:order-none lg:self-start">
          {selected ? (
            <MatchDetail
              m={selected}
              tz={tz}
              analytics={analytics}
              highlight={team}
              onTeam={openTeam}
              onClose={() => open(undefined)}
              onPrev={selectedIdx > 0 ? () => open(list[selectedIdx - 1]) : undefined}
              onNext={selectedIdx >= 0 && selectedIdx < list.length - 1 ? () => open(list[selectedIdx + 1]) : undefined}
            />
          ) : (
            <p className="hidden rounded-lg border border-dashed border-base-300 p-6 text-center text-sm text-base-content/55 lg:block">Toque em uma partida para ver pontuação por período, faltas e detalhamento.</p>
          )}
          {team && filter !== "minha" && <p className="mt-2 text-xs text-base-content/55">{teamMatches(bundle.matches, team).length} partidas da equipe {team} neste evento.</p>}
        </div>
      </div>
    </div>
  );
}
