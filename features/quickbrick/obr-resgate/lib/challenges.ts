/**
 * Tabela de Desafios da OBR Resgate (diagrama exclusivo do caderno).
 *
 * Cada linha é um desafio da rodada com os pontos do manual, quantos existem
 * na arena e quantas vezes o robô passou nos treinos. A estimativa segue a
 * fórmula da rodada — (trajeto + chegada) × 1,3 por vítima × 1,5 do desafio
 * surpresa — sem os checkpoints, e não substitui o pontuador oficial.
 *
 * Pontos: Manual OBR Resgate 2026 v1.0 (`features/leagues/obr/bug/desafios/lib/rules-2026.ts`).
 */

import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import {
  FINISH_MAX,
  RESCUE_FACTOR,
  RULES_VERSION,
  START_POINTS,
  SURPRISE_FACTOR,
} from "@/features/leagues/obr/bug/desafios/lib/rules-2026";

export { RULES_VERSION, START_POINTS };

export type ChallengeKind = "path" | "finish" | "rescue" | "surprise";

export type ChallengeDef = {
  id: string;
  label: string;
  kind: ChallengeKind;
  /** pontos por unidade (percurso) ou bônus máximo (chegada) */
  points: number;
  /** multiplicador por unidade (vítimas e surpresa) */
  factor?: number;
  /** quantidade padrão quando não há arena */
  defaultCount: number;
  /** quantidade máxima por rodada */
  max: number;
  /** linha correspondente em `analyzePath().score` (Criador de Arenas) */
  arenaLabel?: string;
  hint: string;
};

export const CHALLENGES: ChallengeDef[] = [
  { id: "intersecao", label: "Interseção / beco sem saída", kind: "path", points: 10, defaultCount: 0, max: 40, arenaLabel: "Interseção / beco sem saída", hint: "Marcação verde, cruzamentos e becos" },
  { id: "gap", label: "Gap", kind: "path", points: 10, defaultCount: 0, max: 40, arenaLabel: "Ladrilho com gap", hint: "Por ladrilho com gap(s)" },
  { id: "obstaculo", label: "Obstáculo", kind: "path", points: 20, defaultCount: 0, max: 40, arenaLabel: "Obstáculo", hint: "Desviar e voltar à linha" },
  { id: "gangorra", label: "Gangorra", kind: "path", points: 20, defaultCount: 0, max: 40, arenaLabel: "Gangorra", hint: "Subir, equilibrar e descer" },
  { id: "rampa", label: "Rampa", kind: "path", points: 10, defaultCount: 0, max: 40, arenaLabel: "Ladrilho de rampa", hint: "Por ladrilho de rampa (até 25°)" },
  { id: "lombada", label: "Lombada", kind: "path", points: 10, defaultCount: 0, max: 40, arenaLabel: "Ladrilho com lombada", hint: "Por ladrilho com lombada(s)" },
  { id: "passagem", label: "Passagem", kind: "path", points: 0, defaultCount: 0, max: 40, arenaLabel: "Passagem", hint: "Não pontua, mas pode travar o robô" },
  { id: "chegada", label: "Chegada", kind: "finish", points: FINISH_MAX, defaultCount: 1, max: 1, arenaLabel: "Ladrilho de chegada", hint: "60 − 5 por falha, parando 5 s" },
  { id: "vitima-viva", label: "Vítima viva → área verde", kind: "rescue", points: 0, factor: RESCUE_FACTOR.num / RESCUE_FACTOR.den, defaultCount: 2, max: 2, hint: "×1,3 cada" },
  { id: "vitima-morta", label: "Vítima morta → área vermelha", kind: "rescue", points: 0, factor: RESCUE_FACTOR.num / RESCUE_FACTOR.den, defaultCount: 1, max: 1, hint: "×1,3, só depois das duas vivas" },
  { id: "surpresa", label: "Desafio surpresa", kind: "surprise", points: 0, factor: SURPRISE_FACTOR.num / SURPRISE_FACTOR.den, defaultCount: 1, max: 1, hint: "×1,5" },
];

export const CHALLENGE_BY_ID = new Map(CHALLENGES.map((c) => [c.id, c]));

export const STATUSES = [
  { id: "nao-testado", label: "Não testado", tone: "neutral" },
  { id: "instavel", label: "Instável", tone: "error" },
  { id: "ajuste", label: "Em ajuste", tone: "warning" },
  { id: "confiavel", label: "Confiável", tone: "success" },
] as const;
export type ChallengeStatus = (typeof STATUSES)[number]["id"];

export const PRIORITIES = [
  { id: "alta", label: "Alta" },
  { id: "media", label: "Média" },
  { id: "baixa", label: "Baixa" },
] as const;
export type ChallengePriority = (typeof PRIORITIES)[number]["id"];

export type ChallengeRow = {
  id: string;
  count: number;
  attempts: number;
  successes: number;
  /** status escolhido pela equipe; `null` = automático, pela taxa de acerto */
  status: ChallengeStatus | null;
  priority: ChallengePriority;
  notes: string;
};

const STATUS_IDS = new Set<string>(STATUSES.map((s) => s.id));
const PRIORITY_IDS = new Set<string>(PRIORITIES.map((p) => p.id));
const MAX_ATTEMPTS = 9999;

const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(max, Math.max(min, n));
};

export const emptyRow = (def: ChallengeDef): ChallengeRow => ({
  id: def.id,
  count: def.defaultCount,
  attempts: 0,
  successes: 0,
  status: null,
  priority: "media",
  notes: "",
});

/** Linhas salvas → uma linha válida por desafio do catálogo, na ordem do catálogo. */
export function sanitizeRows(raw: unknown): ChallengeRow[] {
  const saved = new Map<string, Record<string, unknown>>();
  if (Array.isArray(raw)) {
    for (const r of raw) {
      if (r && typeof r === "object" && typeof (r as { id?: unknown }).id === "string") {
        saved.set((r as { id: string }).id, r as Record<string, unknown>);
      }
    }
  }
  return CHALLENGES.map((def) => {
    const r = saved.get(def.id);
    if (!r) return emptyRow(def);
    const attempts = int(r.attempts, 0, MAX_ATTEMPTS, 0);
    return {
      id: def.id,
      count: int(r.count, 0, def.max, def.defaultCount),
      attempts,
      successes: int(r.successes, 0, attempts, 0),
      status: STATUS_IDS.has(r.status as string) ? (r.status as ChallengeStatus) : null,
      priority: PRIORITY_IDS.has(r.priority as string) ? (r.priority as ChallengePriority) : "media",
      notes: typeof r.notes === "string" ? r.notes.slice(0, 500) : "",
    };
  });
}

/** Taxa de acerto (0–1) ou `null` sem tentativas. */
export const successRate = (r: Pick<ChallengeRow, "attempts" | "successes">) =>
  r.attempts > 0 ? Math.min(1, r.successes / r.attempts) : null;

/** Status pela taxa: ≥ 85% confiável, ≥ 50% em ajuste, abaixo disso instável. */
export function statusFromRate(r: Pick<ChallengeRow, "attempts" | "successes">): ChallengeStatus {
  const rate = successRate(r);
  if (rate === null) return "nao-testado";
  return rate >= 0.85 ? "confiavel" : rate >= 0.5 ? "ajuste" : "instavel";
}

/** Status que vale para a linha (o escolhido ou o automático). */
export const effectiveStatus = (r: ChallengeRow): ChallengeStatus => r.status ?? statusFromRate(r);

/** Quantidades de cada desafio lidas da arena (Criador de Arenas). */
export function countsFromArena(arena: Project): Record<string, number> {
  const lines = new Map(analyzePath(arena).score.map((l) => [l.label, l.count]));
  const out: Record<string, number> = {};
  for (const def of CHALLENGES) {
    if (def.arenaLabel && lines.has(def.arenaLabel)) out[def.id] = Math.min(def.max, lines.get(def.arenaLabel)!);
  }
  // A chegada é um bônus único: existe ou não existe.
  if ("chegada" in out) out.chegada = out.chegada > 0 ? 1 : 0;
  return out;
}

export function applyArenaCounts(rows: ChallengeRow[], arena: Project): ChallengeRow[] {
  const counts = countsFromArena(arena);
  return rows.map((r) => (r.id in counts ? { ...r, count: counts[r.id] } : r));
}

export type ChallengeEstimate = {
  /** partida + perigos, sem checkpoints */
  pathMax: number;
  pathExpected: number;
  finishMax: number;
  finishExpected: number;
  multiplierMax: number;
  multiplierExpected: number;
  totalMax: number;
  totalExpected: number;
  /** desafios presentes na rodada que ainda não têm tentativas */
  untested: number;
  /** pontos perdidos nos desafios já treinados (máximo − esperado) */
  gaps: { id: string; label: string; lost: number }[];
};

/**
 * Estimativa da rodada. Sem tentativas, o desafio conta como 0 no esperado
 * (aparece em `untested`). As vítimas e a surpresa entram como fator esperado
 * (1,3 ^ (vivas × taxa) etc.), uma aproximação para comparar treinos.
 */
export function estimate(rows: ChallengeRow[]): ChallengeEstimate {
  let pathMax = START_POINTS;
  let pathExpected = START_POINTS;
  let finishMax = 0;
  let finishExpected = 0;
  let expMax = 0;
  let expExpected = 0;
  let multiplierMax = 1;
  let multiplierExpected = 1;
  let untested = 0;
  const gaps: ChallengeEstimate["gaps"] = [];

  for (const row of rows) {
    const def = CHALLENGE_BY_ID.get(row.id);
    if (!def || row.count <= 0) continue;
    const rate = successRate(row);
    if (rate === null && (def.points > 0 || def.factor)) untested++;
    const p = rate ?? 0;
    if (def.kind === "path") {
      const max = row.count * def.points;
      pathMax += max;
      pathExpected += max * p;
      if (max > 0 && rate !== null) gaps.push({ id: def.id, label: def.label, lost: max * (1 - p) });
    } else if (def.kind === "finish") {
      finishMax += def.points;
      finishExpected += def.points * p;
      if (rate !== null) gaps.push({ id: def.id, label: def.label, lost: def.points * (1 - p) });
    } else if (def.kind === "rescue") {
      expMax += row.count;
      expExpected += row.count * p;
    } else if (def.kind === "surprise") {
      multiplierMax *= def.factor!;
      multiplierExpected *= Math.pow(def.factor!, p);
    }
  }
  const rescue = RESCUE_FACTOR.num / RESCUE_FACTOR.den;
  multiplierMax *= Math.pow(rescue, expMax);
  multiplierExpected *= Math.pow(rescue, expExpected);

  return {
    pathMax,
    pathExpected,
    finishMax,
    finishExpected,
    multiplierMax,
    multiplierExpected,
    totalMax: Math.ceil((pathMax + finishMax) * multiplierMax - 1e-9),
    totalExpected: Math.round((pathExpected + finishExpected) * multiplierExpected),
    untested,
    gaps: gaps.filter((g) => g.lost > 0.5).sort((a, b) => b.lost - a.lost),
  };
}

/**
 * Resumo do diagrama. `synced` = tentativas somadas dos testes do LabTest
 * (mesma forma de `totalContributions`).
 */
export function summarizeChallenges(raw: unknown, synced: Record<string, { attempts: number; successes: number }> = {}): string {
  if ((!Array.isArray(raw) || raw.length === 0) && Object.keys(synced).length === 0) return "Sem treinos registrados";
  const rows = sanitizeRows(raw)
    .map((r) => (synced[r.id] ? { ...r, attempts: r.attempts + synced[r.id].attempts, successes: r.successes + synced[r.id].successes } : r))
    .filter((r) => r.count > 0);
  const tested = rows.filter((r) => r.attempts > 0).length;
  const reliable = rows.filter((r) => effectiveStatus(r) === "confiavel").length;
  const est = estimate(rows);
  return `${tested}/${rows.length} testados · ${reliable} confiáveis · ~${est.totalExpected} de ${est.totalMax} pts`;
}
