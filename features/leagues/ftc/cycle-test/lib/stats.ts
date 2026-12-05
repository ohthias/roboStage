/**
 * Cycle Test — indicadores, insights e comparação. Cálculos simples e
 * determinísticos: sem IA e sem conclusões causais.
 *
 * Velocidade (média, mediana, melhor, pior, desvio) usa só os sucessos.
 * Confiabilidade (taxa de sucesso) usa todas as tentativas. A produtividade
 * (ciclos por minuto) divide os sucessos pelo tempo ativo inteiro, então o
 * tempo gasto nas falhas pesa nela.
 */
import type { Attempt, CycleSession, Insight, SessionStats } from "../types";
import { FAILURE_CATEGORIES, formatDelta, formatDuration, formatNumber, formatPercent, reasonLabel } from "./presets";

/** Mínimo de sucessos para mostrar desvio-padrão e consistência. */
export const MIN_SAMPLES_STDDEV = 3;

export function mean(values: readonly number[]): number | null {
  if (!values.length) return null;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Desvio-padrão amostral (n − 1). */
export function sampleStdDev(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const m = mean(values)!;
  const variance = values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function isGoalMet(attempt: Attempt, targetMs: number | null): boolean {
  return targetMs != null && attempt.status === "success" && attempt.durationMs <= targetMs;
}

export function computeStats(attempts: readonly Attempt[], activeMs: number, targetMs: number | null): SessionStats {
  const ok = attempts.filter((a) => a.status === "success");
  const times = ok.map((a) => a.durationMs);
  const failures = attempts.filter((a) => a.status === "failure").length;
  const incomplete = attempts.filter((a) => a.status === "incomplete").length;
  const total = attempts.length;
  const m = mean(times);
  const sd = times.length >= MIN_SAMPLES_STDDEV ? sampleStdDev(times) : null;
  let bestAttemptId: string | null = null;
  let best: number | null = null;
  for (const a of ok) {
    if (best == null || a.durationMs < best) {
      best = a.durationMs;
      bestAttemptId = a.id;
    }
  }
  return {
    total,
    successes: ok.length,
    failures,
    incomplete,
    successRate: total ? ok.length / total : null,
    mean: m,
    median: median(times),
    best,
    worst: times.length ? Math.max(...times) : null,
    stdDev: sd,
    cv: sd != null && m ? sd / m : null,
    activeMs,
    goalsMet: targetMs != null ? ok.filter((a) => a.durationMs <= targetMs).length : null,
    perMinute: activeMs > 0 ? ok.length / (activeMs / 60_000) : null,
    bestAttemptId,
  };
}

export function sessionStats(session: CycleSession): SessionStats {
  return computeStats(session.attempts, session.activeMs, session.config.targetMs);
}

/** Contagem de motivos de falha informados, do mais frequente ao menos. */
export function failureReasonCounts(attempts: readonly Attempt[]): { reason: string; label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const a of attempts) {
    if (a.status !== "failure" || !a.reason) continue;
    map.set(a.reason, (map.get(a.reason) ?? 0) + 1);
  }
  const order = (r: string) => {
    const i = FAILURE_CATEGORIES.findIndex((c) => c.id === r);
    return i < 0 ? FAILURE_CATEGORIES.length : i;
  };
  return [...map.entries()]
    .map(([reason, count]) => ({ reason, label: reasonLabel(reason) ?? reason, count }))
    .sort((a, b) => b.count - a.count || order(a.reason) - order(b.reason) || a.label.localeCompare(b.label, "pt-BR"));
}

/**
 * Para cada tentativa: diferença em relação ao último sucesso anterior
 * (só para sucessos) e se é recorde até aquele momento.
 */
export function attemptDeltas(attempts: readonly Attempt[]): Map<string, { delta: number | null }> {
  const out = new Map<string, { delta: number | null }>();
  let lastOk: number | null = null;
  for (const a of attempts) {
    if (a.status === "success") {
      out.set(a.id, { delta: lastOk == null ? null : a.durationMs - lastOk });
      lastOk = a.durationMs;
    } else {
      out.set(a.id, { delta: null });
    }
  }
  return out;
}

/** Observações automáticas, só quando há dados suficientes para cada uma. */
export function sessionInsights(session: CycleSession, stats: SessionStats = sessionStats(session)): Insight[] {
  const out: Insight[] = [];
  const ok = session.attempts.filter((a) => a.status === "success");
  const target = session.config.targetMs;

  if (stats.total > 0) {
    out.push({
      id: "success-rate",
      tone: stats.successRate! >= 0.8 ? "positive" : stats.successRate! < 0.5 ? "attention" : "neutral",
      text: `${formatPercent(stats.successRate)} das tentativas foram bem-sucedidas (${stats.successes} de ${stats.total}).`,
    });
  }

  if (ok.length >= 2) {
    const diff = ok[ok.length - 1].durationMs - ok[0].durationMs;
    const word = diff < 0 ? "mais rápido" : diff > 0 ? "mais lento" : "igual ao";
    out.push({
      id: "first-last",
      tone: diff < 0 ? "positive" : diff > 0 ? "attention" : "neutral",
      text:
        diff === 0
          ? "O último ciclo bem-sucedido teve o mesmo tempo do primeiro."
          : `O último ciclo bem-sucedido foi ${formatDuration(Math.abs(diff))} ${word} que o primeiro.`,
    });
  }

  if (target != null && stats.total > 0) {
    out.push({
      id: "goal",
      tone: "neutral",
      text: `${formatPercent((stats.goalsMet ?? 0) / stats.total)} das tentativas terminaram com sucesso dentro da meta de ${formatDuration(target)}.`,
    });
  }

  if (ok.length >= 2 && stats.best != null && stats.mean != null) {
    out.push({
      id: "best-mean",
      tone: "neutral",
      text: `O melhor tempo ficou ${formatDuration(stats.mean - stats.best)} abaixo da média dos sucessos.`,
    });
  }

  const reasons = failureReasonCounts(session.attempts);
  if (reasons.length) {
    const top = reasons[0];
    const tied = reasons.filter((r) => r.count === top.count);
    out.push({
      id: "top-reason",
      tone: "attention",
      text:
        tied.length > 1
          ? `Motivos de falha mais registrados, empatados: ${tied.map((r) => r.label).join(", ")} (${top.count} cada).`
          : `Motivo de falha mais registrado: ${top.label} (${top.count} de ${stats.failures} falha${stats.failures === 1 ? "" : "s"}).`,
    });
  }

  if (stats.cv != null) {
    out.push({
      id: "consistency",
      tone: "neutral",
      text: `Variação dos tempos bem-sucedidos: desvio-padrão de ${formatDuration(stats.stdDev)} (${formatPercent(stats.cv, 1)} da média).`,
    });
  }

  return out;
}

/* ============================================================ comparação */

export interface Comparison {
  a: SessionStats;
  b: SessionStats;
  /** (B − A) / A da média dos sucessos; negativo = B mais rápido. */
  meanPct: number | null;
  bestDiff: number | null;
  /** Pontos percentuais (B − A). */
  successRatePp: number | null;
  perMinuteDiff: number | null;
  /** Pontos percentuais do coeficiente de variação (B − A); negativo = B mais consistente. */
  cvPp: number | null;
  differences: string[];
  notes: string[];
}

export function compareSessions(a: CycleSession, b: CycleSession): Comparison {
  const sa = sessionStats(a);
  const sb = sessionStats(b);
  const differences: string[] = [];
  if (a.config.type !== b.config.type) differences.push("Os tipos de teste são diferentes.");
  if (a.config.mode !== b.config.mode) differences.push("As modalidades são diferentes.");
  else if (a.config.mode === "time" && a.config.durationMs !== b.config.durationMs) differences.push("As janelas de tempo são diferentes.");
  else if (a.config.mode === "reps" && a.config.repetitions !== b.config.repetitions) differences.push("As quantidades de repetições são diferentes.");
  if (a.config.targetMs !== b.config.targetMs) differences.push("As metas de tempo são diferentes.");

  const meanPct = sa.mean != null && sb.mean != null && sa.mean > 0 ? (sb.mean - sa.mean) / sa.mean : null;
  const bestDiff = sa.best != null && sb.best != null ? sb.best - sa.best : null;
  const successRatePp = sa.successRate != null && sb.successRate != null ? (sb.successRate - sa.successRate) * 100 : null;
  const perMinuteDiff = sa.perMinute != null && sb.perMinute != null ? sb.perMinute - sa.perMinute : null;
  const cvPp = sa.cv != null && sb.cv != null ? (sb.cv - sa.cv) * 100 : null;

  // Cada eixo é lido separadamente: nenhuma sessão é declarada "melhor".
  const notes: string[] = [];
  if (meanPct != null) {
    notes.push(
      Math.abs(meanPct) < 0.005
        ? "Velocidade: tempos médios praticamente iguais."
        : `Velocidade: média de B ${formatPercent(Math.abs(meanPct), 1)} ${meanPct < 0 ? "menor (mais rápida)" : "maior (mais lenta)"} que a de A.`,
    );
  } else notes.push("Velocidade: sem ciclos bem-sucedidos nas duas sessões para comparar.");
  if (successRatePp != null) {
    notes.push(
      Math.abs(successRatePp) < 0.5
        ? "Confiabilidade: taxas de sucesso praticamente iguais."
        : `Confiabilidade: taxa de sucesso de B ${formatNumber(Math.abs(successRatePp), 1)} p.p. ${successRatePp > 0 ? "acima" : "abaixo"} da de A.`,
    );
  }
  if (cvPp != null) {
    notes.push(
      Math.abs(cvPp) < 0.5
        ? "Consistência: variação dos tempos praticamente igual."
        : `Consistência: variação de B ${formatNumber(Math.abs(cvPp), 1)} p.p. ${cvPp < 0 ? "menor (mais regular)" : "maior (menos regular)"} que a de A.`,
    );
  } else notes.push(`Consistência: precisa de pelo menos ${MIN_SAMPLES_STDDEV} sucessos em cada sessão.`);
  if (bestDiff != null && bestDiff !== 0) notes.push(`Melhor tempo: B ${formatDelta(bestDiff)} em relação a A.`);

  return { a: sa, b: sb, meanPct, bestDiff, successRatePp, perMinuteDiff, cvPp, differences, notes };
}
