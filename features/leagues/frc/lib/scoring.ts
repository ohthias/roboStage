import { ALLIANCES, type Action, type Alliance, type FrcGame, type Measures } from "./games";

/** Contagens de uma aliança. `fouls` são as faltas que ELA cometeu. */
export type Sheet = { counts: Record<string, number>; fouls: Record<string, number> };
/** `coop`: a Coopertition marcada à mão, nos jogos em que ela não sai das contagens. */
export type Match = Record<Alliance, Sheet> & { coop?: boolean };

export const emptySheet = (): Sheet => ({ counts: {}, fouls: {} });
export const emptyMatch = (): Match => ({ red: emptySheet(), blue: emptySheet() });

const int = (n: unknown, max: number) => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0;
};

/** Contagens válidas: respeita o máximo de cada ação e o limite do grupo. */
export function validCounts(game: FrcGame, sheet: Sheet): Record<string, number> {
  const left: Record<string, number> = {};
  return Object.fromEntries(
    game.actions.map((a) => {
      let n = int(sheet.counts[a.id], a.max);
      if (a.pool) {
        const room = left[a.pool.id] ?? a.pool.max;
        n = Math.min(n, room);
        left[a.pool.id] = room - n;
      }
      return [a.id, n];
    }),
  );
}

/** Até quanto a ação pode ir com o que as outras do grupo já usam. */
export function roomFor(game: FrcGame, sheet: Sheet, action: Action): number {
  if (!action.pool) return action.max;
  const counts = validCounts(game, sheet);
  const used = game.actions.filter((a) => a.pool?.id === action.pool!.id && a.id !== action.id).reduce((s, a) => s + counts[a.id], 0);
  return Math.min(action.max, action.pool.max - used);
}

export function setCount(game: FrcGame, sheet: Sheet, action: Action, value: number): Sheet {
  return { ...sheet, counts: { ...sheet.counts, [action.id]: int(value, roomFor(game, sheet, action)) } };
}

export type AllianceResult = {
  auto: number;
  teleop: number;
  /** Pontos recebidos pelas faltas da outra aliança. */
  fouls: number;
  total: number;
  bonuses: { id: string; value: number; target: number; done: boolean }[];
  outcome: "win" | "tie" | "loss";
  rp: number;
};

const measure = (game: FrcGame, sheet: Sheet): Omit<Measures, "coop"> => {
  const counts = validCounts(game, sheet);
  const sum = (metric: string, points: boolean) =>
    game.actions.filter((a) => a.metrics?.includes(metric)).reduce((s, a) => s + counts[a.id] * (points ? a.points : 1), 0);
  return { count: (m) => sum(m, false), points: (m) => sum(m, true) };
};

/** A Coopertition foi alcançada na partida? */
export const hasCoop = (game: FrcGame, match: Match): boolean =>
  !!game.coop && (game.coop.from ? game.coop.from(measure(game, match.red), measure(game, match.blue)) : !!match.coop);

export function scoreMatch(game: FrcGame, match: Match): Record<Alliance, AllianceResult> {
  const coop = hasCoop(game, match);
  const part = (a: Alliance) => {
    const counts = validCounts(game, match[a]);
    const sum = (period: Action["period"]) =>
      game.actions.filter((x) => x.period === period).reduce((s, x) => s + x.points * counts[x.id], 0);
    const rival = match[a === "red" ? "blue" : "red"];
    const fouls = game.fouls.reduce((s, f) => s + f.points * int(rival.fouls[f.id], 99), 0);
    const measures = { ...measure(game, match[a]), coop };
    const bonuses = game.bonuses.map((b) => ({ id: b.id, ...b.check(measures) }));
    const auto = sum("auto");
    const teleop = sum("teleop");
    return { auto, teleop, fouls, bonuses, total: auto + teleop + fouls };
  };
  const parts = { red: part("red"), blue: part("blue") };
  return Object.fromEntries(
    ALLIANCES.map((a) => {
      const diff = parts[a].total - parts[a === "red" ? "blue" : "red"].total;
      const outcome = diff > 0 ? "win" : diff < 0 ? "loss" : "tie";
      const earned = game.bonuses.reduce((s, b, i) => s + (parts[a].bonuses[i].done ? b.rp : 0), 0);
      return [a, { ...parts[a], outcome, rp: earned + (outcome === "win" ? game.win : outcome === "tie" ? game.tie : 0) }];
    }),
  ) as Record<Alliance, AllianceResult>;
}

/** Pontos de um cartão do pontuador. */
export function cardPoints(game: FrcGame, sheet: Sheet, card: string): number {
  const counts = validCounts(game, sheet);
  return game.actions.filter((a) => a.card === card).reduce((s, a) => s + a.points * counts[a.id], 0);
}

export const isEmpty = (m: Match) =>
  ALLIANCES.every((a) => [...Object.values(m[a].counts), ...Object.values(m[a].fouls)].every((n) => !n));

export const formatClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
