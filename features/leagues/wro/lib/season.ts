/**
 * Temporada 2027 da WRO: datas, categorias e faixas de idade.
 *
 * Fontes (conferidas em 27/12/2026):
 * - tema, sede e datas da Final: wro-association.org (nota de 10/12/2026);
 * - Future Engineers 2027: General Rules e Game Rules "Smart Warehouse";
 * - nacional: Página 3 (Balneário Camboriú) e robomind.com.br/wro-brasil;
 * - 15/01/2027: página da WRO Suíça. A WRO Association ainda não confirmou.
 *
 * Quando as regras de 2027 saírem: troque `rules2027` da categoria, inclua os
 * documentos em `data/docs/wro.json` e as mesas em `games.ts`.
 */

export const SEASON = {
  year: 2027,
  theme: "The Future of Work",
  themePt: "O futuro do trabalho",
  /** Publicação das tarefas, segundo a WRO Suíça: 12h na Suíça, 8h em Brasília. */
  rulesAt: "2027-01-15T12:00:00+01:00",
  finalPlace: "Nova Délhi, Índia",
  finalDates: "4 a 6 de novembro de 2027",
  nationalPlace: "Balneário Camboriú (SC)",
  nationalDates: "agosto de 2027",
} as const;

export const LINKS = {
  official: "https://wro-association.org/",
  brazil: "https://robomind.com.br/wro-brasil/",
  noic: "https://noic.com.br/olimpiadas/robotica/wro/",
  foundation: "https://wrofoundation.org/",
  smartWarehouse: "https://wro-association.org/about-wro/future-engineers-smart-warehouse-participants/",
} as const;

export type CategoryId = "robomission" | "future-innovators" | "robosports" | "future-engineers";

export type AgeGroup = {
  id: string;
  name: string;
  /** Idade no ano da temporada (a WRO conta o ano de nascimento, não o aniversário). */
  min: number;
  max: number;
};

export type WroCategory = {
  id: CategoryId;
  name: string;
  summary: string;
  /** O que a equipe faz no dia. */
  day: string;
  limits: string;
  groups: AgeGroup[];
  /** As regras de 2027 já foram publicadas? */
  rules2027: boolean;
  /** Como está a categoria no Brasil. */
  brazil: string;
  /** O que já dá para fazer antes das regras. */
  startNow: string;
  tool: { label: string; href: string };
};

const SCHOOL_GROUPS: AgeGroup[] = [
  { id: "elementary", name: "Elementary", min: 8, max: 12 },
  { id: "junior", name: "Junior", min: 11, max: 15 },
  { id: "senior", name: "Senior", min: 14, max: 19 },
];

export const CATEGORIES: WroCategory[] = [
  {
    id: "robomission",
    name: "RoboMission",
    summary: "Um robô autônomo resolve missões em uma mesa temática. Parte dos objetos muda de lugar a cada rodada.",
    day: "Rodadas de 2 minutos. Vale a melhor pontuação, e o tempo desempata.",
    limits: "Robô de até 25 × 25 × 25 cm antes da largada e 1,5 kg (regra de 2026).",
    groups: SCHOOL_GROUPS,
    rules2027: false,
    brazil: "Oferecida na temporada 2026",
    startNow: "Treine base, seguidor de linha e leitura de cor nas mesas de 2026.",
    tool: { label: "Pontuar as mesas de 2026", href: "/wro/score?jogo=rm-2026-elementary" },
  },
  {
    id: "future-innovators",
    name: "Future Innovators",
    summary: "A equipe pesquisa um problema real ligado ao tema, constrói uma solução robótica e apresenta em um estande.",
    day: "10 minutos com os juízes: 5 de apresentação e cerca de 5 de perguntas.",
    limits: "Estande de 2 × 2 × 2 m e relatório de até 20 páginas (regra de 2026).",
    groups: SCHOOL_GROUPS,
    rules2027: false,
    brazil: "Oferecida na temporada 2026",
    startNow: "O tema já saiu. Converse com trabalhadores de verdade e escolha o problema.",
    tool: { label: "Ensaiar a apresentação", href: "/wro/timers/innovators" },
  },
  {
    id: "robosports",
    name: "RoboSports",
    summary: "Dois robôs autônomos por equipe disputam uma partida contra outra equipe. Em 2026, o jogo foi o Double Tennis.",
    day: "Três partidas seguidas de 1 a 2 minutos. A duração é sorteada antes de cada uma.",
    limits: "Cada robô com até 20 × 20 × 20 cm e 1,2 kg (regra de 2026).",
    groups: [{ id: "unico", name: "Faixa única", min: 11, max: 19 }],
    rules2027: false,
    brazil: "Oferecida na temporada 2026",
    startNow: "Treine rastreamento de bola e a divisão da quadra entre os dois robôs.",
    tool: { label: "Sortear a partida", href: "/wro/timers/robosports" },
  },
  {
    id: "future-engineers",
    name: "Future Engineers",
    summary: "Em 2027 o carro autônomo dá lugar ao Smart Warehouse: um robô móvel que lê pedidos e movimenta caixas em um armazém.",
    day: "Rodadas de até 3 minutos, duas missões, uma missão secreta e a documentação de engenharia.",
    limits: "Robô de até 50 × 50 × 50 cm antes da largada e 6 kg.",
    groups: [
      { id: "senior", name: "Senior", min: 14, max: 19 },
      { id: "advanced", name: "Advanced", min: 18, max: 23 },
    ],
    rules2027: true,
    brazil: "Em breve no Brasil, sem data",
    startNow: "As regras já saíram. Dá para montar o campo e pontuar hoje.",
    tool: { label: "Pontuar o Smart Warehouse", href: "/wro/score?jogo=fe-2027-senior-1" },
  },
];

/** Anos de nascimento de uma faixa, do mais velho ao mais novo. */
export const birthYears = (g: AgeGroup, year: number = SEASON.year) => ({ from: year - g.max, to: year - g.min });

/** Categorias e faixas em que alguém nascido em `birth` pode competir na temporada. */
export function eligibility(birth: number, year: number = SEASON.year) {
  const age = year - birth;
  return CATEGORIES.map((category) => ({ category, groups: category.groups.filter((g) => age >= g.min && age <= g.max) })).filter(
    (x) => x.groups.length > 0,
  );
}

/** Uma equipe só entra em uma faixa em que todos os integrantes cabem. */
export function teamEligibility(births: readonly number[], year: number = SEASON.year) {
  if (!births.length) return [];
  return CATEGORIES.map((category) => ({
    category,
    groups: category.groups.filter((g) => births.every((b) => year - b >= g.min && year - b <= g.max)),
  })).filter((x) => x.groups.length > 0);
}

/** `true` depois do horário previsto para as regras: a página troca a contagem por um aviso. */
export const rulesDatePassed = (now: Date) => now.getTime() >= new Date(SEASON.rulesAt).getTime();
