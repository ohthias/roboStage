/**
 * Constantes públicas do QuickScout (podem ir para o navegador: nada aqui é
 * segredo). Os dados vêm do FTCScout, sem chave.
 */

export const QUICKSCOUT = {
  name: "QuickScout",
  tagline: "Encontre. Analise. Conecte.",
  basePath: "/ftc/scouting",
  /** Fonte direta dos dados. */
  source: "FTCScout",
  sourceUrl: "https://ftcscout.org",
  sourceSite: "https://ftcscout.org",
  /** O FTCScout espelha a FTC Events API: a atribuição da FIRST continua valendo. */
  attribution: "Event Data provided by FIRST",
  apiInfoUrl: "https://ftc-events.firstinspires.org/services/API",
  officialSite: "https://ftc-events.firstinspires.org",
  disclaimer:
    "O QuickScout é uma ferramenta independente desenvolvida pelo RoboStage, sem afiliação oficial com a FIRST nem com o FTCScout. Os resultados oficiais da FIRST chegam pelo FTCScout (ftcscout.org), que reúne todos os eventos da FTC; os indicadores analíticos são calculados pelo QuickScout.",
  derivedLabel: "Calculado pelo QuickScout",
} as const;

/**
 * Temporadas oferecidas no seletor. No FTCScout (e na FTC Events API) a
 * temporada é o ano do kickoff (BIOBUZZ 2026/2027 = 2026).
 */
export const SEASONS = [
  { season: 2026, name: "BIOBUZZ", period: "2026/2027" },
  { season: 2025, name: "DECODE", period: "2025/2026" },
  { season: 2024, name: "INTO THE DEEP", period: "2024/2025" },
] as const;

export const CURRENT_SEASON = SEASONS[0].season;
export const MIN_SEASON = 2019;
export const MAX_SEASON = CURRENT_SEASON + 1;

export const officialEventUrl = (season: number, code: string) =>
  `${QUICKSCOUT.officialSite}/${season}/${encodeURIComponent(code)}`;
export const officialTeamUrl = (season: number, team: number) =>
  `${QUICKSCOUT.officialSite}/${season}/team/${team}`;

export const ftcscoutEventUrl = (season: number, code: string) =>
  `${QUICKSCOUT.sourceSite}/events/${season}/${encodeURIComponent(code)}`;
export const ftcscoutTeamUrl = (season: number, team: number) => `${QUICKSCOUT.sourceSite}/teams/${team}?season=${season}`;

export const eventPath = (season: number, code: string) =>
  `${QUICKSCOUT.basePath}/${season}/event/${encodeURIComponent(code.toUpperCase())}`;
export const teamPath = (season: number, team: number) => `${QUICKSCOUT.basePath}/${season}/team/${team}`;
export const comparePath = (season: number, teams: number[], event?: string) => {
  const q = new URLSearchParams({ teams: teams.join(",") });
  if (event) q.set("event", event.toUpperCase());
  return `${QUICKSCOUT.basePath}/${season}/compare?${q}`;
};

/** Ao menos este número de partidas por equipe para mostrar projeções. */
export const MIN_MATCHES_FOR_PROJECTION = 3;
