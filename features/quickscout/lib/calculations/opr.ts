/**
 * OPR, DPR, CCWM e OPRs por período a partir dos resultados oficiais.
 *
 * Modelo: placar da aliança ≈ soma das contribuições das equipes em campo.
 * Resolvido por mínimos quadrados regularizados (ver linalg.ts), com prior na
 * média por robô: equipes com poucas partidas ficam perto da média do evento
 * em vez de explodir para valores absurdos. Nunca dividimos o placar da
 * aliança pelo número de equipes.
 *
 * Cuidados:
 * - só partidas com resultado; replays já vêm deduplicados (normalize.ts);
 * - equipe que não entrou em campo (no-show / onField=false) sai da linha;
 * - equipe desclassificada continua na linha (o robô jogou e o placar existe);
 * - substitutas (surrogate) entram: o robô jogou de verdade;
 * - por padrão só qualificatórias (playoffs mudam o comportamento das alianças).
 */
import type { MetricEstimate, QsMatch } from "../types";
import { ridgeLeastSquares } from "./linalg";

export type Target = "total" | "auto" | "teleop" | "endgame" | "noFoul" | "opponent" | "margin";

export type Observation = {
  teams: number[];
  total?: number;
  auto?: number;
  teleop?: number;
  endgame?: number;
  noFoul?: number;
  opponent?: number;
  margin?: number;
  matchKey: string;
};

export type OprOptions = {
  /** Força da regularização (≈ partidas "fictícias" na média). */
  lambda?: number;
  includePlayoffs?: boolean;
};

export const DEFAULT_LAMBDA = 0.75;

/** Cada aliança de cada partida jogada vira uma observação. */
export function observationsFrom(matches: QsMatch[], includePlayoffs = false): Observation[] {
  const out: Observation[] = [];
  for (const m of matches) {
    if (!m.played) continue;
    if (m.level === "playoff" && !includePlayoffs) continue;
    for (const side of ["red", "blue"] as const) {
      const me = m[side];
      const opp = m[side === "red" ? "blue" : "red"];
      const teams = me.teams.filter((t) => t.onField && !t.noShow).map((t) => t.team);
      if (!teams.length || me.score.total === undefined || opp.score.total === undefined) continue;
      out.push({
        teams,
        total: me.score.total,
        auto: me.score.auto,
        teleop: me.score.teleop,
        endgame: me.score.endgame,
        noFoul: me.score.noFoul,
        opponent: opp.score.total,
        margin: me.score.total - opp.score.total,
        matchKey: m.key,
      });
    }
  }
  return out;
}

export type OprResult = {
  values: Map<number, MetricEstimate>;
  residualSe: number;
  rows: number;
};

/** Contribuição por equipe para um alvo (total, auto, adversário…). */
export function solveContribution(obs: Observation[], target: Target, teams: number[], lambda = DEFAULT_LAMBDA): OprResult | null {
  const rows = obs.filter((o) => typeof o[target] === "number");
  if (rows.length < 2 || teams.length === 0) return null;
  const index = new Map(teams.map((t, i) => [t, i]));
  const A: number[][] = [];
  const b: number[] = [];
  // prior: média por robô (para margem, zero).
  const robots = rows.reduce((s, o) => s + o.teams.length, 0);
  const sum = rows.reduce((s, o) => s + (o[target] as number), 0);
  const mu = target === "margin" ? 0 : robots ? sum / robots : 0;
  for (const o of rows) {
    const row = new Array<number>(teams.length).fill(0);
    let present = 0;
    for (const t of o.teams) {
      const i = index.get(t);
      if (i !== undefined) {
        row[i] = 1;
        present++;
      }
    }
    if (!present) continue;
    A.push(row);
    b.push((o[target] as number) - present * mu);
  }
  if (A.length < 2) return null;
  const res = ridgeLeastSquares(A, b, lambda);
  const dof = Math.max(1, res.rows - Math.min(res.cols, res.rows - 1));
  const sigma2 = res.rss / dof;
  const values = new Map<number, MetricEstimate>();
  teams.forEach((t, i) => {
    values.set(t, { value: mu + res.x[i], se: Math.sqrt(Math.max(0, sigma2 * res.covDiag[i])) });
  });
  return { values, residualSe: Math.sqrt(sigma2), rows: res.rows };
}

/** Atalho: OPR de cada equipe (placar total). */
export function computeOpr(matches: QsMatch[], opts: OprOptions = {}) {
  const obs = observationsFrom(matches, opts.includePlayoffs);
  const teams = [...new Set(obs.flatMap((o) => o.teams))].sort((a, b) => a - b);
  return solveContribution(obs, "total", teams, opts.lambda);
}
