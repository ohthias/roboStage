"use client";

import { ArrowRight } from "lucide-react";
import { ChunkyProgress, InfoTile, ToolEmpty, cn } from "@/components/stage";
import { isLive, matchProgress } from "@/features/quickscout/lib/event-status";
import { int, num } from "@/features/quickscout/lib/format";
import { recent, upcoming } from "@/features/quickscout/lib/matches";
import { DerivedBadge, OfficialBadge, SectionLabel, TeamLink } from "../shared/Bits";
import { MatchRow } from "../matches/MatchRow";
import { useHub } from "./context";

/**
 * Resumo que muda com o momento da competição:
 * antes → equipes inscritas; durante → agenda, partidas e ranking;
 * depois → resultados, alianças, premiações e análises finais.
 */
export function OverviewSection() {
  const { bundle, analytics, team, openTeam, goto, teamName } = useHub();
  const tz = bundle.event.timezone;
  const progress = matchProgress(bundle.matches);
  const played = bundle.matches.filter((m) => m.played);
  const pending = bundle.matches.filter((m) => !m.played);
  const phase = bundle.calendar === "encerrado" ? "depois" : isLive(bundle.calendar) || played.length ? "durante" : "antes";

  // Maior placar oficial (dado oficial); média é derivada.
  let high: { v: number; key: string } | undefined;
  for (const m of played) for (const s of [m.red.score.total, m.blue.score.total]) if (s !== undefined && (!high || s > high.v)) high = { v: s, key: m.key };

  const TopRanking = (
    <section>
      <SectionLabel action={<OfficialBadge />}>Ranking resumido</SectionLabel>
      {bundle.rankings.length ? (
        <ol className="overflow-hidden rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100">
          {bundle.rankings.slice(0, 8).map((r) => (
            <li key={r.team} className={cn("flex items-center gap-3 border-b border-base-300 px-3 py-2 last:border-b-0", r.team === team && "bg-primary/10")}>
              <span className="w-7 font-mono text-sm font-black tabular-nums">{r.rank}º</span>
              <TeamLink number={r.team} name={r.teamName ?? teamName(r.team)} onOpen={openTeam} className="min-w-0 flex-1" />
              <span className="font-mono text-xs tabular-nums text-base-content/60">
                {r.wins}-{r.losses}-{r.ties}
              </span>
              <span className="w-12 text-right font-mono text-sm tabular-nums">{num(r.rankingScore, 2)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-base-content/60">O ranking oficial aparece depois das primeiras partidas.</p>
      )}
      <button type="button" onClick={() => goto("ranking")} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary">
        Ranking completo <ArrowRight className="size-3.5" />
      </button>
    </section>
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <InfoTile label="Equipes" value={bundle.teams.length ? int(bundle.teams.length) : "—"} hint={bundle.teams.length ? "inscritas" : "não informado"} />
        <InfoTile label="Partidas concluídas" value={progress ? `${progress.played}/${progress.total}` : "—"} hint="qualificatórias" />
        <InfoTile label="Maior pontuação" value={high ? int(high.v) : "—"} hint={high ? high.key : "sem resultados"} />
        <InfoTile label="Média por aliança" value={num(analytics?.avgScore)} hint={analytics?.avgScore !== undefined ? "calculado pelo QuickScout" : "sem resultados"} />
      </div>
      {progress && <ChunkyProgress value={Math.round(progress.ratio * 100)} label={`Progresso das qualificatórias · ${pending.length} partidas restantes no total`} />}

      {phase === "antes" && (
        <section>
          <SectionLabel>Equipes inscritas</SectionLabel>
          {bundle.teams.length ? (
            <ul className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
              {bundle.teams.map((t) => (
                <li key={t.number} className="border-b border-base-300 py-2">
                  <TeamLink number={t.number} name={t.name} onOpen={openTeam} />
                  <span className="block truncate text-xs text-base-content/55">{[t.city, t.stateProv].filter(Boolean).join(", ")}{t.rookieYear ? ` · desde ${t.rookieYear}` : ""}</span>
                </li>
              ))}
            </ul>
          ) : (
            <ToolEmpty title="Equipes ainda não publicadas" description="A lista oficial de equipes aparece aqui quando a FIRST divulgar." />
          )}
          <p className="mt-2 text-xs text-base-content/55">Toque em uma equipe para ver o histórico dela na temporada.</p>
        </section>
      )}

      {phase === "durante" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5">
            <section>
              <SectionLabel>Próximas partidas</SectionLabel>
              {pending.length ? (
                <ul className="overflow-hidden rounded-tl-xl rounded-br-xl border border-b-0 border-base-300 bg-base-100">
                  {upcoming(bundle.matches, 5).map((m) => (
                    <MatchRow key={m.key} m={m} tz={tz} highlight={team} analytics={analytics} onTeam={openTeam} onOpen={(x) => goto("partidas", { match: x.key })} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-base-content/60">Nenhuma partida pendente na agenda publicada.</p>
              )}
            </section>
            <section>
              <SectionLabel>Resultados recentes</SectionLabel>
              {played.length ? (
                <ul className="overflow-hidden rounded-tl-xl rounded-br-xl border border-b-0 border-base-300 bg-base-100">
                  {recent(bundle.matches, 5).map((m) => (
                    <MatchRow key={m.key} m={m} tz={tz} highlight={team} onTeam={openTeam} onOpen={(x) => goto("partidas", { match: x.key })} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-base-content/60">Os resultados oficiais ainda não foram disponibilizados.</p>
              )}
            </section>
          </div>
          {TopRanking}
        </div>
      )}

      {phase === "depois" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {TopRanking}
          <div className="space-y-5">
            <section>
              <SectionLabel action={<OfficialBadge />}>Alianças oficiais</SectionLabel>
              {bundle.alliances.length ? (
                <ul className="space-y-1">
                  {bundle.alliances.map((a) => (
                    <li key={a.number} className="flex flex-wrap items-baseline gap-2 text-sm">
                      <span className="w-20 font-mono text-xs font-bold text-base-content/60">Aliança {a.number}</span>
                      {[a.captain, ...a.picks].filter((x): x is number => !!x).map((n) => (
                        <TeamLink key={n} number={n} onOpen={openTeam} />
                      ))}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-base-content/60">A FIRST não publicou alianças para este evento.</p>
              )}
            </section>
            <section>
              <SectionLabel action={<OfficialBadge />}>Premiações</SectionLabel>
              {bundle.awards.length ? (
                <ul className="space-y-1 text-sm">
                  {bundle.awards.slice(0, 6).map((a, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="flex-1 truncate">
                        {a.name}
                        {a.series && a.series > 1 ? ` (${a.series}º)` : ""}
                      </span>
                      {a.team ? <TeamLink number={a.team} onOpen={openTeam} /> : <span className="text-base-content/60">{a.person ?? "—"}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-base-content/60">As premiações ainda não foram disponibilizadas.</p>
              )}
              <button type="button" onClick={() => goto("premiacoes")} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                Todas as premiações <ArrowRight className="size-3.5" />
              </button>
            </section>
            {analytics && analytics.teams.length > 0 && (
              <section>
                <SectionLabel action={<DerivedBadge short />}>Maiores OPR do evento</SectionLabel>
                <ol className="space-y-1 text-sm">
                  {[...analytics.teams].sort((a, b) => (b.opr?.value ?? 0) - (a.opr?.value ?? 0)).slice(0, 5).map((t) => (
                    <li key={t.team} className="flex items-center gap-2">
                      <TeamLink number={t.team} name={teamName(t.team)} onOpen={openTeam} className="flex-1" />
                      <span className="font-mono tabular-nums">{num(t.opr?.value)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
