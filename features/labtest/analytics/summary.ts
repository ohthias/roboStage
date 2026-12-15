// ---------------------------------------------------------------------------
// LabTest Analytics — camada reutilizável de indicadores.
//
// Recebe o protocolo, a configuração congelada do teste e as tentativas, e
// devolve indicadores universais (amostra, taxa de sucesso, média, mediana,
// mínimos e máximos, desvio-padrão, falhas, metas) e os do protocolo. Puro:
// roda no navegador e nos testes. Sem dado = null (nunca zero inventado).
// ---------------------------------------------------------------------------

import {
  coefficientOfVariation,
  max,
  mean,
  median,
  min,
  stdDev,
  sum,
  summarize,
  wilsonLowerBound,
  type SampleSummary,
} from "@/features/labtest/core/statistics";
import { fieldOptions, settingList, asNumber } from "@/features/labtest/core/validation";
import type {
  MetricContext,
  MetricDirection,
  ProtocolDefinition,
  ProtocolGoal,
  ProtocolMetricDef,
  ProtocolRecord,
  ProtocolSettings,
} from "@/features/labtest/core/types";
import { displayMetricValue } from "@/features/labtest/protocols/runtime";
import { eventErrors, eventStatusOf, missionStatus } from "@/features/labtest/protocols/metrics";
import { missionLabel, snapshotMissionMax } from "@/features/labtest/competitions/fll/catalog";

export interface AnalyzedAttempt {
  id: string;
  executionNumber: number;
  createdAt: string;
  versionId: string | null;
  record: ProtocolRecord;
}

export interface GoalStatus {
  target: number;
  direction: MetricDirection;
  met: boolean | null;
}

export interface MetricSummary {
  metric: ProtocolMetricDef;
  /** Valor agregado, já na unidade de exibição (percentuais em 0–100). */
  value: number | null;
  /** Tentativas válidas com valor para esta métrica. */
  n: number;
  /** Tentativas válidas sem valor (sem dado ≠ zero). */
  missing: number;
  /** Estatística dos valores por tentativa, na unidade de exibição. */
  stats: SampleSummary;
  goal: GoalStatus | null;
}

/** Tolerância para metas do tipo "aproximar de um valor": 5% do alvo. */
export const TARGET_TOLERANCE = 0.05;

export function goalMet(value: number | null, goal: Pick<ProtocolGoal, "target" | "direction">): boolean | null {
  if (value === null) return null;
  if (goal.direction === "maximize") return value >= goal.target;
  if (goal.direction === "minimize") return value <= goal.target;
  const tol = Math.max(Math.abs(goal.target) * TARGET_TOLERANCE, 0.5);
  return Math.abs(value - goal.target) <= tol;
}

/** Aceita só a configuração (testes antigos) ou o contexto completo (com catálogo). */
export type ContextInput = ProtocolSettings | MetricContext;
export function toCtx(input: ContextInput): MetricContext {
  const maybe = input as Partial<MetricContext>;
  return maybe && typeof maybe.settings === "object" && maybe.settings !== null && !Array.isArray(maybe.settings)
    ? (input as MetricContext)
    : { settings: input as ProtocolSettings, catalog: null };
}

function safe(fn: () => number | null): number | null {
  try {
    const v = fn();
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** Valor agregado de uma métrica (na unidade interna: taxas em 0–1). */
export function aggregateMetric(metric: ProtocolMetricDef, values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  switch (metric.aggregate ?? "mean") {
    case "median":
      return median(v);
    case "sum":
      return sum(v);
    case "max":
      return max(v);
    case "min":
      return min(v);
    case "stdDev":
      return stdDev(v);
    case "cv":
      return coefficientOfVariation(v);
    case "reliability":
      return v.length ? wilsonLowerBound(v.filter((x) => x >= 1).length, v.length) : null;
    case "rate":
    case "mean":
    default:
      return mean(v);
  }
}

/** Valores por tentativa na unidade de exibição. */
function perAttemptDisplay(metric: ProtocolMetricDef, value: number | null): number | null {
  if (value === null) return null;
  // Dispersões mostram o valor bruto por tentativa (a dispersão é do conjunto).
  if (metric.aggregate === "cv" || metric.aggregate === "stdDev") return Math.round(value * 100) / 100;
  if (metric.aggregate === "reliability") return value * 100;
  return displayMetricValue(metric, value);
}

function aggregateDisplay(metric: ProtocolMetricDef, value: number | null): number | null {
  if (value === null) return null;
  if (metric.aggregate === "cv" || metric.aggregate === "reliability" || metric.aggregate === "rate") {
    return Math.round(value * 10000) / 100;
  }
  if (metric.aggregate === "stdDev") return Math.round(value * 100) / 100;
  return displayMetricValue(metric, value);
}

/** Mínimo padrão: dispersões e confiabilidade só com 3 tentativas com valor. */
export function minSampleOf(metric: ProtocolMetricDef) {
  if (metric.minSample) return metric.minSample;
  return metric.aggregate === "stdDev" || metric.aggregate === "cv" || metric.aggregate === "reliability" ? 3 : 1;
}

export function summarizeMetric(
  metric: ProtocolMetricDef,
  attempts: AnalyzedAttempt[],
  ctxInput: ContextInput,
  goals: ProtocolGoal[] = [],
): MetricSummary {
  const ctx = toCtx(ctxInput);
  const valid = attempts.filter((a) => a.record.valid);
  const raw = valid.map((a) => safe(() => metric.perAttempt(a.record, ctx)));
  const withValue = raw.filter((v) => v !== null).length;
  // Sem amostra suficiente, o indicador não é calculado (fica "—").
  const value = withValue >= minSampleOf(metric) ? aggregateDisplay(metric, aggregateMetric(metric, raw)) : null;
  const goal = goals.find((g) => g.metric === metric.key);
  return {
    metric,
    value,
    n: raw.filter((v) => v !== null).length,
    missing: raw.filter((v) => v === null).length,
    stats: summarize(raw.map((v) => perAttemptDisplay(metric, v))),
    goal: goal ? { target: goal.target, direction: goal.direction, met: goalMet(value, goal) } : null,
  };
}

export interface FailureCount {
  id: string;
  label: string;
  count: number;
}

export interface ProtocolAnalysis {
  attempts: number;
  valid: number;
  invalid: number;
  outcomes: { success: number; partial: number; failure: number; unrated: number };
  metrics: MetricSummary[];
  /** Linha por tentativa (válida): métrica → valor de exibição. */
  series: { executionNumber: number; createdAt: string; versionId: string | null; values: Record<string, number | null> }[];
  failures: FailureCount[];
  goals: { total: number; met: number; evaluated: number };
}

export function analyzeProtocol(
  protocol: ProtocolDefinition,
  ctxInput: ContextInput,
  goals: ProtocolGoal[],
  attempts: AnalyzedAttempt[],
): ProtocolAnalysis {
  const ctx = toCtx(ctxInput);
  const ordered = [...attempts].sort((a, b) => a.executionNumber - b.executionNumber);
  const valid = ordered.filter((a) => a.record.valid);
  const metrics = protocol.metrics.map((m) => summarizeMetric(m, ordered, ctx, goals));

  const failureLabels = new Map(protocol.failureTypes.map((f) => [f.id, f.label]));
  const failureCounts = new Map<string, number>();
  for (const a of valid) {
    for (const f of a.record.failures) failureCounts.set(f, (failureCounts.get(f) ?? 0) + 1);
    for (const c of a.record.cycles ?? []) {
      if (c.failure) failureCounts.set(c.failure, (failureCounts.get(c.failure) ?? 0) + 1);
    }
  }

  const outcomes = { success: 0, partial: 0, failure: 0, unrated: 0 };
  for (const a of valid) outcomes[a.record.outcome ?? "unrated"]++;

  const goalRows = metrics.filter((m) => m.goal);
  return {
    attempts: ordered.length,
    valid: valid.length,
    invalid: ordered.length - valid.length,
    outcomes,
    metrics,
    series: valid.map((a) => ({
      executionNumber: a.executionNumber,
      createdAt: a.createdAt,
      versionId: a.versionId,
      values: Object.fromEntries(
        protocol.metrics.map((m) => [m.key, perAttemptDisplay(m, safe(() => m.perAttempt(a.record, ctx)))]),
      ),
    })),
    failures: [...failureCounts.entries()]
      .map(([id, count]) => ({ id, label: failureLabels.get(id) ?? id, count }))
      .sort((a, b) => b.count - a.count),
    goals: {
      total: goalRows.length,
      evaluated: goalRows.filter((m) => m.goal?.met !== null).length,
      met: goalRows.filter((m) => m.goal?.met === true).length,
    },
  };
}

/* ------------------------------------------------------------ versões */

export interface VersionComparisonRow {
  versionId: string | null;
  attempts: number;
  values: Record<string, number | null>;
}

/** Indicadores agregados por versão do experimento (tentativas válidas). */
export function compareVersions(
  protocol: ProtocolDefinition,
  ctxInput: ContextInput,
  attempts: AnalyzedAttempt[],
  versionOrder: (string | null)[],
): VersionComparisonRow[] {
  const ctx = toCtx(ctxInput);
  return versionOrder
    .map((versionId) => {
      const group = attempts.filter((a) => a.versionId === versionId);
      return {
        versionId,
        attempts: group.filter((a) => a.record.valid).length,
        values: Object.fromEntries(
          protocol.metrics.map((m) => [m.key, summarizeMetric(m, group, ctx).value]),
        ),
      };
    })
    .filter((row) => row.attempts > 0);
}

/* ------------------------------------------------------- por grupo/item */

export interface BreakdownRow {
  key: string;
  label: string;
  n: number;
  /** Colunas específicas do tipo de agrupamento. */
  cells: { label: string; value: number | null; unit?: string }[];
}

export function breakdown(
  protocol: ProtocolDefinition,
  ctxInput: ContextInput,
  attempts: AnalyzedAttempt[],
): BreakdownRow[] {
  const ctx = toCtx(ctxInput);
  const settings = ctx.settings;
  const by = protocol.breakdownBy;
  if (!by) return [];
  const valid = attempts.filter((a) => a.record.valid);
  const s = protocol.structure ?? {};

  // Agrupamento por campo do registro (mecanismo, piloto, situação…).
  if (by.field) {
    const field = protocol.recordFields.find((f) => f.key === by.field);
    const options = field ? fieldOptions(field, settings) : [];
    const groups = new Map<string, AnalyzedAttempt[]>();
    for (const a of valid) {
      const raw = a.record.values[by.field];
      if (raw === null || raw === undefined || raw === "") continue;
      const key = String(raw).trim();
      groups.set(key, [...(groups.get(key) ?? []), a]);
    }
    const primary = protocol.metrics.find((m) => m.key === protocol.view.primaryMetric) ?? protocol.metrics[0];
    const second = protocol.metrics.find((m) => m !== primary && m.aggregate !== "stdDev" && m.aggregate !== "cv");
    return [...groups.entries()].map(([key, group]) => ({
      key,
      label: options.find((o) => o.value === key)?.label ?? key,
      n: group.length,
      cells: [primary, second]
        .filter((m): m is ProtocolMetricDef => Boolean(m))
        .map((m) => ({ label: m.label, value: summarizeMetric(m, group, ctx).value, unit: unitOf(m) })),
    }));
  }

  // Por missão do catálogo (saída, sequência).
  if (s.missions && ctx.catalog) {
    const catalog = ctx.catalog;
    return catalog.missions.map((def) => {
      const results = valid.flatMap((a) => (a.record.missions ?? []).filter((m) => m.missionId === def.id));
      const statuses = results.map((m) => missionStatus(m, catalog)).filter((x) => x !== null);
      const points = results.map((m) => (typeof m.points === "number" ? m.points : null));
      const max = snapshotMissionMax(catalog, def.id);
      const meanPts = mean(points);
      return {
        key: def.id,
        label: missionLabel(catalog, def.id),
        n: statuses.length,
        cells: [
          { label: "Concluída", value: rate(statuses.map((x) => x === "success")), unit: "%" },
          { label: "Pontos médios", value: round(meanPts) },
          { label: "Máximo", value: max },
          { label: "Pontos perdidos", value: meanPts === null || max === null ? null : round(max - meanPts) },
          { label: "Falhas", value: results.filter((m) => m.status === "failure" || m.failure).length },
          { label: "Não feita", value: results.filter((m) => m.status === "skipped").length },
        ],
      };
    });
  }

  const list = settingList(settings, by.list);
  if (s.participants && by.list === s.participants.list) {
    const duties = settingList(settings, s.participants.duties);
    return list.map((person) => {
      const mine = duties.filter((d) => d.dono === person.id);
      const results = valid.flatMap((a) => (a.record.participants ?? []).filter((p) => p.participantId === person.id));
      const doneShare = results.map((p) => (mine.length ? mine.filter((d) => p.done.includes(d.id)).length / mine.length : null));
      return {
        key: person.id,
        label: String(person.name),
        n: results.length,
        cells: [
          { label: "Responsabilidades", value: mine.length },
          { label: "Cumpridas", value: (() => { const m = mean(doneShare); return m === null ? null : round(m * 100); })(), unit: "%" },
          { label: "Espera média", value: round(mean(results.map((p) => p.waitSec))), unit: "s" },
          { label: "Pontos médios", value: round(mean(results.map((p) => p.points))) },
        ],
      };
    });
  }
  if (s.scenes && by.list === s.scenes.list) {
    return list.map((scene) => {
      const results = valid.flatMap((a) => (a.record.scenes ?? []).filter((r) => r.sceneId === scene.id));
      const expected = asNumber(scene.expectedSec);
      return {
        key: scene.id,
        label: String(scene.name),
        n: results.length,
        cells: [
          { label: "Corretas", value: rate(results.map((r) => r.completed && r.failures === 0)), unit: "%" },
          { label: "Duração média", value: round(mean(results.map((r) => r.actualSec))), unit: "s" },
          { label: "Prevista", value: expected, unit: "s" },
          { label: "Falhas", value: round(mean(results.map((r) => r.failures))) },
        ],
      };
    });
  }
  if (s.events && by.list === s.events.list) {
    return list.map((event) => {
      const errors = valid.flatMap((a) => eventErrors(a.record, list).filter((e) => e.eventId === event.id));
      const tol = asNumber(settings[s.events?.toleranceKey ?? ""]) ?? 0.5;
      const statuses = valid
        .flatMap((a) => (a.record.events ?? []).filter((e) => e.eventId === event.id))
        .map((e) => eventStatusOf(e, asNumber(event.expectedSec), tol))
        .filter((x) => x !== null);
      const cells: BreakdownRow["cells"] = [];
      if (s.events?.statuses) {
        cells.push(
          { label: "No tempo", value: rate(statuses.map((x) => x === "ok")), unit: "%" },
          { label: "Fora do tempo", value: statuses.filter((x) => x === "early" || x === "late").length },
          { label: "Não executado", value: statuses.filter((x) => x === "missed").length },
          { label: "Errado", value: statuses.filter((x) => x === "wrong").length },
        );
      }
      cells.push({ label: "Erro médio", value: round(mean(errors.map((e) => e.error))), unit: "s" });
      // Sem marcação = sem dado (não entra como erro nem como zero).
      cells.push({ label: "Sem marcação", value: valid.length - statuses.length });
      return { key: event.id, label: String(event.name), n: Math.max(statuses.length, errors.filter((e) => e.error !== null).length), cells };
    });
  }
  if (s.items && by.list === s.items.list) {
    return list.map((item) => {
      const results = valid.flatMap((a) => (a.record.items ?? []).filter((r) => r.itemId === item.id));
      const cells: BreakdownRow["cells"] = [{ label: "Concluído", value: rate(results.map((r) => r.done)), unit: "%" }];
      if (s.items?.mode === "movement") cells.push({ label: "Erro médio", value: round(mean(results.map((r) => r.error ?? null))), unit: "cm" });
      if (s.items?.mode === "interaction") cells.push({ label: "Atraso médio", value: round(mean(results.map((r) => r.delaySec ?? null))), unit: "s" });
      if (s.items?.mode !== "checklist") cells.push({ label: "Falhas", value: results.filter((r) => r.failure).length });
      return { key: item.id, label: String(item.name), n: results.length, cells };
    });
  }
  if (s.criteria && by.list === s.criteria.list) {
    return list.map((c) => {
      const scores = valid.map((a) => a.record.scores?.[c.id] ?? null);
      const maxScore = asNumber(c.max) ?? 5;
      const m = mean(scores);
      return {
        key: c.id,
        label: String(c.name),
        n: scores.filter((v) => v !== null).length,
        cells: [
          { label: "Nota média", value: round(m) },
          { label: "Máximo", value: maxScore },
          { label: "Aproveitamento", value: m === null ? null : round((m / maxScore) * 100), unit: "%" },
        ],
      };
    });
  }
  return [];
}

/** Tempo médio de cada etapa do ciclo, do maior (gargalo) para o menor. */
export function stageBottlenecks(settings: ProtocolSettings, list: string | undefined, attempts: AnalyzedAttempt[]) {
  const stages = settingList(settings, list);
  const cycles = attempts.filter((a) => a.record.valid).flatMap((a) => a.record.cycles ?? []);
  return stages
    .map((stage) => {
      const values = cycles.map((c) => c.stages?.[stage.id] ?? null);
      return {
        id: stage.id,
        label: String(stage.name),
        mean: round(mean(values)),
        n: values.filter((v) => v !== null).length,
      };
    })
    .sort((a, b) => (b.mean ?? -1) - (a.mean ?? -1));
}

const round = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);
const rate = (flags: boolean[]) => (flags.length ? round((flags.filter(Boolean).length / flags.length) * 100) : null);
const unitOf = (m: ProtocolMetricDef) =>
  m.format === "percent" || m.aggregate === "rate" || m.aggregate === "reliability" ? "%" : m.unit;
