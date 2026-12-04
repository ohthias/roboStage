/**
 * Award Explorer (FTC) — registro das temporadas e lógica pura (busca,
 * filtros, progresso do checklist). Sem React e sem acesso ao navegador:
 * testado em `tests/ftc-awards.test.ts`.
 *
 * Os prêmios de cada temporada ficam em `data/leagues/ftc/awards/<temporada>.json`
 * (Competition Manual, seção 6). Temporada nova: crie o JSON, importe abaixo e
 * registre em `AWARD_SEASONS`. O teste confere a forma do arquivo.
 */
import biobuzz from "@/data/leagues/ftc/awards/biobuzz.json";

import type { Award, AwardCategory, AwardSeason } from "../types";

export type * from "../types";

/** Uma entrada por temporada (o JSON é tipado aqui; `tests/ftc-awards.test.ts` valida os campos). */
export const AWARD_SEASONS = {
  biobuzz: biobuzz as AwardSeason,
} as const satisfies Record<string, AwardSeason>;

export type AwardSeasonKey = keyof typeof AWARD_SEASONS;

/** Temporada vigente, mostrada em `/ftc/awards`. */
export const CURRENT_AWARD_SEASON: AwardSeasonKey = "biobuzz";

export function getAwardSeason(key: string = CURRENT_AWARD_SEASON): AwardSeason | null {
  return (AWARD_SEASONS as Record<string, AwardSeason>)[key] ?? null;
}

/* --------------------------------------------------------- categorias */

export type CategoryMeta = { label: string; short: string; description: string };

/** Ordem dos filtros e rótulos em português. */
export const AWARD_CATEGORIES: Record<AwardCategory, CategoryMeta> = {
  inspire: { label: "Inspire", short: "Inspire", description: "O prêmio geral, para quem se destaca em todas as categorias." },
  mci: { label: "Machine, Creativity, and Innovation", short: "MCI", description: "Projeto, construção, operação e controle do robô." },
  ta: { label: "Team Attributes", short: "TA", description: "Desenvolvimento da equipe, continuidade e divulgação." },
  documentation: { label: "Documentação", short: "Documentação", description: "O processo de engenharia registrado no portfólio." },
  judges: { label: "Escolha dos Juízes", short: "Juízes", description: "Destaque que não se encaixa nas outras categorias." },
  alliance: { label: "Alianças", short: "Alianças", description: "Resultado dos playoffs." },
  individual: { label: "Individuais", short: "Individuais", description: "Reconhecem estudantes e mentores." },
  global: { label: "Projetos globais", short: "Globais", description: "Projetos julgados uma vez por temporada, fora da classificação." },
};

export const CATEGORY_ORDER = Object.keys(AWARD_CATEGORIES) as AwardCategory[];

export type CategoryFilter = AwardCategory | "all";

/* -------------------------------------------------------------- busca */

/** Minúsculas, sem acento e sem pontuação: "Judges’ Choice" ≈ "judges choice". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function haystack(award: Award): string {
  const cat = AWARD_CATEGORIES[award.category];
  return normalizeText(
    [award.name, award.ptName, award.sponsor ?? "", award.summary, cat.label, cat.short, award.manual.section].join(" "),
  );
}

/** Filtra por categoria e busca (todas as palavras precisam aparecer). */
export function filterAwards(awards: readonly Award[], query: string, category: CategoryFilter = "all"): Award[] {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  return awards.filter((award) => {
    if (category !== "all" && award.category !== category) return false;
    if (!terms.length) return true;
    const text = haystack(award);
    return terms.every((t) => text.includes(t));
  });
}

export function countByCategory(awards: readonly Award[]): Record<CategoryFilter, number> {
  const counts = { all: awards.length } as Record<CategoryFilter, number>;
  for (const c of CATEGORY_ORDER) counts[c] = 0;
  for (const a of awards) counts[a.category] += 1;
  return counts;
}

/* ---------------------------------------------------------- checklist */

/** Chave do checklist de um prêmio no localStorage (um registro por prêmio). */
export function checklistStorageKey(season: string, awardId: string): string {
  return `robostage:ftc-awards:v1:${season}:${awardId}`;
}

/** Aceita só ids que existem no checklist atual (ignora lixo e itens removidos). */
export function sanitizeChecked(raw: unknown, award: Award): string[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(award.checklist.map((i) => i.id));
  return [...new Set(raw.filter((v): v is string => typeof v === "string" && valid.has(v)))];
}

export function checklistProgress(award: Award, checked: readonly string[]) {
  const valid = new Set(award.checklist.map((i) => i.id));
  const done = checked.filter((id) => valid.has(id)).length;
  const total = award.checklist.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}
