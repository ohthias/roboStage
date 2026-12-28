/** O que fica no navegador: jogadas em andamento e estatísticas por modo. */
import { isDay, previousDay } from "./days";
import { HINT, MAX_ROWS, MODE_KEYS, type Mode } from "./game";

export const STORAGE_KEY = "torque:v1";

export type Stats = {
  played: number;
  won: number;
  streak: number;
  best: number;
  /** vitórias por número de linhas usadas */
  dist: number[];
  /** último dia contado */
  last: string | null;
};
/** `games`: jogadas por jogo ("facil:2026-12-27", "turma:Ab3…"). As marcas vêm sempre do servidor. */
export type Progress = { games: Record<string, string[]>; stats: Record<Mode, Stats> };

export const emptyStats = (): Stats => ({ played: 0, won: 0, streak: 0, best: 0, dist: Array<number>(MAX_ROWS).fill(0), last: null });

/** O mesmo dia nunca conta duas vezes. */
export function addResult(s: Stats, day: string, won: boolean, used: number): Stats {
  if (s.last && s.last >= day) return s;
  const kept = s.last === previousDay(day) ? s.streak : 0;
  const streak = won ? kept + 1 : 0;
  return {
    played: s.played + 1,
    won: s.won + (won ? 1 : 0),
    streak,
    best: Math.max(s.best, streak),
    dist: won ? s.dist.with(used - 1, s.dist[used - 1] + 1) : s.dist,
    last: day,
  };
}

/** A sequência só vale se o último jogo foi hoje ou ontem. */
export const currentStreak = (s: Stats, today: string) => (s.last === today || s.last === previousDay(today) ? s.streak : 0);

export const dailyId = (mode: Mode, day: string) => `${mode}:${day}`;
/** O fim do código é a assinatura: basta para distinguir um link do outro. */
export const classId = (code: string) => `turma:${code.slice(-16)}`;

const CLASS_GAMES = 20;
/** Guarda as jogadas e descarta os dias que já não podem ser jogados. */
export function saveMoves(p: Progress, id: string, moves: string[], today: string): Progress {
  const { [id]: _, ...others } = p.games;
  const all = Object.entries(others);
  const daily = all.filter(([k]) => !k.startsWith("turma:") && k.slice(-10) >= previousDay(today));
  const classes = all.filter(([k]) => k.startsWith("turma:")).slice(-(CLASS_GAMES - 1));
  return { ...p, games: Object.fromEntries([...daily, ...classes, [id, moves]]) };
}

/* -------------------------------- leitura -------------------------------- */

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

function readStats(raw: unknown): Stats {
  if (!isObj(raw)) return emptyStats();
  const dist = Array.isArray(raw.dist) ? raw.dist : [];
  return {
    played: count(raw.played),
    won: count(raw.won),
    streak: count(raw.streak),
    best: count(raw.best),
    dist: emptyStats().dist.map((_, i) => count(dist[i])),
    last: isDay(raw.last) ? raw.last : null,
  };
}

const isMoves = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.length <= MAX_ROWS && v.every((m) => m === HINT || (typeof m === "string" && /^[a-z]{5,10}$/.test(m)));

/** O que veio do navegador pode estar velho ou estragado. */
export function readProgress(raw: unknown): Progress {
  const { games, stats } = isObj(raw) ? raw : {};
  const byMode = isObj(stats) ? stats : {};
  // Antes havia um jogo só por dia, com estatística única: ela segue no médio.
  const single = "played" in byMode;
  return {
    games: Object.fromEntries(Object.entries(isObj(games) ? games : {}).filter((e): e is [string, string[]] => isMoves(e[1]))),
    stats: Object.fromEntries(MODE_KEYS.map((m) => [m, readStats(single ? m === "medio" && byMode : byMode[m])])) as Record<Mode, Stats>,
  };
}
