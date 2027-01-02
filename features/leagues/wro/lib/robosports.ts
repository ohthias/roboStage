/**
 * RoboSports, Double Tennis: um jogo são três partidas entre as mesmas equipes.
 * Bola laranja na sua metade vale +1, roxa vale -2, e MENOS pontos vence.
 *
 * Fontes: WRO-{2024,2025,2026}-RoboSports-Double-Tennis-General-Rules.pdf.
 */
export type Side = "nos" | "eles";
export const SIDE_LABEL: Record<Side, string> = { nos: "Nossa equipe", eles: "Adversária" };

export type RoboSportsGame = {
  id: string;
  season: number;
  /** Bolas laranja em jogo. */
  orange: number;
  /** Bola no meio, que só conta se sair do lugar (2026). */
  middle: boolean;
  /** Duração sorteada entre 1 e 2 minutos (2026); antes, 2 minutos. */
  randomTime: boolean;
  rulesUrl: string;
};

const game = (season: number, orange: number, novo: boolean): RoboSportsGame => ({
  id: `rs-${season}`,
  season,
  orange,
  middle: novo,
  randomTime: novo,
  rulesUrl: `https://wro-association.org/wp-content/uploads/WRO-${season}-RoboSports-Double-Tennis-General-Rules.pdf`,
});

export const ROBOSPORTS: RoboSportsGame[] = [game(2026, 9, true), game(2025, 8, false), game(2024, 8, false)];
export const robosportsOf = (season: number) => ROBOSPORTS.find((g) => g.season === season);
export const PURPLE = 2;
export const MATCHES = 3;
export const BEST = -2 * PURPLE;

export type TennisMatch = {
  /** Bolas na NOSSA metade. As outras estão na metade adversária. */
  orange?: number;
  purple?: number;
  /** 2026: a bola do meio não saiu do lugar. */
  middleStill?: boolean;
  /** Quem perdeu por infração: a partida fecha no pior placar contra o melhor. */
  forfeit?: Side;
};

/** Laranjas que contam na partida. */
export const orangeInPlay = (g: RoboSportsGame, m: TennisMatch) => g.orange - (g.middle && m.middleStill ? 1 : 0);

export type MatchResult = { nos: number; eles: number; winner: Side | "empate" };

/** Placar da partida; `null` enquanto faltam respostas. */
export function scoreTennis(g: RoboSportsGame, m: TennisMatch): MatchResult | null {
  if (m.forfeit) {
    const lost = { nos: m.forfeit === "nos" ? g.orange : BEST, eles: m.forfeit === "eles" ? g.orange : BEST };
    return { ...lost, winner: m.forfeit === "nos" ? "eles" : "nos" };
  }
  if (m.orange === undefined || m.purple === undefined) return null;
  const total = orangeInPlay(g, m);
  const orange = Math.min(total, Math.max(0, m.orange));
  const nos = orange - 2 * m.purple;
  const eles = total - orange - 2 * (PURPLE - m.purple);
  return { nos, eles, winner: nos < eles ? "nos" : nos > eles ? "eles" : "empate" };
}

export type GameResult = { wins: Record<Side, number>; played: number; winner: Side | "empate" | null; points: Record<Side, number> };

/** Resultado do jogo: vence quem ganhar mais partidas. 3 pontos, ou 1 para cada no empate. */
export function scoreTennisGame(g: RoboSportsGame, matches: readonly TennisMatch[]): GameResult {
  const results = matches.map((m) => scoreTennis(g, m)).filter((r): r is MatchResult => r !== null);
  const wins = { nos: results.filter((r) => r.winner === "nos").length, eles: results.filter((r) => r.winner === "eles").length };
  const played = results.length;
  // Com duas vitórias, a terceira partida não muda o resultado.
  const decided = played === MATCHES || Math.max(wins.nos, wins.eles) === 2;
  const winner = !decided ? null : wins.nos > wins.eles ? "nos" : wins.eles > wins.nos ? "eles" : "empate";
  return {
    wins,
    played,
    winner,
    points: winner === "empate" ? { nos: 1, eles: 1 } : { nos: winner === "nos" ? 3 : 0, eles: winner === "eles" ? 3 : 0 },
  };
}
