/**
 * Tipos de evento da FTC em português. A classificação oficial (código e nome
 * em inglês) é sempre preservada; aqui só damos o rótulo de leitura.
 */

const BY_CODE: Record<string, string> = {
  "0": "Scrimmage (amistoso)",
  "1": "Reunião de liga",
  "2": "Qualificatória",
  "3": "Torneio de liga",
  "4": "Campeonato",
  "5": "Outro",
  "6": "Campeonato Mundial FIRST",
  "7": "Super qualificatória",
  "8": "Divisão do campeonato",
  "10": "Fora de temporada",
  "12": "Kickoff",
  "13": "Workshop",
  "14": "Demonstração",
  "15": "Voluntariado",
  "16": "Dia de treino",
};

const BY_NAME: [RegExp, string][] = [
  [/^scrimmage/i, "Scrimmage (amistoso)"],
  [/league meet/i, "Reunião de liga"],
  [/league tournament/i, "Torneio de liga"],
  [/super qualifier/i, "Super qualificatória"],
  [/qualifier/i, "Qualificatória"],
  [/first championship/i, "Campeonato Mundial FIRST"],
  [/championship/i, "Campeonato"],
  [/off-?season/i, "Fora de temporada"],
  [/kickoff/i, "Kickoff"],
  [/workshop/i, "Workshop"],
  [/demo|exhibition/i, "Demonstração"],
  [/practice/i, "Dia de treino"],
];

export function eventTypeLabel(code?: string, name?: string): string {
  if (name) for (const [re, label] of BY_NAME) if (re.test(name)) return label;
  if (code && BY_CODE[code]) return BY_CODE[code];
  return name || "Evento";
}

/** Grupos de filtro (mantêm o tipo oficial por baixo). */
export const TYPE_FILTERS = [
  { key: "qualificatoria", label: "Qualificatórias", match: ["Qualificatória", "Super qualificatória"] },
  { key: "liga", label: "Ligas", match: ["Reunião de liga", "Torneio de liga"] },
  { key: "campeonato", label: "Campeonatos", match: ["Campeonato", "Campeonato Mundial FIRST", "Divisão do campeonato"] },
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
