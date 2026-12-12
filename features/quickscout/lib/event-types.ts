/**
 * Tipos de evento da FTC em português. A classificação oficial (código e nome
 * em inglês) é sempre preservada; aqui só damos o rótulo de leitura.
 */

/** Enum de tipos do FTCScout (packages/common/src/logic/EventType.ts). */
const BY_FTCSCOUT: Record<string, { name: string; label: string }> = {
  Scrimmage: { name: "Scrimmage", label: "Scrimmage (amistoso)" },
  LeagueMeet: { name: "League Meet", label: "Reunião de liga" },
  Qualifier: { name: "Qualifier", label: "Qualificatória" },
  LeagueTournament: { name: "League Tournament", label: "Torneio de liga" },
  Championship: { name: "Championship", label: "Campeonato" },
  Other: { name: "Other", label: "Outro" },
  FIRSTChampionship: { name: "FIRST Championship", label: "Campeonato Mundial FIRST" },
  SuperQualifier: { name: "Super Qualifier", label: "Super qualificatória" },
  InnovationChallenge: { name: "Innovation Challenge", label: "Innovation Challenge" },
  OffSeason: { name: "Off-Season", label: "Fora de temporada" },
  Kickoff: { name: "Kickoff", label: "Kickoff" },
  Workshop: { name: "Workshop", label: "Workshop" },
  DemoExhibition: { name: "Demo / Exhibition", label: "Demonstração" },
  VolunteerSignup: { name: "Volunteer Signup", label: "Voluntariado" },
  PracticeDay: { name: "Practice Day", label: "Dia de treino" },
  Premier: { name: "Premier Event", label: "Evento Premier" },
  NonAdvancement: { name: "Non-Advancement", label: "Evento sem classificação" },
  Pilot: { name: "Pilot", label: "Evento piloto" },
};

const BY_NAME: [RegExp, string][] = [
  [/^scrimmage/i, "Scrimmage (amistoso)"],
  [/league meet/i, "Reunião de liga"],
  [/league tournament/i, "Torneio de liga"],
  [/super qualifier/i, "Super qualificatória"],
  [/qualifier/i, "Qualificatória"],
  [/first championship/i, "Campeonato Mundial FIRST"],
  [/championship/i, "Campeonato"],
  [/off-?\s?season/i, "Fora de temporada"],
  [/kickoff/i, "Kickoff"],
  [/workshop/i, "Workshop"],
  [/demo|exhibition/i, "Demonstração"],
  [/practice/i, "Dia de treino"],
];

/** Nome oficial em inglês a partir do tipo do FTCScout. */
export function eventTypeName(code?: string): string | undefined {
  if (!code) return undefined;
  return BY_FTCSCOUT[code]?.name ?? code.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function eventTypeLabel(code?: string, name?: string): string {
  if (code && BY_FTCSCOUT[code]) return BY_FTCSCOUT[code].label;
  if (name) for (const [re, label] of BY_NAME) if (re.test(name)) return label;
  return name || "Evento";
}

/** Grupos de filtro (mantêm o tipo oficial por baixo). */
export const TYPE_FILTERS = [
  { key: "qualificatoria", label: "Qualificatórias", match: ["Qualificatória", "Super qualificatória"] },
  { key: "liga", label: "Ligas", match: ["Reunião de liga", "Torneio de liga"] },
  { key: "campeonato", label: "Campeonatos", match: ["Campeonato", "Campeonato Mundial FIRST", "Divisão do campeonato", "Evento Premier"] },
  { key: "outros", label: "Outros", match: [] as string[] },
] as const;

export type TypeFilterKey = (typeof TYPE_FILTERS)[number]["key"];

export function typeFilterOf(label: string): TypeFilterKey {
  for (const f of TYPE_FILTERS) if ((f.match as readonly string[]).includes(label)) return f.key;
  return "outros";
}

/** Nome do país em português para os mais comuns na FTC. */
const COUNTRY_PT: Record<string, string> = {
  Brazil: "Brasil",
  USA: "Estados Unidos",
  "United States": "Estados Unidos",
  Canada: "Canadá",
  Mexico: "México",
  Romania: "Romênia",
  "United Kingdom": "Reino Unido",
  Spain: "Espanha",
  Germany: "Alemanha",
  France: "França",
  Netherlands: "Países Baixos",
  Poland: "Polônia",
  Israel: "Israel",
  Egypt: "Egito",
  India: "Índia",
  China: "China",
  Taiwan: "Taiwan",
  Japan: "Japão",
  Korea: "Coreia do Sul",
  "South Korea": "Coreia do Sul",
  Australia: "Austrália",
  "New Zealand": "Nova Zelândia",
  Chile: "Chile",
  Colombia: "Colômbia",
  Peru: "Peru",
  Argentina: "Argentina",
  Paraguay: "Paraguai",
  Nigeria: "Nigéria",
  Libya: "Líbia",
  Qatar: "Catar",
  Kazakhstan: "Cazaquistão",
  Cyprus: "Chipre",
  Morocco: "Marrocos",
  "South Africa": "África do Sul",
  Jamaica: "Jamaica",
  Vietnam: "Vietnã",
  Thailand: "Tailândia",
  Singapore: "Singapura",
  Ghana: "Gana",
};

export const countryLabel = (country?: string) => (country ? (COUNTRY_PT[country] ?? country) : "");

export const isBrazil = (country?: string) => !!country && /^(brazil|brasil)$/i.test(country.trim());
