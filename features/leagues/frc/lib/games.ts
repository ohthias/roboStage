/**
 * Jogos da FRC em dados puros: períodos da partida, ações, bônus e faltas.
 * O cronômetro (`match-clock.ts`), a conta (`scoring.ts`) e as telas leem daqui.
 *
 * BIOCORE (2027): o jogo sai no kickoff. Para colocar no ar, escreva o objeto
 * `BIOCORE` neste formato e ponha em primeiro em `GAMES`. O resto se monta
 * sozinho. O que for regra nova (ex.: outro jeito de ligar um alvo) entra em
 * `match-clock.ts`.
 *
 * Fontes: manuais da FIRST, com valores de regional na última versão.
 * REBUILT (2026), tabelas 6-2 a 6-6. REEFSCAPE (2025), seção 6 V13: as metas de
 * CORAL e BARGE subiram de 5 e 14 para 7 e 16 durante a temporada.
 * CRESCENDO (2024), tabela 6-2.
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
  /** Cartão do pontuador em que a ação aparece (`FrcGame.cards`). */
  card: string;
  points: number;
  max: number;
  /** Ações do mesmo grupo dividem o limite `POOL` (um robô só ocupa um nível). */
  pool?: { id: string; max: number };
  /** Medidas que a ação alimenta, usadas nos bônus de ranking. */
  metrics?: string[];
};

/** O que uma aliança somou, para os bônus: objetos e pontos por medida. */
export type Measures = { count: (metric: string) => number; points: (metric: string) => number; coop: boolean };

export type Bonus = {
  id: string;
  label: string;
  text: string;
  rp: number;
  /** `value` de `target` vira a barra da tela; `done` pode exigir mais do que a barra mostra. */
  check: (m: Measures) => { value: number; target: number; done: boolean };
};

export type Foul = { id: string; label: string; points: number };

export type FrcGame = {
  id: string;
  name: string;
  season: number;
  summary: string;
  periods: Period[];
  /** Os cartões, na ordem da tela. O código segue o período: A (AUTO) e T (TELEOP). */
  cards: { id: string; title: string }[];
  actions: Action[];
  bonuses: Bonus[];
  fouls: Foul[];
  win: number;
  tie: number;
  /** Coopertition: marcada à mão ou calculada pelas contagens das duas alianças. */
  coop?: { label: string; text: string; from?: (red: Omit<Measures, "coop">, blue: Omit<Measures, "coop">) => boolean };
  /** O alvo que se alterna entre as alianças, se o jogo tiver um. */
  hub?: { name: string; rule: string };
  manualUrl: string;
};

const atLeast = (value: number, target: number) => ({ value, target, done: value >= target });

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
  cards: [
    { id: "A1", title: "FUEL no AUTO" },
    { id: "A2", title: "TOWER no AUTO" },
    { id: "T1", title: "FUEL no TELEOP" },
    { id: "T2", title: "TOWER no fim" },
  ],
  actions: [
    { id: "fuel-auto", card: "A1", label: "FUEL no HUB", period: "auto", points: 1, max: 999, metrics: ["fuel"] },
    { id: "torre-auto", card: "A2", label: "Robôs no nível 1 da TOWER", hint: "No máximo dois no AUTO.", period: "auto", points: 15, max: 2, pool: TOWER_AUTO, metrics: ["tower"] },
    { id: "fuel-teleop", card: "T1", label: "FUEL no HUB ativo", hint: "No HUB inativo, não vale ponto.", period: "teleop", points: 1, max: 999, metrics: ["fuel"] },
    { id: "torre-1", card: "T2", label: "Robôs no nível 1", period: "teleop", points: 10, max: 3, pool: TOWER_TELEOP, metrics: ["tower"] },
    { id: "torre-2", card: "T2", label: "Robôs no nível 2", period: "teleop", points: 20, max: 3, pool: TOWER_TELEOP, metrics: ["tower"] },
    { id: "torre-3", card: "T2", label: "Robôs no nível 3", period: "teleop", points: 30, max: 3, pool: TOWER_TELEOP, metrics: ["tower"] },
  ],
  bonuses: [
    { id: "energized", label: "Energized", text: "100 FUEL no HUB ativo", rp: 1, check: (m) => atLeast(m.count("fuel"), 100) },
    { id: "supercharged", label: "Supercharged", text: "360 FUEL no HUB ativo", rp: 1, check: (m) => atLeast(m.count("fuel"), 360) },
    { id: "traversal", label: "Traversal", text: "50 pontos de TOWER", rp: 1, check: (m) => atLeast(m.points("tower"), 50) },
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

/** AUTO de 15 s e TELEOP de 2:15, iguais em 2024 e 2025. */
const PERIODS_2MIN30: Period[] = [
  { id: "auto", label: "AUTO", seconds: 15, kind: "auto", hub: "none", hint: "Ninguém encosta nos controles" },
  { id: "troca", label: "Troca", seconds: 3, kind: "gap", hub: "none", hint: "Peguem os controles" },
  { id: "teleop", label: "TELEOP", seconds: 115, kind: "teleop", hub: "none", hint: "Pilotos no comando" },
  { id: "fim", label: "Últimos 20 s", seconds: 20, kind: "teleop", hub: "none", hint: "Hora de subir" },
];

/* ------------------------------------------------------ REEFSCAPE 2025 */

const LEVELS = ["l1", "l2", "l3", "l4"] as const;
const CORAL_POINTS = { l1: [3, 2], l2: [4, 3], l3: [6, 4], l4: [7, 5] } as const;
/** O recife tem 12 galhos por nível, e cada galho recebe um CORAL. A calha (L1) não tem esse limite. */
const coral = (period: "auto" | "teleop"): Action[] =>
  LEVELS.map((l) => ({
    id: `coral-${l}-${period}`,
    card: period === "auto" ? "A2" : "T1",
    label: l === "l1" ? "CORAL na calha (L1)" : `CORAL no ${l.toUpperCase()}`,
    period,
    points: CORAL_POINTS[l][period === "auto" ? 0 : 1],
    max: l === "l1" ? 60 : 12,
    ...(l === "l1" ? {} : { pool: { id: `coral-${l}`, max: 12 } }),
    metrics: period === "auto" ? [l, "coral-auto"] : [l],
  }));
const algae = (period: "auto" | "teleop"): Action[] => [
  { id: `processador-${period}`, card: period === "auto" ? "A3" : "T2", label: "ALGAE no processador", period, points: 6, max: 18, metrics: ["processador"] },
  { id: `rede-${period}`, card: period === "auto" ? "A3" : "T2", label: "ALGAE na rede", period, points: 4, max: 18 },
];
const BARGE = { id: "barca", max: 3 };

export const REEFSCAPE: FrcGame = {
  id: "reefscape",
  name: "REEFSCAPE",
  season: 2025,
  summary: "CORAL nos quatro níveis do recife, ALGAE no processador ou na rede e a barca no fim.",
  periods: PERIODS_2MIN30,
  cards: [
    { id: "A1", title: "Saída" },
    { id: "A2", title: "CORAL no AUTO" },
    { id: "A3", title: "ALGAE no AUTO" },
    { id: "T1", title: "CORAL no TELEOP" },
    { id: "T2", title: "ALGAE no TELEOP" },
    { id: "T3", title: "Barca" },
  ],
  actions: [
    { id: "saida", card: "A1", label: "Robôs que saíram da linha", period: "auto", points: 3, max: 3, metrics: ["saida"] },
    ...coral("auto"),
    ...algae("auto"),
    ...coral("teleop"),
    ...algae("teleop"),
    { id: "barca-park", card: "T3", label: "Robôs parados na área da barca", period: "teleop", points: 2, max: 3, pool: BARGE, metrics: ["barca"] },
    { id: "barca-rasa", card: "T3", label: "Robôs na gaiola rasa", period: "teleop", points: 6, max: 3, pool: BARGE, metrics: ["barca"] },
    { id: "barca-funda", card: "T3", label: "Robôs na gaiola funda", period: "teleop", points: 12, max: 3, pool: BARGE, metrics: ["barca"] },
  ],
  bonuses: [
    {
      id: "auto",
      label: "Auto",
      text: "os 3 robôs saem e 1 CORAL no AUTO",
      rp: 1,
      check: (m) => ({ value: m.count("saida"), target: 3, done: m.count("saida") >= 3 && m.count("coral-auto") >= 1 }),
    },
    {
      id: "coral",
      label: "Coral",
      text: "7 CORAL em cada nível (3 níveis com Coopertition)",
      rp: 1,
      check: (m) => atLeast(LEVELS.filter((l) => m.count(l) >= 7).length, m.coop ? 3 : 4),
    },
    { id: "barge", label: "Barge", text: "16 pontos na barca", rp: 1, check: (m) => atLeast(m.points("barca"), 16) },
  ],
  fouls: [
    { id: "minor", label: "Minor foul", points: 2 },
    { id: "major", label: "Major foul", points: 6 },
  ],
  win: 3,
  tie: 1,
  coop: {
    label: "Coopertition",
    text: "Vale quando as duas alianças põem 2 ALGAE no processador. Calculada pelas contagens.",
    from: (red, blue) => red.count("processador") >= 2 && blue.count("processador") >= 2,
  },
  manualUrl: "https://firstfrc.blob.core.windows.net/frc2025/Manual/2025GameManual.pdf",
};

/* ------------------------------------------------------ CRESCENDO 2024 */

const STAGE = { id: "palco", max: 3 };

export const CRESCENDO: FrcGame = {
  id: "crescendo",
  name: "CRESCENDO",
  season: 2024,
  summary: "NOTES no AMP e no SPEAKER, amplificação e robôs pendurados no palco.",
  periods: PERIODS_2MIN30,
  cards: [
    { id: "A1", title: "Saída" },
    { id: "A2", title: "NOTES no AUTO" },
    { id: "T1", title: "NOTES no TELEOP" },
    { id: "T2", title: "Palco" },
  ],
  actions: [
    { id: "saida", card: "A1", label: "Robôs que saíram da área", period: "auto", points: 2, max: 3 },
    { id: "amp-auto", card: "A2", label: "NOTES no AMP", period: "auto", points: 2, max: 99, metrics: ["notes"] },
    { id: "speaker-auto", card: "A2", label: "NOTES no SPEAKER", period: "auto", points: 5, max: 99, metrics: ["notes"] },
    { id: "amp", card: "T1", label: "NOTES no AMP", period: "teleop", points: 1, max: 99, metrics: ["notes"] },
    { id: "speaker", card: "T1", label: "NOTES no SPEAKER", period: "teleop", points: 2, max: 99, metrics: ["notes"] },
    { id: "amplificado", card: "T1", label: "NOTES no SPEAKER amplificado", hint: "Até 4 por amplificação, em 10 s.", period: "teleop", points: 5, max: 99, metrics: ["notes"] },
    { id: "park", card: "T2", label: "Robôs parados na área do palco", period: "teleop", points: 1, max: 3, pool: STAGE, metrics: ["palco"] },
    { id: "onstage", card: "T2", label: "Robôs pendurados", period: "teleop", points: 3, max: 3, pool: STAGE, metrics: ["palco", "pendurados"] },
    { id: "spotlit", card: "T2", label: "Robôs pendurados sob o holofote", period: "teleop", points: 4, max: 3, pool: STAGE, metrics: ["palco", "pendurados"] },
    { id: "harmonia", card: "T2", label: "Harmonia", hint: "Cada robô a mais na mesma corrente.", period: "teleop", points: 2, max: 2, metrics: ["palco"] },
    { id: "trap", card: "T2", label: "NOTES no TRAP", period: "teleop", points: 5, max: 3, metrics: ["palco"] },
  ],
  bonuses: [
    { id: "melody", label: "Melody", text: "18 NOTES no AMP e no SPEAKER (15 com Coopertition)", rp: 1, check: (m) => atLeast(m.count("notes"), m.coop ? 15 : 18) },
    {
      id: "ensemble",
      label: "Ensemble",
      text: "10 pontos de palco e 2 robôs pendurados",
      rp: 1,
      check: (m) => ({ value: m.points("palco"), target: 10, done: m.points("palco") >= 10 && m.count("pendurados") >= 2 }),
    },
  ],
  fouls: [
    { id: "minor", label: "Foul", points: 2 },
    { id: "major", label: "Tech foul", points: 5 },
  ],
  win: 2,
  tie: 1,
  coop: { label: "Coopertition", text: "As duas alianças apertaram o botão nos primeiros 45 s do TELEOP." },
  manualUrl: "https://firstfrc.blob.core.windows.net/frc2024/Manual/HTML/2024GameManual.htm",
};

/** Do mais novo para o mais antigo. O primeiro é o padrão do cronômetro. */
export const GAMES: FrcGame[] = [REBUILT, REEFSCAPE, CRESCENDO];
export const gameById = (id: unknown) => GAMES.find((g) => g.id === id);
