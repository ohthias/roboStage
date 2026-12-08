/**
 * Motor analítico do QuickScout: resultados oficiais → indicadores por equipe.
 * Recalculado só quando `resultsHash` muda (cache em server/sync.ts).
 */
import type { SeasonAdapter } from "../adapters";
import { resultsHash } from "../normalize";
import type { EventAnalytics, MetricEstimate, QsMatch, Reliability, TeamAnalytics } from "../types";
import { DEFAULT_LAMBDA, observationsFrom, solveContribution, type Target } from "./opr";
import { consistency, finite, mean, slope, stdev } from "./stats";

export function reliabilityFor(matches: number, opr?: MetricEstimate, avgPerRobot?: number): Reliability {
  if (matches < 3) return "insuficiente";
  let level: Reliability = matches < 5 ? "baixa" : matches < 9 ? "media" : "alta";
  const scale = Math.max(Math.abs(opr?.value ?? 0), avgPerRobot ?? 0, 1);
  if (opr?.se !== undefined && opr.se > 0.5 * scale) level = level === "alta" ? "media" : "baixa";
  return level;
}

export const RELIABILITY_LABEL: Record<Reliability, string> = {
  insuficiente: "Amostra insuficiente",
  baixa: "Confiabilidade baixa",
  media: "Confiabilidade média",
  alta: "Confiabilidade alta",
};

export function computeEventAnalytics(
  matches: QsMatch[],
  ctx: { season: number; eventCode: string; adapter: SeasonAdapter; includePlayoffs?: boolean; lambda?: number; now?: Date },
): EventAnalytics {
  const includePlayoffs = ctx.includePlayoffs ?? false;
  const lambda = ctx.lambda ?? DEFAULT_LAMBDA;
  const obs = observationsFrom(matches, includePlayoffs);
  const teams = [...new Set(obs.flatMap((o) => o.teams))].sort((a, b) => a - b);
  const counted = matches.filter((m) => m.played && (includePlayoffs || m.level === "qual"));

  const solve = (target: Target) => {
    // Componente só entra se todas as observações tiverem o campo.
    if (!obs.length || obs.some((o) => typeof o[target] !== "number")) return null;
    return solveContribution(obs, target, teams, lambda);
  };
  const total = solve("total");
  const opponent = solve("opponent");
  const margin = solve("margin");
  const auto = solve("auto");
  const teleop = solve("teleop");
  const endgame = solve("endgame");
  const noFoul = solve("noFoul");

  const components: EventAnalytics["components"] = [];
  if (auto) components.push("auto");
  if (teleop) components.push("teleop");
  if (endgame) components.push("endgame");
  if (noFoul) components.push("noFoul");

  const scores = obs.map((o) => o.total as number);
  const avgScore = finite(mean(scores));
  let highScore: EventAnalytics["highScore"];
  for (const m of counted) {
    for (const side of ["red", "blue"] as const) {
      const v = m[side].score.total;
      if (v !== undefined && (!highScore || v > highScore.value)) highScore = { value: v, match: m.key, alliance: side };
    }
  }
  const teamsPerAlliance = obs.length ? Math.round(obs.reduce((s, o) => s + o.teams.length, 0) / obs.length) : ctx.adapter.teamsPerAlliance;
  const avgPerRobot = avgScore !== undefined ? avgScore / Math.max(1, teamsPerAlliance) : undefined;

  const teamStats: TeamAnalytics[] = teams.map((team) => {
    const series: TeamAnalytics["series"] = [];
    for (const m of counted) {
      const side = m.red.teams.some((t) => t.team === team && t.onField) ? "red" : m.blue.teams.some((t) => t.team === team && t.onField) ? "blue" : null;
      if (!side) continue;
      const mine = m[side].score.total;
      const theirs = m[side === "red" ? "blue" : "red"].score.total;
      if (mine === undefined || theirs === undefined) continue;
      series.push({ key: m.key, alliance: mine, opponent: theirs, won: m.winner === "tie" ? undefined : m.winner === side });
    }
    const own = series.map((s) => s.alliance);
    const decided = series.filter((s) => s.won !== undefined);
    const wins = decided.filter((s) => s.won).length;
    const ties = series.length - decided.length;
    const last3 = own.slice(-3);
    const opr = total?.values.get(team);
    return {
      team,
      matches: series.length,
      opr,
      dpr: opponent?.values.get(team),
      ccwm: margin?.values.get(team),
      autoOpr: auto?.values.get(team),
      teleopOpr: teleop?.values.get(team),
      endgameOpr: endgame?.values.get(team),
      npOpr: noFoul?.values.get(team),
      winRate: series.length ? (wins + 0.5 * ties) / series.length : undefined,
      avgAlliance: finite(mean(own)),
      highAlliance: own.length ? Math.max(...own) : undefined,
      stdevAlliance: finite(stdev(own)),
      consistency: finite(consistency(own)),
      trend: finite(slope(own)),
      recentDelta: own.length >= 5 ? finite(mean(last3) - mean(own)) : undefined,
      reliability: reliabilityFor(series.length, opr, avgPerRobot),
      series,
    };
  });

  const notes = [...ctx.adapter.notes];
  if (!counted.length) notes.push("Ainda não há partidas com resultado oficial.");
  else if (teamStats.some((t) => t.reliability === "insuficiente")) notes.push("Equipes com menos de 3 partidas aparecem com amostra insuficiente.");
  if (!auto) notes.push("Sem detalhamento por período: Auto e TeleOp OPR indisponíveis neste evento.");

  return {
    season: ctx.season,
    eventCode: ctx.eventCode,
    resultsHash: resultsHash(matches),
    computedAt: (ctx.now ?? new Date()).toISOString(),
    sampleMatches: counted.length,
    teamsPerAlliance,
    residualSe: total?.residualSe,
    avgScore,
    highScore,
    includesPlayoffs: includePlayoffs,
    components,
    teams: teamStats,
    notes,
    adapter: ctx.adapter.id,
  };
}
