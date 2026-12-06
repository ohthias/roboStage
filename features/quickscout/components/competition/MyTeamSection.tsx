"use client";

import { ExternalLink } from "lucide-react";
import { InfoTile, ToolEmpty } from "@/components/stage";
import { teamPath, officialTeamUrl } from "@/features/quickscout/lib/constants";
import { int, num, pct } from "@/features/quickscout/lib/format";
import { matchRoles, nextMatchFor, teamMatches } from "@/features/quickscout/lib/matches";
import { DerivedBadge, OfficialBadge, QsLink, ReliabilityTag, SectionLabel, TeamLink } from "../shared/Bits";
import { MatchRow } from "../matches/MatchRow";
import { useHub } from "./context";
import { NextMatchCard } from "./NextMatchCard";
import { TeamPickerList } from "./TeamPicker";

export function MyTeamSection() {
  const { bundle, analytics, team, prefTeam, setTeam, openTeam, goto, teamName } = useHub();

  if (!team) {
    return (
      <div className="mx-auto max-w-xl space-y-3">
        <h2 className="text-xl font-black tracking-tight">Qual é a sua equipe?</h2>
        <p className="text-sm text-base-content/65">
          {prefTeam ? `A equipe ${prefTeam} não está inscrita neste evento. ` : ""}Escolha uma equipe para ver a próxima partida, parceiros e adversários. Fica salvo só neste aparelho.
        </p>
        <TeamPickerList onPick={(n, name) => setTeam(n, name)} />
      </div>
    );
  }

  const rank = bundle.rankings.find((r) => r.team === team);
  const ta = analytics?.teams.find((t) => t.team === team);
  const mine = teamMatches(bundle.matches, team);
  const next = nextMatchFor(bundle.matches, team);
  const partners = new Map<number, number>();
  const opponents = new Map<number, number>();
  for (const m of mine) {
    const r = matchRoles(m, team)!;
    r.partners.forEach((p) => partners.set(p, (partners.get(p) ?? 0) + 1));
    r.opponents.forEach((p) => opponents.set(p, (opponents.get(p) ?? 0) + 1));
  }
  const tz = bundle.event.timezone;

  return (
    <div className="space-y-5">
      {next ? (
        <NextMatchCard m={next} team={team} />
      ) : mine.length ? (
        <ToolEmpty title="Sem partidas pendentes" description={bundle.calendar === "encerrado" ? "O evento terminou. Veja os resultados e premiações." : "A equipe já jogou todas as partidas publicadas até agora."} />
      ) : (
        <ToolEmpty title="Agenda da equipe ainda não publicada" description="Quando a FIRST publicar as partidas, a próxima aparece aqui em destaque." />
      )}

      <section>
        <SectionLabel action={<OfficialBadge />}>Equipe {team}{teamName(team) ? ` · ${teamName(team)}` : ""}</SectionLabel>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <InfoTile label="Posição oficial" value={rank ? `${rank.rank}º` : "—"} hint={rank ? `de ${bundle.rankings.length}` : "sem ranking ainda"} />
          <InfoTile label="Ranking Score" value={num(rank?.rankingScore, 2)} hint="média de RP" />
          <InfoTile label="V-D-E" value={rank ? `${rank.wins}-${rank.losses}-${rank.ties}` : "—"} hint={rank ? `${rank.matchesPlayed} partidas` : undefined} />
          <InfoTile label="Média da aliança" value={num(rank?.qualAverage)} hint="oficial" />
        </div>
      </section>

      <section>
        <SectionLabel action={<DerivedBadge short />}>Indicadores de desempenho</SectionLabel>
        {ta ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <InfoTile label="OPR" value={num(ta.opr?.value)} hint={ta.opr?.se !== undefined ? `±${num(ta.opr.se)}` : undefined} />
              <InfoTile label="Auto OPR" value={num(ta.autoOpr?.value)} />
              <InfoTile label="TeleOp OPR" value={num(ta.teleopOpr?.value)} />
              <InfoTile label="Consistência" value={pct(ta.consistency)} hint={ta.trend !== undefined ? `tendência ${ta.trend >= 0 ? "+" : "−"}${num(Math.abs(ta.trend))}/partida` : undefined} />
            </div>
            <p className="mt-1.5">
              <ReliabilityTag value={ta.reliability} matches={ta.matches} />
            </p>
          </>
        ) : (
          <p className="text-sm text-base-content/60">{analytics ? "A equipe ainda não tem partidas com resultado." : "Calculando…"}</p>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <SectionLabel>Parceiros de aliança</SectionLabel>
          <ul className="flex flex-wrap gap-2">
            {[...partners.entries()].map(([n, c]) => (
              <li key={n} className="rounded-md border border-base-300 px-2 py-1 text-sm">
                <TeamLink number={n} name={teamName(n)} onOpen={openTeam} /> {c > 1 && <span className="text-xs text-base-content/50">×{c}</span>}
              </li>
            ))}
            {!partners.size && <li className="text-sm text-base-content/55">—</li>}
          </ul>
        </section>
        <section>
          <SectionLabel>Adversários</SectionLabel>
          <ul className="flex flex-wrap gap-2">
            {[...opponents.entries()].map(([n, c]) => (
              <li key={n} className="rounded-md border border-base-300 px-2 py-1 text-sm">
                <TeamLink number={n} name={teamName(n)} onOpen={openTeam} /> {c > 1 && <span className="text-xs text-base-content/50">×{c}</span>}
              </li>
            ))}
            {!opponents.size && <li className="text-sm text-base-content/55">—</li>}
          </ul>
        </section>
      </div>

      <section>
        <SectionLabel action={<button type="button" className="text-xs font-semibold text-primary" onClick={() => goto("partidas")}>Todas as partidas</button>}>Agenda da equipe</SectionLabel>
        {mine.length ? (
          <ul className="overflow-hidden rounded-tl-xl rounded-br-xl border border-b-0 border-base-300 bg-base-100">
            {mine.map((m) => (
              <MatchRow key={m.key} m={m} tz={tz} highlight={team} analytics={analytics} onTeam={openTeam} onOpen={(x) => goto("partidas", { match: x.key })} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-base-content/60">Nenhuma partida publicada.</p>
        )}
        {ta && ta.series.length > 0 && <p className="mt-1 text-xs text-base-content/55">Aproveitamento nas partidas com resultado: {pct(ta.winRate)}.</p>}
      </section>

      <div className="flex flex-wrap gap-3 text-sm">
        <QsLink href={teamPath(bundle.event.season, team)} className="font-semibold text-primary hover:underline">
          Perfil completo da equipe na temporada →
        </QsLink>
        <a href={officialTeamUrl(bundle.event.season, team)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-base-content/60 hover:text-primary">
          Página oficial <ExternalLink className="size-3.5" />
        </a>
      </div>
      <p className="text-xs text-base-content/50">{int(mine.filter((m) => m.played).length)} de {mine.length} partidas jogadas.</p>
    </div>
  );
}
