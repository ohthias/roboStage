import { LEVEL_THRESHOLDS, type LevelKey, type RubricCategory } from "@/features/rubric/lib/fll";

export type RubricThreshold = (typeof LEVEL_THRESHOLDS)[number];

/** Classificação pela média dos indicadores respondidos (mesma régua do painel de pontuação). */
export function classifyAverage(average: number): RubricThreshold {
  let result = LEVEL_THRESHOLDS[0];
  for (const t of LEVEL_THRESHOLDS) {
    if (average >= t.min) result = t;
  }
  return result;
}

export interface CategorySummary {
  id: string;
  code: string;
  name: string;
  score: number;
  max: number;
  completed: number;
  total: number;
  average: number;
  classification: RubricThreshold | null;
}

export interface RubricSummary {
  totalScore: number;
  totalMax: number;
  answered: number;
  total: number;
  average: number;
  pct: number;
  classification: RubricThreshold;
  categories: CategorySummary[];
  gear: { score: number; max: number; count: number };
  /** Indicadores em "Excedente" (4) sem comentário. */
  missingComments: number;
  complete: boolean;
}

export function summarizeRubric(
  rubric: RubricCategory[],
  scores: Record<string, LevelKey | undefined>,
  comments: Record<string, string>,
): RubricSummary {
  const all = rubric.flatMap((cat) => cat.criteria.flatMap((c) => c.indicators));
  const answered = all.filter((ind) => scores[ind.id] !== undefined);
  const totalScore = answered.reduce((s, ind) => s + (scores[ind.id] ?? 0), 0);
  const totalMax = all.length * 4;
  const average = answered.length ? totalScore / answered.length : 0;

  const categories = rubric.map((cat) => {
    const inds = cat.criteria.flatMap((c) => c.indicators);
    const done = inds.filter((ind) => scores[ind.id] !== undefined);
    const score = done.reduce((s, ind) => s + (scores[ind.id] ?? 0), 0);
    const avg = done.length ? score / done.length : 0;
    return {
      id: cat.id,
      code: cat.code,
      name: cat.name,
      score,
      max: inds.length * 4,
      completed: done.length,
      total: inds.length,
      average: avg,
      classification: done.length ? classifyAverage(avg) : null,
    };
  });

  const gearInds = all.filter((ind) => ind.gear);
  const gearScore = gearInds.reduce((s, ind) => s + (scores[ind.id] ?? 0), 0);
  const missingComments = all.filter((ind) => scores[ind.id] === 4 && !comments[ind.id]?.trim()).length;

  return {
    totalScore,
    totalMax,
    answered: answered.length,
    total: all.length,
    average,
    pct: totalMax ? Math.round((totalScore / totalMax) * 100) : 0,
    classification: classifyAverage(average),
    categories,
    gear: { score: gearScore, max: gearInds.length * 4, count: gearInds.length },
    missingComments,
    complete: answered.length === all.length && missingComments === 0,
  };
}

/** Nome de arquivo sugerido ao salvar o PDF (o navegador usa o document.title). */
export function rubricFileName(parts: { prefix: string; teamNumber?: string; teamName?: string; date?: Date }) {
  const slug = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const d = parts.date ?? new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return [
    slug(parts.prefix),
    parts.teamNumber?.trim() ? `Equipe-${slug(parts.teamNumber)}` : null,
    parts.teamName?.trim() ? slug(parts.teamName) : null,
    iso,
  ]
    .filter(Boolean)
    .join("_");
}
