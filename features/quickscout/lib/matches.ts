/** Utilidades puras sobre partidas (agenda da equipe, próxima partida, atraso). */
import type { QsMatch } from "./types";

export const teamsOf = (m: QsMatch, side: "red" | "blue") => m[side].teams.map((t) => t.team);

export function sideOf(m: QsMatch, team: number): "red" | "blue" | null {
  if (m.red.teams.some((t) => t.team === team)) return "red";
  if (m.blue.teams.some((t) => t.team === team)) return "blue";
  return null;
}

export const teamMatches = (matches: QsMatch[], team: number) => matches.filter((m) => sideOf(m, team) !== null);

/** Próxima partida não jogada da equipe, na ordem da agenda. */
export function nextMatchFor(matches: QsMatch[], team: number): QsMatch | undefined {
  return teamMatches(matches, team).find((m) => !m.played);
}

/** Próximas partidas do evento (não jogadas), na ordem. */
export const upcoming = (matches: QsMatch[], n = 5) => matches.filter((m) => !m.played).slice(0, n);

export const recent = (matches: QsMatch[], n = 5) =>
  matches
    .filter((m) => m.played)
    .slice(-n)
    .reverse();

/**
 * Atraso médio da agenda: compara horário programado e real das últimas
 * partidas jogadas. `undefined` quando não há dado para estimar.
 */
export function scheduleDelayMs(matches: QsMatch[], sample = 3): number | undefined {
  const done = matches.filter((m) => m.played && m.scheduledUtc && m.actualUtc).slice(-sample);
  if (!done.length) return undefined;
  const diffs = done.map((m) => Date.parse(m.actualUtc!) - Date.parse(m.scheduledUtc!));
  return diffs.reduce((s, d) => s + d, 0) / diffs.length;
}

export type MatchEta = {
  /** Horário programado oficial. */
  scheduledUtc?: string;
  /** Estimativa ajustada pelo atraso observado (não oficial). */
  estimatedUtc?: string;
  /** Minutos até a estimativa (negativo = já deveria ter começado). */
  minutes?: number;
  /** Agenda sem horário, ou estimativa pouco confiável. */
  uncertain: boolean;
  delayMin?: number;
};

export function matchEta(m: QsMatch, matches: QsMatch[], now: number): MatchEta {
  if (!m.scheduledUtc) return { uncertain: true };
  const delay = scheduleDelayMs(matches);
  const est = Date.parse(m.scheduledUtc) + (delay ?? 0);
  const minutes = Math.round((est - now) / 60000);
  return {
    scheduledUtc: m.scheduledUtc,
    estimatedUtc: new Date(est).toISOString(),
    minutes,
    // Sem atraso medido, ou estimativa no passado: não mostramos contagem como se fosse precisa.
    uncertain: delay === undefined || minutes < 0,
    delayMin: delay !== undefined ? Math.round(delay / 60000) : undefined,
  };
}

/** Parceiros e adversários de uma equipe em uma partida. */
export function matchRoles(m: QsMatch, team: number) {
  const side = sideOf(m, team);
  if (!side) return null;
  const other = side === "red" ? "blue" : "red";
  return { side, partners: teamsOf(m, side).filter((t) => t !== team), opponents: teamsOf(m, other) };
}
