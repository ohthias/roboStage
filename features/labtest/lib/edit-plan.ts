// ---------------------------------------------------------------------------
// O que a tela /edit pode mudar sem invalidar execuções, e como mostrar o que
// fica travado. Módulo puro: usado pela página (servidor), pelo formulário
// (cliente) e pela action `updateTestPlan`.
//
// Pode mudar: metas (alvo e direção), objetivo e condições. São leituras do
// resultado — as execuções gravadas continuam iguais, só a comparação com a
// meta muda. Não pode mudar: protocolo, missões, parâmetros, configuração do
// protocolo, catálogo. Para isso existe "nova versão" (aba Versões).
// ---------------------------------------------------------------------------

import { getCompetition, getModality, getRuleset } from "@/features/labtest/competitions/registry";
import { readProtocolConfig, resolveTestProtocol } from "@/features/labtest/protocols/runtime";
import type { MetricDirection, ProtocolGoal, SettingFieldDef, SettingValue } from "@/features/labtest/core/types";

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export const PLAN_LIMITS = { longText: 1000, number: 1_000_000, goals: 12 } as const;

export const DIRECTION_LABEL: Record<MetricDirection, string> = {
  maximize: "Quanto maior, melhor",
  minimize: "Quanto menor, melhor",
  target: "Chegar perto do alvo",
};

export interface PlanMetric {
  key: string;
  label: string;
  unit: string | null;
  description: string | null;
  direction: MetricDirection;
}

export interface PlanParam {
  nome: string;
  label: string;
  unit: string | null;
  lowerIsBetter: boolean;
  meta: number | null;
}

export type EditablePlan =
  | {
      kind: "protocol";
      protocolName: string;
      metrics: PlanMetric[];
      goals: ProtocolGoal[];
      objective: string;
      conditions: string;
    }
  | { kind: "params"; params: PlanParam[] }
  | null;

/** Rascunho que o formulário edita e a action recebe. */
export interface PlanDraft {
  objective?: string;
  conditions?: string;
  goals?: { metric: string; target: number | string; direction?: MetricDirection }[];
  /** nome do parâmetro → meta (null apaga). */
  paramTargets?: Record<string, number | string | null>;
}

const NUMERIC_TIPOS = new Set(["number", "duration", undefined]);

function editableParams(config: Record<string, unknown>): PlanParam[] {
  if (!Array.isArray(config.parametros)) return [];
  return config.parametros.flatMap((raw): PlanParam[] => {
    // PID guarda só nomes: não há onde gravar meta sem mudar o formato.
    if (!isObj(raw) || typeof raw.nome !== "string" || !raw.nome) return [];
    if (!NUMERIC_TIPOS.has(raw.tipo as string | undefined)) return [];
    return [
      {
        nome: raw.nome,
        label: typeof raw.rotulo === "string" && raw.rotulo ? raw.rotulo : raw.nome,
        unit: typeof raw.unidade === "string" && raw.unidade ? raw.unidade : null,
        lowerIsBetter: raw.menorMelhor === true,
        meta: typeof raw.meta === "number" && Number.isFinite(raw.meta) ? raw.meta : null,
      },
    ];
  });
}

/** O que dá para ajustar neste teste. `null` = nada além de nome/pasta/estado. */
export function editablePlan(mode: string, config: unknown): EditablePlan {
  const stored = readProtocolConfig(config);
  if (stored) {
    const protocol = resolveTestProtocol({ mode, config });
    if (!protocol) return null;
    return {
      kind: "protocol",
      protocolName: protocol.name,
      metrics: protocol.metrics.map((m) => ({
        key: m.key,
        label: m.label,
        unit: m.unit ?? null,
        description: m.description ?? null,
        direction: m.direction,
      })),
      goals: stored.goals.filter((g) => protocol.metrics.some((m) => m.key === g.metric)),
      objective: stored.objective ?? "",
      conditions: stored.conditions ?? "",
    };
  }
  if (!isObj(config)) return null;
  const params = editableParams(config);
  return params.length ? { kind: "params", params } : null;
}

/* ------------------------------------------------------------ diferença */

const sameGoals = (a: ProtocolGoal[], b: ProtocolGoal[]) =>
  a.length === b.length &&
  a.every((g) => b.some((o) => o.metric === g.metric && o.target === g.target && o.direction === g.direction));

/** Lista legível do que mudou no plano (para o resumo e o diálogo de saída). */
export function planChanges(plan: EditablePlan, draft: PlanDraft): string[] {
  if (!plan) return [];
  const out: string[] = [];
  if (plan.kind === "protocol") {
    if ((draft.objective ?? plan.objective).trim() !== plan.objective.trim()) out.push("Objetivo");
    if ((draft.conditions ?? plan.conditions).trim() !== plan.conditions.trim()) out.push("Condições");
    const goals = normalizeDraftGoals(draft.goals ?? plan.goals);
    if (goals && !sameGoals(goals, plan.goals)) {
      const changed = new Set<string>();
      for (const g of goals) {
        const old = plan.goals.find((o) => o.metric === g.metric);
        if (!old || old.target !== g.target || old.direction !== g.direction) changed.add(g.metric);
      }
      for (const g of plan.goals) if (!goals.some((n) => n.metric === g.metric)) changed.add(g.metric);
      for (const key of changed) {
        out.push(`Meta: ${plan.metrics.find((m) => m.key === key)?.label ?? key}`);
      }
    }
    return out;
  }
  for (const p of plan.params) {
    const raw = draft.paramTargets?.[p.nome];
    if (raw === undefined) continue;
    const next = toNumber(raw);
    if (next !== p.meta) out.push(`Meta: ${p.label}`);
  }
  return out;
}

function toNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string" && !raw.trim()) return null;
  const n = typeof raw === "string" ? Number(raw.replace(",", ".")) : raw;
  return typeof n === "number" && Number.isFinite(n) ? n : NaN;
}

/** Metas do rascunho como números; `null` se alguma está inválida. */
function normalizeDraftGoals(goals: PlanDraft["goals"]): ProtocolGoal[] | null {
  const out: ProtocolGoal[] = [];
  for (const g of goals ?? []) {
    const target = toNumber(g.target);
    if (target === null || Number.isNaN(target)) return null;
    out.push({ metric: g.metric, target, direction: g.direction ?? "maximize" });
  }
  return out;
}

/** Erro do rascunho para mostrar antes de salvar (o servidor revalida). */
export function planDraftError(plan: EditablePlan, draft: PlanDraft): string | null {
  if (!plan) return null;
  if (plan.kind === "protocol") {
    if ((draft.objective ?? "").length > PLAN_LIMITS.longText) return "O objetivo deve ter no máximo 1000 caracteres.";
    if ((draft.conditions ?? "").length > PLAN_LIMITS.longText) return "As condições devem ter no máximo 1000 caracteres.";
    const goals = draft.goals ?? [];
    if (goals.length > PLAN_LIMITS.goals) return `Defina no máximo ${PLAN_LIMITS.goals} metas.`;
    for (const g of goals) {
      const n = toNumber(g.target);
      const label = plan.metrics.find((m) => m.key === g.metric)?.label ?? g.metric;
      if (n === null || Number.isNaN(n) || Math.abs(n) > PLAN_LIMITS.number) {
        return `Informe um valor válido para a meta de "${label}".`;
      }
    }
    return null;
  }
  for (const p of plan.params) {
    const n = toNumber(draft.paramTargets?.[p.nome]);
    if (n !== null && (Number.isNaN(n) || Math.abs(n) > PLAN_LIMITS.number)) {
      return `Informe um valor válido para a meta de "${p.label}".`;
    }
  }
  return null;
}

/**
 * Aplica o rascunho ao config gravado, sem tocar no resto. Lança `Error` com
 * mensagem para o usuário quando algo é inválido (a action converte).
 */
export function applyPlan(mode: string, config: unknown, draft: PlanDraft): Record<string, unknown> {
  const plan = editablePlan(mode, config);
  if (!plan || !isObj(config)) throw new Error("Este teste não tem metas para ajustar.");
  const problem = planDraftError(plan, draft);
  if (problem) throw new Error(problem);

  if (plan.kind === "protocol") {
    const goals = normalizeDraftGoals(draft.goals ?? plan.goals) ?? [];
    const seen = new Set<string>();
    for (const g of goals) {
      const metric = plan.metrics.find((m) => m.key === g.metric);
      if (!metric) throw new Error("Meta com indicador inválido.");
      if (seen.has(g.metric)) throw new Error(`Meta repetida para "${metric.label}".`);
      seen.add(g.metric);
      if (!["maximize", "minimize", "target"].includes(g.direction)) g.direction = metric.direction;
    }
    const text = (v: string | undefined, fallback: string) => {
      const t = (v ?? fallback).trim().slice(0, PLAN_LIMITS.longText);
      return t || null;
    };
    return {
      ...config,
      goals,
      objective: text(draft.objective, plan.objective),
      conditions: text(draft.conditions, plan.conditions),
    };
  }

  const known = new Set(plan.params.map((p) => p.nome));
  const targets = draft.paramTargets ?? {};
  for (const nome of Object.keys(targets)) {
    if (!known.has(nome)) throw new Error("Meta para um parâmetro que não existe neste teste.");
  }
  return {
    ...config,
    parametros: (config.parametros as unknown[]).map((raw) => {
      if (!isObj(raw) || typeof raw.nome !== "string" || !(raw.nome in targets)) return raw;
      const next = toNumber(targets[raw.nome]);
      const { meta: _old, ...rest } = raw;
      void _old;
      return next === null ? rest : { ...rest, meta: next };
    }),
  };
}

/* ------------------------------------------------- configuração travada */

export interface ConfigFact {
  label: string;
  value: string;
}

function settingText(field: SettingFieldDef, value: SettingValue | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (field.type === "list") {
    const items = Array.isArray(value) ? value : [];
    if (!items.length) return null;
    const first = field.itemFields[0]?.key;
    const names = items
      .map((item) => (first && item[first] != null ? String(item[first]) : null))
      .filter(Boolean)
      .slice(0, 6);
    const count = `${items.length} ${items.length === 1 ? field.itemLabel : `${field.itemLabel}s`}`;
    return names.length ? `${count}: ${names.join(", ")}${items.length > names.length ? "…" : ""}` : count;
  }
  if (field.type === "boolean") return value === true ? "Sim" : "Não";
  if (field.type === "select") {
    return field.options?.find((o) => o.value === value)?.label ?? String(value);
  }
  return `${value}${field.type === "number" && field.unit ? ` ${field.unit}` : ""}`;
}

/** O que está travado neste teste, em linhas curtas (rótulo → valor). */
export function lockedConfigFacts(mode: string, config: unknown, summary: string): ConfigFact[] {
  const facts: ConfigFact[] = [];
  const protocol = resolveTestProtocol({ mode, config });
  const stored = readProtocolConfig(config);

  if (protocol) {
    const competition = getCompetition(protocol.competition);
    const modality = getModality(protocol.competition, protocol.modality);
    facts.push({ label: "Competição", value: [competition?.name, modality?.name].filter(Boolean).join(" · ") });
    facts.push({
      label: "Protocolo",
      value: `${protocol.name} · v${stored?.protocol.version ?? protocol.version}${stored ? "" : " (formato antigo)"}`,
    });
    if (protocol.status === "deprecated") {
      facts.push({ label: "Situação", value: "Protocolo descontinuado — o teste continua funcionando" });
    }
  }
  if (stored?.ruleset) {
    facts.push({ label: "Temporada", value: getRuleset(stored.ruleset)?.name ?? stored.ruleset });
  }
  if (stored && protocol) {
    for (const field of protocol.settings) {
      const text = settingText(field, stored.settings[field.key]);
      if (text) facts.push({ label: field.label, value: text });
    }
    if (stored.catalog) facts.push({ label: "Catálogo", value: "Cópia das missões oficiais guardada na criação" });
  } else {
    facts.push({ label: "Configuração", value: summary });
    if (isObj(config) && Array.isArray(config.parametros) && config.parametros.length) {
      const names = config.parametros
        .map((p) => (typeof p === "string" ? p : isObj(p) ? String(p.rotulo ?? p.nome ?? "") : ""))
        .filter(Boolean);
      facts.push({
        label: "Parâmetros",
        value: names.slice(0, 8).join(", ") + (names.length > 8 ? ` e mais ${names.length - 8}` : ""),
      });
    }
  }
  return facts.filter((f) => f.value);
}
