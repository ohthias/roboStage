/**
 * Simulador de alianças: ranking explicável de potenciais parceiros, seleção
 * simulada e confrontos. Evolução do simulador do antigo FTC Scouting, agora
 * só com dados oficiais e independente da temporada.
 *
 * O que NÃO fazemos: atribuir mecanismos, capacidades ou compatibilidade
 * física aos robôs. Tudo aqui é estatística sobre placares oficiais.
 */
import type { EventAnalytics, QsAlliance, QsRanking, TeamAnalytics } from "../types";
import { MIN_MATCHES_FOR_PROJECTION } from "../constants";
import { projectMatch } from "./projections";
import { percentile } from "./stats";

export type Criterion = "auto" | "teleop" | "consistency" | "recent" | "offense";

export const CRITERIA: { key: Criterion; label: string; metric: string }[] = [
  { key: "auto", label: "Autônomo", metric: "Auto OPR" },
  { key: "teleop", label: "TeleOp", metric: "TeleOp OPR" },
  { key: "consistency", label: "Consistência", metric: "consistência dos placares" },
  { key: "recent", label: "Desempenho recente", metric: "últimas 3 partidas" },
  { key: "offense", label: "Contribuição ofensiva", metric: "OPR" },
];

export type Weights = Record<Criterion, number>;

export const PRESETS: { key: string; label: string; weights: Weights }[] = [
  { key: "equilibrado", label: "Equilibrado", weights: { auto: 2, teleop: 2, consistency: 2, recent: 1, offense: 3 } },
  { key: "auto", label: "Foco no autônomo", weights: { auto: 5, teleop: 1, consistency: 1, recent: 1, offense: 2 } },
  { key: "teleop", label: "Foco no TeleOp", weights: { auto: 1, teleop: 5, consistency: 1, recent: 1, offense: 2 } },
  { key: "consistencia", label: "Foco na consistência", weights: { auto: 1, teleop: 1, consistency: 5, recent: 2, offense: 1 } },
];

/** Valor bruto de cada critério para uma equipe (undefined = sem dado). */
export function criterionValue(t: TeamAnalytics, c: Criterion): number | undefined {
  switch (c) {
    case "auto":
      return t.autoOpr?.value;
    case "teleop":
      return t.teleopOpr?.value;
    case "consistency":
      return t.consistency;
    case "recent":
      return t.recentDelta;
    case "offense":
      return t.opr?.value;
  }
}

export type PartnerReason = { criterion: Criterion; text: string; percentile: number; contribution: number };

export type PartnerScore = {
  team: number;
  score: number;
  /** Placar conjunto projetado (OPR nossa + OPR do parceiro). */
  joint?: number;
  reasons: PartnerReason[];
  missing: Criterion[];
  reliability: TeamAnalytics["reliability"];
  selected?: { alliance: number; role: "capitã" | "escolhida" };
};

const pctText = (p: number) => {
  if (p >= 0.9) return "entre os 10% melhores do evento";
  if (p >= 0.75) return "no quartil superior do evento";
  if (p >= 0.5) return "acima da mediana do evento";
  if (p >= 0.25) return "abaixo da mediana do evento";
  return "no quartil inferior do evento";
};

/** Quem já está em uma aliança oficial. */
export function selectedTeams(alliances: QsAlliance[]) {
  const map = new Map<number, { alliance: number; role: "capitã" | "escolhida" }>();
  for (const a of alliances) {
    if (a.captain) map.set(a.captain, { alliance: a.number, role: "capitã" });
    for (const p of a.picks) map.set(p, { alliance: a.number, role: "escolhida" });
  }
  return map;
}

/**
 * Pontua cada candidato pelos percentis ponderados dos critérios. Critério
 * sem dado não conta (o peso é redistribuído) e aparece em `missing`.
 */
export function rankPartners(
  me: number | undefined,
  analytics: EventAnalytics,
  weights: Weights,
  opts: { alliances?: QsAlliance[]; minMatches?: number } = {},
): PartnerScore[] {
  const minMatches = opts.minMatches ?? 1;
  const pool = analytics.teams.filter((t) => t.matches >= minMatches);
  const selected = selectedTeams(opts.alliances ?? []);
  const columns = Object.fromEntries(
    CRITERIA.map((c) => [c.key, pool.map((t) => criterionValue(t, c.key)).filter((v): v is number => v !== undefined)]),
  ) as Record<Criterion, number[]>;
  const mine = analytics.teams.find((t) => t.team === me);

  return pool
    .filter((t) => t.team !== me)
    .map((t) => {
      let total = 0;
      let wsum = 0;
      const reasons: PartnerReason[] = [];
      const missing: Criterion[] = [];
      for (const c of CRITERIA) {
        const w = weights[c.key] ?? 0;
        if (w <= 0) continue;
        const v = criterionValue(t, c.key);
        if (v === undefined || columns[c.key].length < 2) {
          missing.push(c.key);
          continue;
        }
        const p = percentile(v, columns[c.key]);
        total += w * p;
        wsum += w;
        reasons.push({ criterion: c.key, percentile: p, contribution: w * p, text: `${c.metric} ${pctText(p)}` });
      }
      reasons.sort((a, b) => b.contribution - a.contribution);
      const joint = mine?.opr && t.opr ? mine.opr.value + t.opr.value : undefined;
      return {
        team: t.team,
        score: wsum ? total / wsum : 0,
        joint,
        reasons,
        missing,
        reliability: t.reliability,
        selected: selected.get(t.team),
      };
    })
    .sort((a, b) => b.score - a.score || (b.joint ?? 0) - (a.joint ?? 0) || a.team - b.team);
}

export type SimulatedAlliance = { seed: number; captain: number; picks: number[]; projected?: number };

/**
 * Seleção simulada: capitão da vez = equipe mais bem ranqueada ainda livre
 * (ranking oficial); cada capitão escolhe o melhor parceiro disponível pelos
 * pesos escolhidos. Se já houver alianças oficiais, use-as em vez disto.
 */
export function simulateSelection(
  rankings: QsRanking[],
  analytics: EventAnalytics,
  weights: Weights,
  opts: { alliances: number; picks: number; forced?: Record<number, number> },
): SimulatedAlliance[] {
  const free = rankings.filter((r) => r.rank > 0).sort((a, b) => a.rank - b.rank).map((r) => r.team);
  const idx = new Map(analytics.teams.map((t) => [t.team, t]));
  const out: SimulatedAlliance[] = [];
  for (let seed = 1; seed <= opts.alliances && free.length; seed++) {
    const captain = free.shift()!;
    const picks: number[] = [];
    for (let k = 0; k < opts.picks && free.length; k++) {
      const forced = k === 0 ? opts.forced?.[captain] : undefined;
      let pick = forced && free.includes(forced) ? forced : undefined;
      if (!pick) {
        const avail = new Set(free);
        const ranked = rankPartners(captain, { ...analytics, teams: analytics.teams.filter((t) => avail.has(t.team) || t.team === captain) }, weights);
        pick = ranked[0]?.team ?? free[0];
      }
      picks.push(pick);
      free.splice(free.indexOf(pick), 1);
    }
    const members = [captain, ...picks];
    const oprs = members.map((n) => idx.get(n)?.opr?.value);
    const projected = oprs.every((v) => v !== undefined) ? (oprs as number[]).reduce((s, v) => s + v, 0) : undefined;
    out.push({ seed, captain, picks, projected });
  }
  return out;
}

/** Confronto entre duas alianças quaisquer (usa só as 2 melhores por OPR, o que joga em campo). */
export function simulateMatchup(red: number[], blue: number[], analytics: EventAnalytics, onField: number) {
  const best = (list: number[]) =>
    [...list]
      .sort((a, b) => (analytics.teams.find((t) => t.team === b)?.opr?.value ?? 0) - (analytics.teams.find((t) => t.team === a)?.opr?.value ?? 0))
      .slice(0, onField);
  const r = best(red);
  const b = best(blue);
  return { red: r, blue: b, projection: projectMatch(r, b, analytics) };
}

export const enoughForProjection = (t?: TeamAnalytics) => !!t?.opr && t.matches >= MIN_MATCHES_FOR_PROJECTION;
