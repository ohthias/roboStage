"use client";

// Metas, objetivo e condições na tela /edit. Mudam só a leitura do resultado
// (comparação com a meta nas análises); as execuções gravadas não mudam.

import { Plus, RotateCcw, Target, X } from "lucide-react";
import { IconButton, InlineAlert, ToolSelect } from "@/components/stage/tool/Tool";
import type { MetricDirection } from "@/features/labtest/core/types";
import {
  DIRECTION_LABEL,
  PLAN_LIMITS,
  type EditablePlan,
  type PlanDraft,
} from "@/features/labtest/lib/edit-plan";
import { CharCount, FieldLabel } from "../new/FormBits";

const baseField =
  "rounded-md border border-base-300 bg-base-100 px-2.5 text-[13px] transition-colors placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60";
const fieldClass = `w-full ${baseField}`;

type GoalDraft = NonNullable<PlanDraft["goals"]>[number];

/** Rascunho inicial a partir do plano gravado. */
export function initialPlanDraft(plan: EditablePlan): PlanDraft {
  if (!plan) return {};
  if (plan.kind === "protocol") {
    return {
      objective: plan.objective,
      conditions: plan.conditions,
      goals: plan.goals.map((g) => ({ metric: g.metric, target: String(g.target), direction: g.direction })),
    };
  }
  return {
    paramTargets: Object.fromEntries(plan.params.map((p) => [p.nome, p.meta === null ? "" : String(p.meta)])),
  };
}

export function PlanSection({
  plan,
  draft,
  onChange,
  disabled,
  changed,
}: {
  plan: NonNullable<EditablePlan>;
  draft: PlanDraft;
  onChange: (next: PlanDraft) => void;
  disabled?: boolean;
  /** Rótulos do que mudou (ex.: "Meta: Pontos"). */
  changed: string[];
}) {
  if (plan.kind === "params") {
    const targets = draft.paramTargets ?? {};
    return (
      <div className="flex flex-col gap-3">
        <ul className="divide-y divide-base-300 overflow-hidden rounded-md border border-base-300">
          {plan.params.map((p) => {
            const value = targets[p.nome] ?? "";
            const isChanged = changed.includes(`Meta: ${p.label}`);
            return (
              <li key={p.nome} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">
                    {p.label}
                    {isChanged && <span className="ml-1.5 text-[11px] font-normal text-warning">alterada</span>}
                  </p>
                  <p className="text-[11px] text-base-content/50">
                    {p.lowerIsBetter ? "Quanto menor, melhor" : "Quanto maior, melhor"}
                    {p.unit ? ` · em ${p.unit}` : ""}
                  </p>
                </div>
                <label className="flex items-center gap-1.5">
                  <span className="sr-only">Meta de {p.label}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Sem meta"
                    disabled={disabled}
                    className={`${baseField} h-8 w-28 text-right font-mono`}
                    value={String(value ?? "")}
                    onChange={(e) => onChange({ ...draft, paramTargets: { ...targets, [p.nome]: e.target.value } })}
                  />
                  <span className="w-8 text-[11px] text-base-content/50">{p.unit ?? ""}</span>
                </label>
                {String(value ?? "") !== "" && !disabled && (
                  <IconButton
                    label={`Tirar a meta de ${p.label}`}
                    size="xs"
                    icon={<X />}
                    onClick={() => onChange({ ...draft, paramTargets: { ...targets, [p.nome]: "" } })}
                  />
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-[11px] text-base-content/50">
          Deixe em branco para não ter meta. Só parâmetros numéricos aceitam meta.
        </p>
      </div>
    );
  }

  const goals = draft.goals ?? [];
  const used = new Set(goals.map((g) => g.metric));
  const available = plan.metrics.filter((m) => !used.has(m.key));
  const setGoals = (next: GoalDraft[]) => onChange({ ...draft, goals: next });
  const objective = draft.objective ?? "";
  const conditions = draft.conditions ?? "";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <FieldLabel htmlFor="plan-objective" aside={<CharCount value={objective} max={PLAN_LIMITS.longText} />}>
          Objetivo <span className="font-normal text-base-content/45">(opcional)</span>
        </FieldLabel>
        <textarea
          id="plan-objective"
          rows={2}
          maxLength={PLAN_LIMITS.longText}
          disabled={disabled}
          className={`${fieldClass} resize-y py-2`}
          placeholder="ex: Garantir 3 de 3 saídas da base sem toque humano"
          value={objective}
          onChange={(e) => onChange({ ...draft, objective: e.target.value })}
        />
      </div>
      <div>
        <FieldLabel htmlFor="plan-conditions" aside={<CharCount value={conditions} max={PLAN_LIMITS.longText} />}>
          Condições do teste <span className="font-normal text-base-content/45">(opcional)</span>
        </FieldLabel>
        <textarea
          id="plan-conditions"
          rows={2}
          maxLength={PLAN_LIMITS.longText}
          disabled={disabled}
          className={`${fieldClass} resize-y py-2`}
          placeholder="ex: Mesa oficial, bateria acima de 8 V, luz do laboratório"
          value={conditions}
          onChange={(e) => onChange({ ...draft, conditions: e.target.value })}
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold">
            Metas <span className="font-normal text-base-content/45">({goals.length}/{PLAN_LIMITS.goals})</span>
          </span>
        </div>

        {goals.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-md border border-dashed border-base-300 px-3 py-5 text-center">
            <Target className="size-5 text-base-content/35" />
            <p className="text-[13px] font-semibold">Sem metas</p>
            <p className="max-w-sm text-xs text-base-content/55">
              Com uma meta, o painel do teste mostra quanto falta e marca as execuções que chegaram lá.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-base-300 overflow-hidden rounded-md border border-base-300">
            {goals.map((goal, index) => {
              const metric = plan.metrics.find((m) => m.key === goal.metric);
              const original = plan.goals.find((g) => g.metric === goal.metric);
              const isNew = !original;
              const isChanged = !isNew && changed.includes(`Meta: ${metric?.label ?? goal.metric}`);
              const update = (patch: Partial<GoalDraft>) =>
                setGoals(goals.map((g, i) => (i === index ? { ...g, ...patch } : g)));
              return (
                <li key={goal.metric} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">
                      {metric?.label ?? goal.metric}
                      {isNew && <span className="ml-1.5 text-[11px] font-normal text-success">nova</span>}
                      {isChanged && <span className="ml-1.5 text-[11px] font-normal text-warning">alterada</span>}
                    </p>
                    {metric?.description && (
                      <p className="line-clamp-1 text-[11px] text-base-content/50">{metric.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ToolSelect
                      aria-label={`Direção da meta de ${metric?.label ?? goal.metric}`}
                      value={goal.direction ?? metric?.direction ?? "maximize"}
                      disabled={disabled}
                      onChange={(e) => update({ direction: e.target.value as MetricDirection })}
                      className="h-8 w-44"
                    >
                      {(Object.keys(DIRECTION_LABEL) as MetricDirection[]).map((d) => (
                        <option key={d} value={d}>
                          {DIRECTION_LABEL[d]}
                        </option>
                      ))}
                    </ToolSelect>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Alvo da meta de ${metric?.label ?? goal.metric}`}
                      disabled={disabled}
                      className={`${baseField} h-8 w-24 text-right font-mono`}
                      value={String(goal.target ?? "")}
                      onChange={(e) => update({ target: e.target.value })}
                    />
                    <span className="w-8 text-[11px] text-base-content/50">{metric?.unit ?? ""}</span>
                    {isChanged && original && !disabled && (
                      <IconButton
                        label="Voltar ao valor salvo"
                        size="xs"
                        icon={<RotateCcw />}
                        onClick={() => update({ target: String(original.target), direction: original.direction })}
                      />
                    )}
                    {!disabled && (
                      <IconButton
                        label={`Remover a meta de ${metric?.label ?? goal.metric}`}
                        size="xs"
                        icon={<X />}
                        onClick={() => setGoals(goals.filter((_, i) => i !== index))}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!disabled && available.length > 0 && goals.length < PLAN_LIMITS.goals && (
          <div className="mt-2 flex items-center gap-2">
            <Plus className="size-4 shrink-0 text-base-content/45" aria-hidden />
            <ToolSelect
              aria-label="Indicador da nova meta"
              value=""
              className="h-8 min-w-0 flex-1"
              onChange={(e) => {
                const metric = plan.metrics.find((m) => m.key === e.target.value);
                if (metric) setGoals([...goals, { metric: metric.key, target: "", direction: metric.direction }]);
              }}
            >
              <option value="" disabled>
                Adicionar meta para…
              </option>
              {available.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                  {m.unit ? ` (${m.unit})` : ""}
                </option>
              ))}
            </ToolSelect>
          </div>
        )}
      </div>

      {changed.length > 0 && (
        <InlineAlert type="info">
          As execuções já registradas não mudam. Ao salvar, o painel do teste passa a comparar tudo com as metas novas.
        </InlineAlert>
      )}
    </div>
  );
}
