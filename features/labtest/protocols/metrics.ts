// ---------------------------------------------------------------------------
// Construtores de métricas reaproveitados pelos protocolos. Cada um devolve
// uma `ProtocolMetricDef` pura (valor por tentativa + forma de resumir).
// ---------------------------------------------------------------------------

import { mean, median, stdDev } from "@/features/labtest/core/statistics";
import { asNumber, settingList } from "@/features/labtest/core/validation";
import {
  snapshotMissionMax,
  type CatalogSnapshot,
} from "@/features/labtest/competitions/fll/catalog";
import type { EventResult, EventStatus, MissionResult } from "@/features/labtest/core/types";

import type {
  MetricContext,
  MetricDirection,
  ProtocolMetricDef,
  ProtocolRecord,
  SettingListItem,
} from "@/features/labtest/core/types";

const num = (r: ProtocolRecord, key: string) => asNumber(r.values[key]);

/** Taxa de sucesso (%): a tentativa conta 1 se "success", 0 se parcial/falha. */
export const successRate = (label = "Taxa de sucesso"): ProtocolMetricDef => ({
  key: "success_rate",
  label,
  unit: "%",
  direction: "maximize",
  aggregate: "rate",
  format: "percent",
  perAttempt: (r) => (r.outcome ? (r.outcome === "success" ? 1 : 0) : null),
});

/** Confiabilidade: limite inferior de Wilson (95%) da taxa de sucesso. */
export const reliability = (): ProtocolMetricDef => ({
  key: "reliability",
  label: "Confiabilidade",
  unit: "%",
  description: "Taxa de sucesso corrigida pelo tamanho da amostra (limite inferior de Wilson, 95%).",
  direction: "maximize",
  aggregate: "reliability",
  format: "percent",
  perAttempt: (r) => (r.outcome ? (r.outcome === "success" ? 1 : 0) : null),
});

export const valueMetric = (
  field: string,
  label: string,
  opts: {
    unit?: string;
    direction?: MetricDirection;
    aggregate?: ProtocolMetricDef["aggregate"];
    isScore?: boolean;
    format?: ProtocolMetricDef["format"];
    key?: string;
    description?: string;
  } = {},
): ProtocolMetricDef => ({
  key: opts.key ?? field,
  label,
  unit: opts.unit,
  description: opts.description,
  direction: opts.direction ?? "maximize",
  aggregate: opts.aggregate ?? "mean",
  isScore: opts.isScore,
  format: opts.format ?? (opts.unit === "s" ? "seconds" : "decimal"),
  perAttempt: (r) => num(r, field),
});

/** Consistência: coeficiente de variação (%) de um campo. Menor é melhor. */
export const consistency = (field: string, label = "Variação (CV)"): ProtocolMetricDef => ({
  key: `${field}__cv`,
  label,
  unit: "%",
  description: "Desvio-padrão dividido pela média. Quanto menor, mais consistente.",
  direction: "minimize",
  aggregate: "cv",
  format: "percent",
  perAttempt: (r) => num(r, field),
});

/** Repetibilidade: desvio-padrão de um campo. Menor é melhor. */
export const repeatability = (field: string, label: string, unit?: string): ProtocolMetricDef => ({
  key: `${field}__sd`,
  label,
  unit,
  description: "Desvio-padrão entre as tentativas.",
  direction: "minimize",
  aggregate: "stdDev",
  format: "decimal",
  perAttempt: (r) => num(r, field),
});

export const failuresPerAttempt = (): ProtocolMetricDef => ({
  key: "failures",
  label: "Falhas por tentativa",
  direction: "minimize",
  aggregate: "mean",
  format: "decimal",
  perAttempt: (r) => r.failures.length,
});

/** Falhas de um conjunto de tipos (ex.: só mecânicas). */
export const failuresOfType = (key: string, label: string, types: string[]): ProtocolMetricDef => ({
  key,
  label,
  direction: "minimize",
  aggregate: "sum",
  format: "int",
  perAttempt: (r) => r.failures.filter((f) => types.includes(f)).length,
});

export const interventions = (): ProtocolMetricDef => ({
  key: "interventions",
  label: "Intervenções",
  direction: "minimize",
  aggregate: "mean",
  format: "decimal",
  perAttempt: (r) => asNumber(r.interventions),
});

/** Razão entre dois campos (ex.: obstáculos superados / total), em %. */
export const ratio = (
  key: string,
  label: string,
  numerator: string,
  denominator: string,
): ProtocolMetricDef => ({
  key,
  label,
  unit: "%",
  direction: "maximize",
  aggregate: "mean",
  format: "percent",
  perAttempt: (r) => {
    const a = num(r, numerator);
    const b = num(r, denominator);
    return a === null || b === null || b === 0 ? null : a / b;
  },
});

/** Itens concluídos (checklist) em %. */
export const itemsDone = (label = "Itens concluídos"): ProtocolMetricDef => ({
  key: "items_done",
  label,
  unit: "%",
  direction: "maximize",
  aggregate: "mean",
  format: "percent",
  perAttempt: (r) => (r.items?.length ? r.items.filter((i) => i.done).length / r.items.length : null),
});

/* ------------------------------------------------------------- ciclos */

const successfulCycles = (r: ProtocolRecord) => (r.cycles ?? []).filter((c) => c.success);

export const cycleMetrics = (): ProtocolMetricDef[] => [
  {
    key: "cycle_mean",
    label: "Tempo médio de ciclo",
    unit: "s",
    direction: "minimize",
    format: "seconds",
    perAttempt: (r) => mean(successfulCycles(r).map((c) => c.durationSec)),
  },
  {
    key: "cycle_median",
    label: "Mediana do ciclo",
    unit: "s",
    direction: "minimize",
    format: "seconds",
    perAttempt: (r) => median(successfulCycles(r).map((c) => c.durationSec)),
  },
  {
    key: "cycle_best",
    label: "Melhor ciclo",
    unit: "s",
    direction: "minimize",
    aggregate: "min",
    format: "seconds",
    perAttempt: (r) => {
      const v = successfulCycles(r).map((c) => c.durationSec);
      return v.length ? Math.min(...v) : null;
    },
  },
  {
    key: "cycle_worst",
    label: "Pior ciclo",
    unit: "s",
    direction: "minimize",
    aggregate: "max",
    format: "seconds",
    perAttempt: (r) => {
      const v = successfulCycles(r).map((c) => c.durationSec);
      return v.length ? Math.max(...v) : null;
    },
  },
  {
    key: "cycle_sd",
    label: "Desvio-padrão do ciclo",
    unit: "s",
    direction: "minimize",
    format: "seconds",
    perAttempt: (r) => stdDev(successfulCycles(r).map((c) => c.durationSec)),
  },
  {
    key: "cycle_success",
    label: "Ciclos bem-sucedidos",
    unit: "%",
    direction: "maximize",
    format: "percent",
    perAttempt: (r) => (r.cycles?.length ? successfulCycles(r).length / r.cycles.length : null),
  },
  {
    key: "cycles_per_minute",
    label: "Ciclos por minuto",
    direction: "maximize",
    format: "decimal",
    description: "Ciclos bem-sucedidos divididos pelo tempo total da tentativa (falhas incluídas no tempo).",
    perAttempt: (r) => {
      const total = (r.cycles ?? []).reduce((s, c) => s + c.durationSec, 0);
      return total > 0 ? successfulCycles(r).length / (total / 60) : null;
    },
  },
];

/** Tempo médio de cada etapa do ciclo (para achar o gargalo). */
export function stageMeans(r: ProtocolRecord, stageIds: string[]): Record<string, number | null> {
  return Object.fromEntries(
    stageIds.map((id) => [id, mean((r.cycles ?? []).map((c) => c.stages?.[id] ?? null))]),
  );
}

/* ------------------------------------------------------- apresentação */

export const sceneMetrics = (list: string): ProtocolMetricDef[] => [
  {
    key: "scene_correct",
    label: "Execução correta",
    unit: "%",
    description: "Cenas concluídas sem falhas.",
    direction: "maximize",
    format: "percent",
    perAttempt: (r) =>
      r.scenes?.length ? r.scenes.filter((s) => s.completed && s.failures === 0).length / r.scenes.length : null,
  },
  {
    key: "scene_duration",
    label: "Duração média",
    unit: "s",
    direction: "target",
    format: "seconds",
    perAttempt: (r) => mean((r.scenes ?? []).map((s) => s.actualSec)),
  },
  {
    key: "scene_time_error",
    label: "Diferença previsto × real",
    unit: "s",
    description: "Média da diferença absoluta entre a duração prevista e a real.",
    direction: "minimize",
    format: "seconds",
    perAttempt: (r, ctx) => {
      const scenes = settingList(ctx.settings, list);
      return mean(
        (r.scenes ?? []).map((s) => {
          const expected = asNumber(scenes.find((x) => x.id === s.sceneId)?.expectedSec);
          return expected === null || s.actualSec === null ? null : Math.abs(s.actualSec - expected);
        }),
      );
    },
  },
  {
    key: "scene_failures",
    label: "Falhas por cena",
    direction: "minimize",
    format: "decimal",
    perAttempt: (r) => mean((r.scenes ?? []).map((s) => s.failures)),
  },
  {
    key: "scene_interventions",
    label: "Intervenções",
    direction: "minimize",
    aggregate: "mean",
    format: "decimal",
    perAttempt: (r) => (r.scenes?.length ? r.scenes.reduce((a, s) => a + s.interventions, 0) : null),
  },
];

/** Erro de sincronização de cada evento (real − previsto), em segundos. */
export function eventErrors(r: ProtocolRecord, events: readonly SettingListItem[]) {
  return (r.events ?? []).map((e) => {
    const expected = asNumber(events.find((x) => x.id === e.eventId)?.expectedSec);
    return {
      eventId: e.eventId,
      error: expected === null || e.actualSec === null ? null : e.actualSec - expected,
      missed: e.actualSec === null,
    };
  });
}

export const syncMetrics = (list: string, toleranceKey: string): ProtocolMetricDef[] => {
  const errors = (r: ProtocolRecord, ctx: MetricContext) => eventErrors(r, settingList(ctx.settings, list));
  const tolerance = (ctx: MetricContext) => asNumber(ctx.settings[toleranceKey]) ?? 0.5;
  return [
    {
      key: "sync_abs_error",
      label: "Erro absoluto médio",
      unit: "s",
      direction: "minimize",
      format: "seconds",
      perAttempt: (r, ctx) => mean(errors(r, ctx).map((e) => (e.error === null ? null : Math.abs(e.error)))),
    },
    {
      key: "sync_delay",
      label: "Atraso médio",
      unit: "s",
      description: "Média só dos eventos que aconteceram depois do previsto.",
      direction: "minimize",
      format: "seconds",
      perAttempt: (r, ctx) => mean(errors(r, ctx).map((e) => (e.error !== null && e.error > 0 ? e.error : null))),
    },
    {
      key: "sync_advance",
      label: "Adiantamento médio",
      unit: "s",
      description: "Média só dos eventos que aconteceram antes do previsto.",
      direction: "minimize",
      format: "seconds",
      perAttempt: (r, ctx) => mean(errors(r, ctx).map((e) => (e.error !== null && e.error < 0 ? -e.error : null))),
    },
    {
      key: "sync_on_time",
      label: "Eventos corretos",
      unit: "%",
      description: "Eventos dentro da tolerância configurada.",
      direction: "maximize",
      format: "percent",
      perAttempt: (r, ctx) => {
        const list = errors(r, ctx);
        if (!list.length) return null;
        const tol = tolerance(ctx);
        return list.filter((e) => e.error !== null && Math.abs(e.error) <= tol).length / list.length;
      },
    },
    {
      key: "sync_consistency",
      label: "Consistência temporal",
      unit: "s",
      description: "Desvio-padrão dos erros de sincronização na tentativa.",
      direction: "minimize",
      format: "seconds",
      perAttempt: (r, ctx) => stdDev(errors(r, ctx).map((e) => e.error)),
    },
  ];
};

/* ------------------------------------------------------------ rubrica */

export const rubricMetric = (list: string): ProtocolMetricDef => ({
  key: "rubric_score",
  label: "Nota ponderada",
  unit: "%",
  direction: "maximize",
  format: "percent",
  perAttempt: (r, ctx) => {
    const criteria = settingList(ctx.settings, list);
    let got = 0;
    let possible = 0;
    for (const c of criteria) {
      const score = r.scores?.[c.id];
      if (score === null || score === undefined) continue;
      const weight = asNumber(c.weight) ?? 1;
      const maxScore = asNumber(c.max) ?? 5;
      got += (score / maxScore) * weight;
      possible += weight;
    }
    return possible > 0 ? got / possible : null;
  },
});

/* ------------------------------------------------------------ partida */

export const matchMetrics = (): ProtocolMetricDef[] => [
  {
    key: "match_total",
    label: "Pontuação",
    unit: "pts",
    direction: "maximize",
    isScore: true,
    format: "int",
    perAttempt: (r) => r.match?.score?.total ?? null,
  },
  {
    key: "match_penalties",
    label: "Pontos em faltas",
    unit: "pts",
    direction: "minimize",
    format: "int",
    perAttempt: (r) => r.match?.score?.penalties ?? null,
  },
];

export const phaseMetric = (phase: string, label: string): ProtocolMetricDef => ({
  key: `match_${phase}`,
  label,
  unit: "pts",
  direction: "maximize",
  format: "int",
  perAttempt: (r) => r.match?.score?.byPhase[phase] ?? null,
});

/* ------------------------------------------- missões do catálogo (FLL/FE) */


/** Status de uma missão: o marcado, ou o que os pontos dizem (máximo = sucesso). */
export function missionStatus(m: MissionResult, catalog: CatalogSnapshot | null | undefined): MissionResult["status"] {
  if (m.status) return m.status;
  if (m.points === null || m.points === undefined || !catalog) return null;
  const max = snapshotMissionMax(catalog, m.missionId);
  if (max === null) return null;
  return m.points >= max ? "success" : m.points > 0 ? "partial" : "failure";
}

const detailed = (r: ProtocolRecord) => (r.missions ?? []).filter((m) => typeof m.points === "number");

/** Soma dos pontos das missões registradas em detalhe (null se nenhuma). */
export const missionPoints = (label = "Pontuação"): ProtocolMetricDef => ({
  key: "mission_points",
  label,
  unit: "pts",
  direction: "maximize",
  isScore: true,
  format: "int",
  description: "Pelo pontuador oficial, só nas tentativas com registro detalhado.",
  perAttempt: (r) => {
    const list = detailed(r);
    return list.length ? list.reduce((s, m) => s + (m.points ?? 0), 0) : null;
  },
});

/** Pontos obtidos ÷ máximo possível das missões registradas em detalhe. */
export const missionYield = (label = "Aproveitamento"): ProtocolMetricDef => ({
  key: "mission_yield",
  label,
  unit: "%",
  direction: "maximize",
  format: "percent",
  perAttempt: (r, ctx) => {
    let got = 0;
    let max = 0;
    for (const m of detailed(r)) {
      const top = ctx.catalog ? snapshotMissionMax(ctx.catalog, m.missionId) : null;
      if (top === null) continue;
      got += m.points ?? 0;
      max += top;
    }
    return max > 0 ? got / max : null;
  },
});

export const pointsLost = (): ProtocolMetricDef => ({
  key: "points_lost",
  label: "Pontos perdidos",
  unit: "pts",
  description: "Máximo possível menos o obtido, nas missões registradas em detalhe.",
  direction: "minimize",
  format: "int",
  perAttempt: (r, ctx) => {
    const list = detailed(r);
    if (!list.length || !ctx.catalog) return null;
    return list.reduce((s, m) => s + Math.max(0, (snapshotMissionMax(ctx.catalog!, m.missionId) ?? 0) - (m.points ?? 0)), 0);
  },
});

/** Missões concluídas (sucesso) entre as que têm status na tentativa. */
export const missionsCompleted = (label = "Missões concluídas"): ProtocolMetricDef => ({
  key: "missions_completed",
  label,
  unit: "%",
  direction: "maximize",
  format: "percent",
  perAttempt: (r, ctx) => {
    const st = (r.missions ?? []).map((m) => missionStatus(m, ctx.catalog)).filter((s) => s !== null);
    return st.length ? st.filter((s) => s === "success").length / st.length : null;
  },
});

export const missionsSkipped = (): ProtocolMetricDef => ({
  key: "missions_skipped",
  label: "Missões não realizadas",
  direction: "minimize",
  format: "decimal",
  perAttempt: (r) => (r.missions?.length ? r.missions.filter((m) => m.status === "skipped").length : null),
});

/** Pontos por segundo (pontuação detalhada ÷ tempo da tentativa). */
export const pointsPerSecond = (timeField: string): ProtocolMetricDef => ({
  key: "points_per_second",
  label: "Pontos por segundo",
  unit: "pts/s",
  direction: "maximize",
  format: "decimal",
  perAttempt: (r) => {
    const list = detailed(r);
    const t = asNumber(r.values[timeField]);
    if (!list.length || !t) return null;
    return list.reduce((s, m) => s + (m.points ?? 0), 0) / t;
  },
});

/* --------------------------------------- acontecimentos com marcação */

/** Status do acontecimento: marcado no ensaio ou derivado do instante. */
export function eventStatusOf(
  e: EventResult,
  expectedSec: number | null,
  toleranceSec: number,
): EventStatus | null {
  if (e.status) return e.status;
  if (e.actualSec === null || expectedSec === null) return null;
  const err = e.actualSec - expectedSec;
  if (Math.abs(err) <= toleranceSec) return "ok";
  return err < 0 ? "early" : "late";
}

export const eventStatusMetrics = (list: string, toleranceKey?: string): ProtocolMetricDef[] => {
  const statuses = (r: ProtocolRecord, ctx: MetricContext) => {
    const defs = settingList(ctx.settings, list);
    const tol = toleranceKey ? (asNumber(ctx.settings[toleranceKey]) ?? 0.5) : 0.5;
    return (r.events ?? [])
      .map((e) => eventStatusOf(e, asNumber(defs.find((d) => d.id === e.eventId)?.expectedSec), tol))
      .filter((s): s is EventStatus => s !== null);
  };
  const share = (key: string, label: string, which: EventStatus[], direction: MetricDirection): ProtocolMetricDef => ({
    key,
    label,
    unit: "%",
    direction,
    format: "percent",
    perAttempt: (r, ctx) => {
      const st = statuses(r, ctx);
      return st.length ? st.filter((s) => which.includes(s)).length / st.length : null;
    },
  });
  return [
    share("events_ok", "Acontecimentos no tempo certo", ["ok"], "maximize"),
    share("events_off_time", "Antecipados ou atrasados", ["early", "late"], "minimize"),
    share("events_missed", "Não executados", ["missed"], "minimize"),
    share("events_wrong", "Executados incorretamente", ["wrong"], "minimize"),
  ];
};

/* ---------------------------------------------------- participantes */

export const participantMetrics = (dutiesList: string): ProtocolMetricDef[] => [
  {
    key: "duties_done",
    label: "Responsabilidades cumpridas",
    unit: "%",
    direction: "maximize",
    format: "percent",
    perAttempt: (r, ctx) => {
      const duties = settingList(ctx.settings, dutiesList);
      if (!duties.length || !r.participants?.length) return null;
      const done = new Set(r.participants.flatMap((p) => p.done));
      return duties.filter((d) => done.has(d.id)).length / duties.length;
    },
  },
  {
    key: "idle_time",
    label: "Tempo ocioso / espera",
    unit: "s",
    direction: "minimize",
    format: "seconds",
    description: "Soma do tempo em que participantes ficaram esperando outro.",
    perAttempt: (r) => {
      const v = (r.participants ?? []).map((p) => p.waitSec).filter((x): x is number => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) : null;
    },
  },
];

/* ------------------------------------------------------- contadores */

/** Soma dos contadores de um tipo por minuto de treino (`values[timeField]`). */
export const countersPerMinute = (
  key: string,
  label: string,
  list: string,
  kinds: string[],
  timeField: string,
  direction: MetricDirection = "maximize",
): ProtocolMetricDef => ({
  key,
  label,
  unit: "/min",
  direction,
  format: "decimal",
  perAttempt: (r, ctx) => {
    const t = asNumber(r.values[timeField]);
    if (!t || !r.counters) return null;
    const total = settingList(ctx.settings, list)
      .filter((c) => kinds.includes(String(c.kind ?? "acao")))
      .reduce((s, c) => s + (r.counters?.[c.id] ?? 0), 0);
    return total / (t / 60);
  },
});

/** Pontos do treino: informados, ou contadores × pontos de cada ação. */
export function counterPoints(r: ProtocolRecord, ctx: MetricContext, pointsField = "pontos"): number | null {
  const typed = asNumber(r.values[pointsField]);
  if (typed !== null) return typed;
  if (!r.counters) return null;
  const list = settingList(ctx.settings, "contadores").filter((c) => asNumber(c.pontos) !== null);
  if (!list.length) return null;
  return list.reduce((s, c) => s + (r.counters?.[c.id] ?? 0) * (asNumber(c.pontos) ?? 0), 0);
}
