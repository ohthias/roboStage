// ---------------------------------------------------------------------------
// Protocolos em tempo de execução: liga a configuração gravada de um teste ao
// protocolo do registry, valida tentativas e achata registros para as telas
// genéricas (histórico, painel, exportação).
// ---------------------------------------------------------------------------

import type { FieldDefinition } from "@/features/labtest/types";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { getModality, getProtocol, getRuleset } from "@/features/labtest/competitions/registry";
import { parseGoals, parseRecordValues, parseSettings, LIMITS } from "@/features/labtest/core/validation";
import type {
  MetricContext,
  Outcome,
  SourceRef,
  ProtocolDefinition,
  ProtocolMetricDef,
  ProtocolRecord,
  ProtocolSettings,
  ProtocolTestConfig,
} from "@/features/labtest/core/types";
import {
  parseCounters,
  parseCycles,
  parseEvents,
  parseItems,
  parseMatch,
  parseMissions,
  parseParticipants,
  parseScenes,
  parseScores,
} from "@/features/labtest/engines/parts";
import type { CatalogSnapshot } from "@/features/labtest/competitions/fll/catalog";

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/* ------------------------------------------------------ leitura do config */

/** O teste foi criado por um protocolo do registry (não por fluxo legado)? */
export function isProtocolConfig(config: unknown): config is ProtocolTestConfig {
  return isObj(config) && isObj(config.protocol) && typeof config.protocol.id === "string";
}

export function readProtocolConfig(config: unknown): ProtocolTestConfig | null {
  if (!isProtocolConfig(config)) return null;
  const c = config as unknown as Record<string, unknown>;
  return {
    protocol: {
      id: String((c.protocol as Record<string, unknown>).id),
      version: Number((c.protocol as Record<string, unknown>).version) || 1,
    },
    competition: isObj(c.competition)
      ? { id: String(c.competition.id ?? ""), modality: String(c.competition.modality ?? "") }
      : { id: "", modality: "" },
    ruleset: typeof c.ruleset === "string" ? c.ruleset : null,
    settings: isObj(c.settings) ? (c.settings as ProtocolSettings) : {},
    goals: Array.isArray(c.goals) ? (c.goals as ProtocolTestConfig["goals"]) : [],
    objective: typeof c.objective === "string" ? c.objective : null,
    conditions: typeof c.conditions === "string" ? c.conditions : null,
    catalog: isObj(c.catalog) && Array.isArray(c.catalog.missions) ? (c.catalog as unknown as CatalogSnapshot) : null,
    sources: Array.isArray(c.sources) ? (c.sources as SourceRef[]) : [],
    compare: isObj(c.compare) && Array.isArray(c.compare.groups) ? (c.compare as ProtocolTestConfig["compare"]) : null,
  };
}

/** Contexto das métricas de um teste (configuração congelada + snapshot). */
export function metricContext(config: Pick<ProtocolTestConfig, "settings" | "catalog">): MetricContext {
  return { settings: config.settings, catalog: config.catalog ?? null };
}

/**
 * Protocolo de qualquer teste competitivo, inclusive os antigos: os fluxos
 * de antes do registry (FLL por missões, Future Edition, rodada OBR) são
 * reconhecidos pelo formato do `config` e ganham o protocolo equivalente.
 */
export function resolveTestProtocol(test: { mode: string; config: unknown }): ProtocolDefinition | null {
  const stored = readProtocolConfig(test.config);
  if (stored) return getProtocol(stored.protocol.id);
  if (test.mode !== "runs" || !isObj(test.config)) return null;
  const c = test.config;
  if (c.edition === "future-edition") return getProtocol("fll.future-edition.match");
  if (c.edition === "obr-resgate") return getProtocol("obr.rescue.full-course");
  if (c.runMode === "round") return getProtocol("fll.challenge.round-230");
  if (c.runMode === "run-completa") return getProtocol("fll.challenge.full-round");
  if (Array.isArray(c.missions)) return getProtocol("fll.challenge.sortie");
  return null;
}

/* ----------------------------------------------------------- criação */

export interface ProtocolTestInput {
  protocolId: string;
  settings: unknown;
  goals?: unknown;
  objective?: string | null;
  conditions?: string | null;
  /** Projetos de outras ferramentas usados como referência (opcionais). */
  sources?: unknown;
  /** Protocolos de estratégia: grupos de testes comparados. */
  compare?: unknown;
}

const SOURCE_TOOLS: SourceRef["tool"][] = ["stage-motion", "stage-design", "alliance-strategy", "arena-builder", "cycle-test"];

function parseSources(raw: unknown): SourceRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 6).flatMap((r): SourceRef[] => {
    if (!isObj(r) || !SOURCE_TOOLS.includes(r.tool as SourceRef["tool"])) return [];
    const id = String(r.id ?? "").slice(0, 80);
    const name = String(r.name ?? "").trim().slice(0, 120);
    if (!id || !name) return [];
    return [
      {
        tool: r.tool as SourceRef["tool"],
        id,
        name,
        updatedAt: typeof r.updatedAt === "string" ? r.updatedAt.slice(0, 40) : null,
        summary: typeof r.summary === "string" ? r.summary.slice(0, 300) : null,
      },
    ];
  });
}

/** Grupos da comparação (os ids são conferidos no servidor contra o escopo). */
export function parseCompareGroups(raw: unknown): NonNullable<ProtocolTestConfig["compare"]> {
  const groups = isObj(raw) && Array.isArray(raw.groups) ? raw.groups : [];
  const parsed = groups.slice(0, 8).flatMap((g, i) => {
    if (!isObj(g)) return [];
    const name = String(g.name ?? "").trim().slice(0, 60) || `Estratégia ${i + 1}`;
    const testIds = Array.isArray(g.testIds)
      ? [...new Set(g.testIds.map(String).filter((id) => /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 20)
      : [];
    const planned = g.plannedScore === null || g.plannedScore === undefined || g.plannedScore === "" ? null : Number(g.plannedScore);
    if (planned !== null && (!Number.isFinite(planned) || planned < 0 || planned > 100_000)) {
      throw new ValidationError(`Pontuação planejada inválida em "${name}".`);
    }
    return [{ id: `g${i + 1}`, name, testIds, plannedScore: planned }];
  });
  if (parsed.length < 2) throw new ValidationError("Crie ao menos duas estratégias para comparar.");
  if (parsed.some((g) => g.testIds.length === 0)) throw new ValidationError("Cada estratégia precisa de ao menos um teste.");
  return { groups: parsed };
}

/** Monta o `tests.config` de um teste de protocolo (validado). */
export function buildProtocolConfig(
  input: ProtocolTestInput,
  /** Servidor: copia as missões do catálogo oficial (ver catalog.server.ts). */
  attachCatalog?: (protocol: ProtocolDefinition, settings: ProtocolSettings) => CatalogSnapshot | null,
  /** Só para testes automatizados e migrações: aceita protocolo descontinuado. */
  options: { allowDeprecated?: boolean } = {},
): {
  protocol: ProtocolDefinition;
  config: ProtocolTestConfig;
} {
  const protocol = getProtocol(input.protocolId);
  if (!protocol || (protocol.status !== "available" && !(options.allowDeprecated && protocol.status === "deprecated"))) {
    throw new ValidationError(
      protocol?.status === "deprecated"
        ? `"${protocol.name}" foi descontinuado: ${protocol.deprecated?.reason ?? "use outro protocolo."}`
        : "Protocolo indisponível.",
    );
  }
  if (protocol.legacy) {
    throw new ValidationError("Este protocolo é criado pelo fluxo da competição.");
  }
  if (!getModality(protocol.competition, protocol.modality)) {
    throw new ValidationError("Competição não encontrada.");
  }
  const settings = parseSettings(protocol, input.settings);
  const ruleset = typeof settings.ruleset === "string" ? settings.ruleset : null;
  if (protocol.compares) {
    for (const key of ["de", "ate"]) {
      const v = settings[key];
      if (typeof v === "string" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
        throw new ValidationError("Use datas no formato AAAA-MM-DD no período da comparação.");
      }
    }
  }
  if (protocol.features.includes("match-ruleset") && !getRuleset(ruleset)) {
    throw new ValidationError("Escolha a temporada da partida.");
  }
  const text = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, LIMITS.longText) : null;
  return {
    protocol,
    config: {
      protocol: { id: protocol.id, version: protocol.version },
      competition: { id: protocol.competition, modality: protocol.modality },
      ruleset,
      settings,
      goals: parseGoals(protocol, input.goals),
      objective: text(input.objective),
      conditions: text(input.conditions),
      ...(protocol.catalog ? { catalog: attachCatalog ? attachCatalog(protocol, settings) : null } : {}),
      ...(input.sources ? { sources: parseSources(input.sources) } : {}),
      ...(protocol.compares ? { compare: parseCompareGroups(input.compare) } : {}),
    },
  };
}

/* ---------------------------------------------------------- tentativas */

const OUTCOMES: Outcome[] = ["success", "partial", "failure"];

/**
 * Valida uma tentativa contra o protocolo e a configuração congelada do
 * teste. Partes derivadas (placar da partida) são recalculadas aqui.
 */
export function parseProtocolRecord(config: ProtocolTestConfig, raw: unknown): ProtocolRecord {
  const protocol = getProtocol(config.protocol.id);
  if (!protocol) throw new ValidationError("Protocolo deste teste não está mais disponível.");
  const input = isObj(raw) ? raw : {};
  const settings = config.settings;
  const s = protocol.structure ?? {};

  const outcome = protocol.askOutcome
    ? OUTCOMES.includes(input.outcome as Outcome)
      ? (input.outcome as Outcome)
      : (() => {
          throw new ValidationError("Informe o resultado da tentativa.");
        })()
    : null;

  const failureIds = new Set(protocol.failureTypes.map((f) => f.id));
  const failures = Array.isArray(input.failures) ? input.failures.map(String) : [];
  if (failures.some((f) => !failureIds.has(f)) || new Set(failures).size !== failures.length) {
    throw new ValidationError("Tipo de falha inválido.");
  }

  let interventions: number | null = null;
  if (protocol.askInterventions && input.interventions !== null && input.interventions !== undefined && input.interventions !== "") {
    const n = Number(input.interventions);
    if (!Number.isInteger(n) || n < 0 || n > 999) throw new ValidationError("Intervenções precisa ser um número inteiro.");
    interventions = n;
  }

  if (protocol.compares) throw new ValidationError("Este protocolo compara testes existentes: não tem tentativas próprias.");

  const clientKey = typeof input.clientKey === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(input.clientKey) ? input.clientKey : undefined;

  const record: ProtocolRecord = {
    protocolId: protocol.id,
    protocolVersion: config.protocol.version,
    valid: input.valid !== false,
    ...(clientKey ? { clientKey } : {}),
    ...(protocol.features.includes("quick-detailed") ? { detail: input.detail === "detailed" ? "detailed" : "quick" } : {}),
    outcome,
    values: parseRecordValues(protocol, settings, input.values),
    failures,
    ...(protocol.askInterventions ? { interventions } : {}),
    source: input.source === "cycle-test" || input.source === "timer" ? input.source : "manual",
  };

  if (protocol.engine === "cycle") record.cycles = parseCycles(input.cycles, protocol, settings);
  if (s.scenes) record.scenes = parseScenes(input.scenes, protocol, settings);
  if (s.events) record.events = parseEvents(input.events, protocol, settings);
  if (s.items) record.items = parseItems(input.items, protocol, settings);
  if (s.criteria) record.scores = parseScores(input.scores, protocol, settings);
  if (protocol.engine === "match" && protocol.features.includes("match-ruleset")) {
    record.match = parseMatch(input.match, getRuleset(config.ruleset));
  }
  if (s.missions) {
    record.missions = parseMissions(input.missions, protocol, config.catalog);
    if (s.missions.mode === "single" && record.detail === "quick") {
      // Registro rápido: só o status; critérios ficam para o detalhado.
      record.missions = record.missions.map((m) => ({ ...m, answer: null, objectives: null, points: null }));
    }
    record.rules = config.catalog ? { season: config.catalog.season, hash: config.catalog.hash } : null;
  }
  if (s.participants) record.participants = parseParticipants(input.participants, protocol, settings);
  if (s.counters) record.counters = parseCounters(input.counters, protocol, settings);

  const hasData =
    Object.values(record.values).some((v) => v !== null) ||
    record.outcome ||
    record.failures.length ||
    record.cycles?.length ||
    record.scenes?.length ||
    record.events?.some((e) => e.actualSec !== null) ||
    record.items?.some((i) => i.done || i.failure || i.error != null || i.delaySec != null) ||
    (record.scores && Object.values(record.scores).some((v) => v !== null)) ||
    record.match ||
    record.missions?.some((m) => m.status !== null || m.points !== null) ||
    record.participants?.some((p) => p.done.length || p.waitSec !== null || p.points !== null) ||
    (record.counters && Object.values(record.counters).some((v) => v > 0)) ||
    record.events?.some((e) => e.status);
  if (!hasData) throw new ValidationError("Preencha ao menos um dado da tentativa.");

  return record;
}

/** Leitura tolerante de um registro gravado (nunca lança). */
export function readStoredRecord(raw: unknown): ProtocolRecord | null {
  if (!isObj(raw) || typeof raw.protocolId !== "string") return null;
  return {
    protocolId: raw.protocolId,
    protocolVersion: Number(raw.protocolVersion) || 1,
    valid: raw.valid !== false,
    outcome: OUTCOMES.includes(raw.outcome as Outcome) ? (raw.outcome as Outcome) : null,
    values: isObj(raw.values) ? (raw.values as ProtocolRecord["values"]) : {},
    failures: Array.isArray(raw.failures) ? raw.failures.map(String) : [],
    interventions: typeof raw.interventions === "number" ? raw.interventions : null,
    cycles: Array.isArray(raw.cycles) ? (raw.cycles as ProtocolRecord["cycles"]) : undefined,
    scenes: Array.isArray(raw.scenes) ? (raw.scenes as ProtocolRecord["scenes"]) : undefined,
    events: Array.isArray(raw.events) ? (raw.events as ProtocolRecord["events"]) : undefined,
    items: Array.isArray(raw.items) ? (raw.items as ProtocolRecord["items"]) : undefined,
    scores: isObj(raw.scores) ? (raw.scores as ProtocolRecord["scores"]) : undefined,
    match: isObj(raw.match) ? (raw.match as unknown as ProtocolRecord["match"]) : undefined,
    missions: Array.isArray(raw.missions) ? (raw.missions as ProtocolRecord["missions"]) : undefined,
    participants: Array.isArray(raw.participants) ? (raw.participants as ProtocolRecord["participants"]) : undefined,
    counters: isObj(raw.counters) ? (raw.counters as ProtocolRecord["counters"]) : undefined,
    detail: raw.detail === "detailed" || raw.detail === "quick" ? raw.detail : undefined,
    rules: isObj(raw.rules) ? (raw.rules as ProtocolRecord["rules"]) : null,
    clientKey: typeof raw.clientKey === "string" ? raw.clientKey : undefined,
    source: raw.source === "cycle-test" || raw.source === "timer" ? raw.source : "manual",
  };
}

/* -------------------------------------------------------- telas genéricas */

/** Valor de uma métrica pronto para exibir (percentuais em 0–100). */
export function displayMetricValue(metric: ProtocolMetricDef, value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const v = metric.format === "percent" || metric.aggregate === "rate" || metric.aggregate === "reliability"
    ? value * 100
    : value;
  return Math.round(v * 100) / 100;
}

/**
 * Valores por tentativa (uma chave por métrica, mais os campos numéricos do
 * registro). Alimenta histórico, "Meu painel" e exportação sem código novo.
 */
export function flattenRecord(
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
  record: ProtocolRecord,
  catalog?: CatalogSnapshot | null,
): { fieldKey: string; value: number | boolean | string | null }[] {
  const ctx: MetricContext = { settings, catalog: catalog ?? null };
  const metrics = protocol.metrics
    // Métricas de dispersão só existem no conjunto, não por tentativa.
    .filter((m) => m.aggregate !== "stdDev" && m.aggregate !== "cv" && m.aggregate !== "reliability")
    .map((m) => ({ fieldKey: m.key, value: displayMetricValue(m, safe(() => m.perAttempt(record, ctx))) }));
  const metricKeys = new Set(metrics.map((m) => m.fieldKey));
  const values = protocol.recordFields
    .filter((f) => !metricKeys.has(f.key))
    .map((f) => ({ fieldKey: f.key, value: record.values[f.key] ?? null }));
  return [...metrics, ...values];
}

/**
 * Campos (colunas) correspondentes a `flattenRecord`. Levam a direção do
 * indicador (menor é melhor), "%" nas taxas e as metas definidas na criação,
 * para os painéis e a leitura do teste não tratarem tudo como "maior é melhor".
 */
export function protocolFieldDefinitions(protocol: ProtocolDefinition, goals: ProtocolTestConfig["goals"] = []): FieldDefinition[] {
  const goalOf = new Map(goals.map((g) => [g.metric, g.target]));
  const metrics = protocol.metrics
    .filter((m) => m.aggregate !== "stdDev" && m.aggregate !== "cv" && m.aggregate !== "reliability")
    .map((m, order) => {
      const percent = m.format === "percent" || m.aggregate === "rate";
      const target = goalOf.get(m.key);
      return {
        fieldKey: m.key,
        label: m.label,
        description: m.description ?? null,
        type: (m.aggregate === "rate" ? "number" : m.format === "seconds" ? "duration" : "number") as "number" | "duration",
        unit: m.unit ?? (percent ? "%" : null),
        order,
        ...(m.direction === "minimize" ? { lowerIsBetter: true } : {}),
        ...(typeof target === "number" ? { targetValue: target } : {}),
      };
    });
  const metricKeys = new Set(metrics.map((m) => m.fieldKey));
  const values = protocol.recordFields
    .filter((f) => !metricKeys.has(f.key))
    .map((f, i) => ({
      fieldKey: f.key,
      label: f.label,
      description: f.description ?? null,
      type: (f.type === "counter" ? "number" : f.type) as "number" | "duration" | "boolean" | "select" | "text",
      unit: f.unit ?? null,
      order: metrics.length + i,
    }));
  return [...metrics, ...values];
}

/** Pontuação da tentativa, quando o protocolo tem métrica de placar. */
export function recordScore(
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
  record: ProtocolRecord,
  catalog?: CatalogSnapshot | null,
): number | null {
  const metric = protocol.metrics.find((m) => m.isScore);
  if (!metric || !record.valid) return null;
  return safe(() => metric.perAttempt(record, { settings, catalog: catalog ?? null }));
}

function safe(fn: () => number | null): number | null {
  try {
    const v = fn();
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}
