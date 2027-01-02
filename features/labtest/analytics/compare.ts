// ---------------------------------------------------------------------------
// Comparação de estratégias a partir de testes já registrados.
//
// Cada execução, de qualquer tipo de teste, vira um "fato" comparável:
// placar (pela mesma regra do feed), tempo, sucesso e falhas. Campos que o
// tipo de teste não registra ficam null — e o indicador correspondente não é
// calculado para aquele grupo (nunca vira zero).
// ---------------------------------------------------------------------------

import { coefficientOfVariation, mean, median } from "@/features/labtest/core/statistics";
import { asNumber } from "@/features/labtest/core/validation";
import type { TestEntry } from "@/features/labtest/types";

export interface ExecutionFacts {
  testId: string;
  createdAt: string;
  score: number | null;
  timeSec: number | null;
  success: boolean | null;
  failures: number | null;
  valid: boolean;
}

const TIME_KEYS = ["tempo_total", "tempo", "duracao_total"];

/** Fatos de uma execução, conforme o que aquele tipo de teste registra. */
export function entryFacts(testId: string, entry: TestEntry, score: number | null): ExecutionFacts {
  const p = entry.protocol;
  let timeSec: number | null = null;
  let success: boolean | null = null;
  let failures: number | null = null;
  let valid = true;

  if (p) {
    valid = p.valid;
    for (const k of TIME_KEYS) {
      const v = asNumber(p.values[k]);
      if (v !== null) {
        timeSec = v;
        break;
      }
    }
    if (timeSec === null && p.cycles?.length) timeSec = p.cycles.reduce((s, c) => s + c.durationSec, 0);
    if (p.outcome) success = p.outcome === "success";
    failures = p.failures.length + (p.missions ?? []).filter((m) => m.status === "failure").length + (p.cycles ?? []).filter((c) => !c.success).length;
  } else if (entry.obrRound) {
    timeSec = entry.obrRound.elapsedSec ?? null;
    failures = entry.obrRound.failures.length;
  } else if (entry.futureEdition) {
    timeSec = entry.futureEdition.elapsedSec ?? null;
    failures = entry.futureEdition.penaltyCount ?? null;
  } else if (typeof entry.roundSeconds === "number") {
    timeSec = entry.roundSeconds;
  }
  return { testId, createdAt: entry.createdAt, score, timeSec, success, failures, valid };
}

export interface GroupSummary {
  id: string;
  name: string;
  tests: number;
  /** Execuções válidas consideradas. */
  n: number;
  plannedScore: number | null;
  /** Indicadores observados; null = sem dado suficiente no grupo. */
  scoreMean: number | null;
  scoreMedian: number | null;
  scoreN: number;
  consistency: number | null;
  successRate: number | null;
  successN: number;
  timeMean: number | null;
  timeN: number;
  pointsPerMinute: number | null;
  failuresPerAttempt: number | null;
  /** Observado − planejado (só com placar e plano). */
  plannedGap: number | null;
}

const round = (v: number | null, d = 2) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);

export function summarizeGroup(
  group: { id: string; name: string; testIds: string[]; plannedScore: number | null },
  facts: ExecutionFacts[],
  period: { from?: string | null; to?: string | null } = {},
): GroupSummary {
  const inPeriod = (f: ExecutionFacts) =>
    (!period.from || f.createdAt.slice(0, 10) >= period.from) && (!period.to || f.createdAt.slice(0, 10) <= period.to);
  const list = facts.filter((f) => group.testIds.includes(f.testId) && f.valid && inPeriod(f));
  const scores = list.map((f) => f.score).filter((v): v is number => v !== null);
  const times = list.map((f) => f.timeSec).filter((v): v is number => v !== null);
  const outcomes = list.map((f) => f.success).filter((v): v is boolean => v !== null);
  const failures = list.map((f) => f.failures).filter((v): v is number => v !== null);
  const paired = list.filter((f) => f.score !== null && f.timeSec !== null && f.timeSec > 0);
  const scoreMean = mean(scores);
  return {
    id: group.id,
    name: group.name,
    tests: new Set(list.map((f) => f.testId)).size,
    n: list.length,
    plannedScore: group.plannedScore,
    scoreMean: round(scoreMean),
    scoreMedian: round(median(scores)),
    scoreN: scores.length,
    // Variação só com 3+ placares (com menos, ela não diz nada).
    consistency: scores.length >= 3 ? round((coefficientOfVariation(scores) ?? 0) * 100, 1) : null,
    successRate: outcomes.length ? round((outcomes.filter(Boolean).length / outcomes.length) * 100, 1) : null,
    successN: outcomes.length,
    timeMean: round(mean(times), 1),
    timeN: times.length,
    pointsPerMinute: paired.length
      ? round(paired.reduce((s, f) => s + f.score!, 0) / (paired.reduce((s, f) => s + f.timeSec!, 0) / 60))
      : null,
    failuresPerAttempt: failures.length ? round(mean(failures)) : null,
    plannedGap: scoreMean !== null && group.plannedScore !== null ? round(scoreMean - group.plannedScore) : null,
  };
}
