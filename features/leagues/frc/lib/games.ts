/**
 * Jogos da FRC em dados puros: períodos da partida, ações, bônus e faltas.
 * O cronômetro (`match-clock.ts`), a conta (`scoring.ts`) e as telas leem daqui.
 *
 * BIOCORE (2027): o jogo sai no kickoff. Para colocar no ar, escreva o objeto
 * `BIOCORE` neste formato e ponha em primeiro em `GAMES`. O resto se monta
 * sozinho. O que for regra nova (ex.: outro jeito de ligar um alvo) entra em
 * `match-clock.ts`.
 *
 * REBUILT (2026): manual da FIRST, tabelas 6-2 a 6-6, valores de regional.
 */

export type Alliance = "red" | "blue";
export const ALLIANCES: readonly Alliance[] = ["red", "blue"];
export const ALLIANCE_LABEL: Record<Alliance, string> = { red: "Vermelha", blue: "Azul" };

/** De quem é o alvo ativo: `first` é a aliança que começa ativa quando eles se alternam. */
export type HubRule = "both" | "first" | "second" | "none";

export type Period = {
  id: string;
  label: string;
  seconds: number;
  /** `gap` não aparece no relógio oficial (a troca entre AUTO e TELEOP). */
  kind: "auto" | "gap" | "teleop";
  hub: HubRule;
  hint: string;
};

export type Action = {
  id: string;
  label: string;
  hint?: string;
  period: "auto" | "teleop";
  points: number;
  max: number;
  /** Ações do mesmo grupo dividem o limite `POOL` (um robô só ocupa um nível). */
  pool?: { id: string; max: number };
  /** Contagem alta: ganha botões de +5 e +10. */
  bulk?: boolean;
  /** Medida usada nos bônus de ranking. */
  metric?: string;
};

export type Bonus = {
  id: string;
  label: string;
  text: string;
  metric: string;
  /** Conta objetos ou soma pontos da medida. */
  of: "count" | "points";
  threshold: number;
  rp: number;
};

export type Foul = { id: string; label: string; points: number };

export type FrcGame = {
  id: string;
  name: string;
  season: number;
  summary: string;
  periods: Period[];
  actions: Action[];
  bonuses: Bonus[];
  fouls: Foul[];
  win: number;
  tie: number;
  /** O alvo que se alterna entre as alianças, se o jogo tiver um. */
  hub?: { name: string; rule: string };
  manualUrl: string;
};

const TOWER_AUTO = { id: "torre-auto", max: 2 };
const TOWER_TELEOP = { id: "torre-teleop", max: 3 };

export const REBUILT: FrcGame = {
  id: "rebuilt",
  name: "REBUILT",
  season: 2026,
  summary: "Lance FUEL no HUB enquanto ele está ativo e escale a TOWER no fim.",
  periods: [
    { id: "auto", label: "AUTO", seconds: 20, kind: "auto", hub: "both", hint: "Ninguém encosta nos controles" },
    { id: "troca", label: "Troca", seconds: 3, kind: "gap", hub: "both", hint: "Peguem os controles" },
    { id: "transicao", label: "Transição", seconds: 10, kind: "teleop", hub: "both", hint: "Os dois HUBs ativos" },
    { id: "turno-1", label: "Turno 1", seconds: 25, kind: "teleop", hub: "first", hint: "Um HUB ativo" },
    { id: "turno-2", label: "Turno 2", seconds: 25, kind: "teleop", hub: "second", hint: "O HUB ativo trocou" },
    { id: "turno-3", label: "Turno 3", seconds: 25, kind: "teleop", hub: "first", hint: "O HUB ativo trocou" },
    { id: "turno-4", label: "Turno 4", seconds: 25, kind: "teleop", hub: "second", hint: "O HUB ativo trocou" },
    { id: "fim", label: "Fim de jogo", seconds: 30, kind: "teleop", hub: "both", hint: "Os dois HUBs ativos. Hora de escalar" },
  ],
  actions: [
    { id: "fuel-auto", label: "FUEL no HUB", period: "auto", points: 1, max: 999, bulk: true, metric: "fuel" },
    { id: "torre-auto", label: "Robôs no nível 1 da TOWER", hint: "No máximo dois no AUTO.", period: "auto", points: 15, max: 2, pool: TOWER_AUTO, metric: "tower" },
    { id: "fuel-teleop", label: "FUEL no HUB ativo", hint: "No HUB inativo, não vale ponto.", period: "teleop", points: 1, max: 999, bulk: true, metric: "fuel" },
    { id: "torre-1", label: "Robôs no nível 1", period: "teleop", points: 10, max: 3, pool: TOWER_TELEOP, metric: "tower" },
    { id: "torre-2", label: "Robôs no nível 2", period: "teleop", points: 20, max: 3, pool: TOWER_TELEOP, metric: "tower" },
    { id: "torre-3", label: "Robôs no nível 3", period: "teleop", points: 30, max: 3, pool: TOWER_TELEOP, metric: "tower" },
  ],
  bonuses: [
    { id: "energized", label: "Energized", text: "100 FUEL no HUB ativo", metric: "fuel", of: "count", threshold: 100, rp: 1 },
    { id: "supercharged", label: "Supercharged", text: "360 FUEL no HUB ativo", metric: "fuel", of: "count", threshold: 360, rp: 1 },
    { id: "traversal", label: "Traversal", text: "50 pontos de TOWER", metric: "tower", of: "points", threshold: 50, rp: 1 },
  ],
  fouls: [
    { id: "minor", label: "Minor foul", points: 5 },
    { id: "major", label: "Major foul", points: 15 },
  ],
  win: 3,
  tie: 1,
  hub: { name: "HUB", rule: "Quem marca mais FUEL no AUTO começa o turno 1 com o HUB inativo. Se empatar, a arena sorteia." },
  manualUrl: "https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf",
};

/** O primeiro é o padrão do pontuador e do cronômetro. */
export const GAMES: FrcGame[] = [REBUILT];
export const gameById = (id: unknown) => GAMES.find((g) => g.id === id);
