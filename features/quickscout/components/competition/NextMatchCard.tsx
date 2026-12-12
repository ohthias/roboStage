"use client";

import { useRouter } from "next/navigation";
import { Clock, GitCompareArrows, Search, Swords, Target } from "lucide-react";
import { cn } from "@/components/stage";
import { projectMatch } from "@/features/quickscout/lib/calculations/projections";
import { comparePath } from "@/features/quickscout/lib/constants";
import { int, timeIn } from "@/features/quickscout/lib/format";
import { matchEta, matchRoles, teamsOf } from "@/features/quickscout/lib/matches";
import { teleopUrl } from "@/features/quickscout/lib/teleop-link";
import type { QsMatch } from "@/features/quickscout/lib/types";
import { startNavigation, useQsNavigate } from "../shared/NavigationLoader";
import { AllianceMark, DerivedBadge } from "../shared/Bits";
import { useHub } from "./context";

/** O elemento mais importante durante a competição. */
export function NextMatchCard({ m, team }: { m: QsMatch; team: number }) {
  const router = useRouter();
  const navigate = useQsNavigate();
  const { bundle, analytics, openTeam, teamName, now } = useHub();
  const roles = matchRoles(m, team)!;
  const eta = matchEta(m, bundle.matches, now);
  const tz = bundle.event.timezone;
  const proj = projectMatch(teamsOf(m, "red"), teamsOf(m, "blue"), analytics);
  const mine = roles.side;
  const opp = mine === "red" ? "blue" : "red";
  const deviceTz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  const sameTz = !tz || tz === deviceTz;

  const strategyHref = teleopUrl({
    season: bundle.event.season,
    event: bundle.event.code,
    match: m.key,
    alliance: mine,
    teams: [team, ...roles.partners],
    opponents: roles.opponents,
    opponentProjection: proj ? (mine === "red" ? proj.blue : proj.red) : undefined,
  });

  return (
    <section aria-label={`Próxima partida: ${m.key}`} className="relative overflow-hidden rounded-tl-[1.75rem] rounded-br-[1.75rem] border-2 border-base-content bg-base-100 p-4 shadow-[6px_6px_0_0_var(--color-primary)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="stage-kicker font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-primary">/ Próxima partida</p>
          <p className="mt-1 font-mono text-5xl font-black leading-none tracking-tight">{m.key}</p>
          <p className="mt-1 text-xs text-base-content/60">
            {m.description}
            {m.field ? ` · Campo ${m.field}` : ""}
          </p>
        </div>
        <div className="text-right">
          {eta.scheduledUtc ? (
            <>
              <p className="flex items-center justify-end gap-1.5 font-mono text-2xl font-black tabular-nums">
                <Clock aria-hidden className="size-5" />
                {timeIn(eta.scheduledUtc, tz)}
              </p>
              <p className="text-[11px] text-base-content/60">programado{sameTz ? "" : " (horário do evento)"}</p>
              {!eta.uncertain && eta.minutes !== undefined ? (
                <p className="mt-1 text-sm font-bold">
                  ≈ {eta.minutes <= 1 ? "a qualquer momento" : `em ${eta.minutes} min`}
                  <span className="block text-[11px] font-normal text-base-content/60">estimativa pelo ritmo atual{eta.delayMin ? ` (agenda ${eta.delayMin > 0 ? `${eta.delayMin} min atrasada` : `${-eta.delayMin} min adiantada`})` : ""}</span>
                </p>
              ) : (
                <p className="mt-1 max-w-[14rem] text-[11px] text-base-content/60">Horário sujeito a alterações: acompanhe a fila no evento.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-base-content/60">Horário não informado</p>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {([mine, opp] as const).map((side) => (
          <div key={side} className={cn("rounded-lg border p-3", side === "red" ? "border-error/50 bg-error/5" : "border-info/50 bg-info/5")}>
            <div className="mb-1.5 flex items-center justify-between">
              <AllianceMark side={side} />
              <span className="text-[11px] font-bold uppercase tracking-wide text-base-content/60">{side === mine ? "Sua aliança" : "Adversários"}</span>
            </div>
            <ul className="space-y-1">
              {m[side].teams.map((t) => (
                <li key={t.team}>
                  <button type="button" onClick={() => openTeam(t.team)} className="flex w-full items-baseline gap-2 rounded px-1 text-left hover:bg-base-200">
                    <span className={cn("font-mono font-black tabular-nums", t.team === team && "text-primary")}>{t.team}</span>
                    <span className="truncate text-sm text-base-content/70">{t.team === team ? "sua equipe" : (teamName(t.team) ?? "")}</span>
                  </button>
                </li>
              ))}
            </ul>
            {proj && (
              <p className="mt-2 font-mono text-sm tabular-nums">
                ~{int(side === "red" ? proj.red : proj.blue)} pts <span className="text-[11px] text-base-content/55">projetados</span>
              </p>
            )}
          </div>
        ))}
      </div>
      {proj && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-base-content/65">
          <DerivedBadge short />
          Chance estimada de vitória: <b>{Math.round((mine === "red" ? proj.redWinProb : 1 - proj.redWinProb) * 100)}%</b> · projeção estatística, não substitui a observação.
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <QuickAction icon={<Search />} label="Analisar parceiro" disabled={!roles.partners.length} onClick={() => roles.partners[0] && openTeam(roles.partners[0])} />
        <QuickAction icon={<Swords />} label="Analisar adversários" onClick={() => navigate(comparePath(bundle.event.season, roles.opponents, bundle.event.code))} />
        <QuickAction icon={<GitCompareArrows />} label="Comparar alianças" onClick={() => navigate(comparePath(bundle.event.season, [team, ...roles.partners, ...roles.opponents], bundle.event.code))} />
        <QuickAction icon={<Target />} label="Preparar estratégia" primary onClick={() => {
            startNavigation(strategyHref);
            router.push(strategyHref);
          }} />
      </div>
    </section>
  );
}

function QuickAction({ icon, label, onClick, primary, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-h-14 items-center justify-center gap-2 rounded-tl-lg rounded-br-lg border px-2 text-sm font-bold transition-colors disabled:opacity-40 [&_svg]:size-4",
        primary ? "border-primary bg-primary text-primary-content hover:bg-primary/90" : "border-base-300 hover:border-base-content",
      )}
    >
      {icon}
      {label}
    </button>
  );
}
