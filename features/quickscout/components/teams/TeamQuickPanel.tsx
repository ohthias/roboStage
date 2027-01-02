"use client";

import { ExternalLink, GitCompareArrows } from "lucide-react";
import { InfoTile, Sheet } from "@robostage/stageui";
import { officialTeamUrl, teamPath } from "@/features/quickscout/lib/constants";
import { countryLabel } from "@/features/quickscout/lib/event-types";
import { num, pct } from "@/features/quickscout/lib/format";
import { teamMatches } from "@/features/quickscout/lib/matches";
import { useHub } from "../competition/context";
import { DerivedBadge, OfficialBadge, QsLink, ReliabilityTag } from "../shared/Bits";
import { MatchRow } from "../matches/MatchRow";
import { SeriesChart } from "../analytics/LazyCharts";
import { ToolButton } from "@robostage/stageui/tool/Tool";

/** Consulta rápida de equipe sem sair da central (painel lateral / bottom sheet). */
export function TeamQuickPanel({ team, onClose }: { team: number | null; onClose: () => void }) {
  const { bundle, analytics, compare, toggleCompare, goto, team: mine } = useHub();
  const n = team ?? 0;
  const info = bundle.teams.find((t) => t.number === n);
  const rank = bundle.rankings.find((r) => r.team === n);
  const a = analytics?.teams.find((t) => t.team === n);
  const matches = team ? teamMatches(bundle.matches, n) : [];
  const awards = bundle.awards.filter((x) => x.team === n);

  return (
    <Sheet open={team !== null} onClose={onClose} title={team ? `${n} · ${info?.name ?? rank?.teamName ?? "Equipe"}` : ""} description={info ? [info.city, info.stateProv, countryLabel(info.country)].filter(Boolean).join(", ") + (info.rookieYear ? ` · desde ${info.rookieYear}` : "") : undefined}>
      {team && (
        <div className="space-y-5">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold">Neste evento</h3>
              <OfficialBadge />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <InfoTile label="Posição" value={rank ? `${rank.rank}º` : "—"} />
              <InfoTile label="RS" value={num(rank?.rankingScore, 2)} />
              <InfoTile label="V-D-E" value={rank ? `${rank.wins}-${rank.losses}-${rank.ties}` : "—"} />
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold">Indicadores</h3>
              <DerivedBadge short />
            </div>
            {a ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <InfoTile label="OPR" value={num(a.opr?.value)} hint={a.opr?.se !== undefined ? `±${num(a.opr.se)}` : undefined} />
                  <InfoTile label="Auto" value={num(a.autoOpr?.value)} />
                  <InfoTile label="TeleOp" value={num(a.teleopOpr?.value)} />
                  <InfoTile label="Consistência" value={pct(a.consistency)} />
                  <InfoTile label="Aproveit." value={pct(a.winRate)} />
                  <InfoTile label="CCWM" value={num(a.ccwm?.value)} />
                </div>
                <p className="mt-1.5">
                  <ReliabilityTag value={a.reliability} matches={a.matches} />
                </p>
                {a.series.length >= 2 && (
                  <figure className="mt-3">
                    <figcaption className="mb-1 text-xs text-base-content/60">Pontuação da aliança por partida</figcaption>
                    <SeriesChart data={a.series} height={144} />
                  </figure>
                )}
              </>
            ) : (
              <p className="text-sm text-base-content/60">Sem partidas com resultado ainda.</p>
            )}
          </section>

          {awards.length > 0 && (
            <section>
              <h3 className="mb-1 text-sm font-bold">Premiações no evento</h3>
              <ul className="text-sm">
                {awards.map((x, i) => (
                  <li key={i}>{x.name}</li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h3 className="mb-1 text-sm font-bold">Partidas ({matches.length})</h3>
            {matches.length ? (
              <ul className="overflow-hidden rounded-lg border border-b-0 border-base-300">
                {matches.map((m) => (
                  <MatchRow
                    key={m.key}
                    m={m}
                    tz={bundle.event.timezone}
                    highlight={n}
                    analytics={analytics}
                    onOpen={(x) => {
                      onClose();
                      goto("partidas", { match: x.key });
                    }}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-base-content/60">Nenhuma partida publicada.</p>
            )}
          </section>

          <div className="flex flex-wrap gap-2">
            <ToolButton type="button" className="gap-1" onClick={() => toggleCompare(n)} disabled={!compare.includes(n) && compare.length >= 4}>
              <GitCompareArrows className="size-4" />
              {compare.includes(n) ? "Remover da comparação" : "Adicionar à comparação"}
            </ToolButton>
            {mine && mine !== n && (
              <ToolButton type="button" variant="ghost" onClick={() => (onClose(), goto("aliancas", { partner: String(n) }))}>
                Ver como parceira
              </ToolButton>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <QsLink href={teamPath(bundle.event.season, n)} className="font-semibold text-primary hover:underline">
              Perfil completo →
            </QsLink>
            <a href={officialTeamUrl(bundle.event.season, n)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-base-content/60 hover:text-primary">
              Página oficial <ExternalLink className="size-3.5" />
            </a>
          </div>
        </div>
      )}
    </Sheet>
  );
}
