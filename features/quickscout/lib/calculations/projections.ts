/**
 * Projeções estatísticas de partidas. Só existem quando todas as equipes têm
 * amostra mínima; nunca são apresentadas como resultado oficial.
 */
import { MIN_MATCHES_FOR_PROJECTION } from "../constants";
import type { EventAnalytics, MatchProjection, TeamAnalytics } from "../types";
import { normalCdf } from "./stats";

export function analyticsIndex(a?: EventAnalytics | null) {
  return new Map((a?.teams ?? []).map((t) => [t.team, t]));
}

function side(teams: number[], idx: Map<number, TeamAnalytics>) {
  let mu = 0;
  let varSum = 0;
  for (const n of teams) {
    const t = idx.get(n);
    if (!t?.opr || t.matches < MIN_MATCHES_FOR_PROJECTION) return null;
    mu += t.opr.value;
    varSum += (t.opr.se ?? 0) ** 2;
  }
  return { mu, varSum };
}

/** Projeção de um confronto entre duas alianças (listas de equipes). */
export function projectMatch(red: number[], blue: number[], analytics?: EventAnalytics | null): MatchProjection | null {
  if (!analytics || !red.length || !blue.length) return null;
  const idx = analyticsIndex(analytics);
  const r = side(red, idx);
  const b = side(blue, idx);
  if (!r || !b) return null;
  // Variação da partida: resíduo do modelo + incerteza das estimativas.
  const resid = (analytics.residualSe ?? 0) ** 2;
  const vr = resid + r.varSum;
  const vb = resid + b.varSum;
  const spread = Math.sqrt(Math.max(1, (vr + vb) / 2));
  const z = (r.mu - b.mu) / Math.sqrt(Math.max(1, vr + vb));
  // Nunca 0% ou 100%: partida de robô tem imprevisto.
  const p = Math.min(0.95, Math.max(0.05, normalCdf(z)));
  return { red: Math.max(0, r.mu), blue: Math.max(0, b.mu), redWinProb: p, spread, basis: "opr" };
}
