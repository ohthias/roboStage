"use client";

// Configuração de um protocolo na criação do teste (etapa 4): campos do
// protocolo, listas (cenas, eventos, etapas…), metas, objetivo e condições.
// Tudo opcional, menos o que o protocolo marca como obrigatório.

import { Plus, Target, Trash2 } from "lucide-react";
import { InlineAlert, IconButton, ToolButton } from "@/components/stage/tool/Tool";
import type {
  MetricDirection,
  ProtocolDefinition,
  RecordFieldDef,
  SettingFieldDef,
} from "@/features/labtest/core/types";
import type { SourceRef } from "@/features/labtest/core/types";
import { FieldLabel } from "@/features/labtest/components/new/FormBits";
import { CatalogMissionPicker } from "./CatalogMissionPicker";
import { CompareGroupsEditor, ProtocolSources, type DraftCompareGroup } from "./ProtocolImports";

export type DraftListItem = { _k: string } & Record<string, string | number | boolean | null>;
export type DraftSettings = Record<string, string | number | boolean | null | DraftListItem[]>;
export type DraftGoal = { _k: string; metric: string; target: string; direction: MetricDirection };

let seq = 0;
export const draftKey = () => `k${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Configuração inicial: itens sugeridos nas listas, o resto vazio. */
export function initialSettings(protocol: ProtocolDefinition): DraftSettings {
  return Object.fromEntries(
    protocol.settings.map((field) => {
      if (field.type === "list") {
        return [field.key, (field.defaults ?? []).map((d) => ({ _k: draftKey(), ...d }))];
      }
      if (field.key === "temporada" && field.type === "select" && field.options?.length) {
        return [field.key, field.options[0].value];
      }
      if (field.type === "select" && field.required && field.options?.length === 1) {
        return [field.key, field.options[0].value];
      }
      return [field.key, field.type === "boolean" ? false : null];
    }),
  );
}

/** Id estável do item: o servidor guarda e as listas que apontam para ele usam o mesmo. */
export const itemId = (item: DraftListItem) => (typeof item.id === "string" && item.id ? item.id : item._k);

/** Troca a chave de interface pelo id do item antes de enviar ao servidor. */
export function serializeSettings(draft: DraftSettings) {
  return Object.fromEntries(
    Object.entries(draft).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map((item) => {
        const { _k: _omit, ...rest } = item;
        return { ...rest, id: itemId(item) };
      }) : value,
    ]),
  );
}

/** Itens vindos de um projeto importado (ids já gerados pelo importador). */
export function toDraftItems(items: Record<string, string | number | boolean | null>[]): DraftListItem[] {
  return items.map((item) => ({ ...item, _k: draftKey() }));
}

export function serializeGoals(goals: DraftGoal[]) {
  return goals
    .filter((g) => g.metric && g.target.trim() !== "")
    .map((g) => ({ metric: g.metric, target: Number(g.target.replace(",", ".")), direction: g.direction }));
}

const DIRECTION_LABEL: Record<MetricDirection, string> = {
  maximize: "no mínimo",
  minimize: "no máximo",
  target: "perto de",
};

const inputCls = "input input-sm w-full";

export function ScalarInput({
  field,
  id,
  value,
  onChange,
}: {
  field: Pick<RecordFieldDef, "unit" | "min" | "max" | "options" | "label"> & {
    type: RecordFieldDef["type"] | "textarea";
  };
  id: string;
  value: string | number | boolean | null | undefined;
  onChange: (v: string | number | boolean | null) => void;
}) {
  if (field.type === "boolean") {
    return (
      <input
        id={id}
        type="checkbox"
        className="toggle toggle-sm toggle-primary"
        checked={value === true}
        onChange={(e) => onChange(e.target.checked)}
      />
    );
  }
  if (field.type === "select") {
    return (
      <select id={id} className="select select-sm w-full" value={String(value ?? "")} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Selecione…</option>
        {(field.options ?? []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "textarea") {
    return (
      <textarea
        id={id}
        className="textarea textarea-sm w-full"
        rows={2}
        maxLength={1000}
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  const numeric = field.type !== "text";
  return (
    <label className="input input-sm flex w-full items-center gap-2">
      <input
        id={id}
        type={numeric ? "number" : "text"}
        inputMode={numeric ? "decimal" : undefined}
        step={field.type === "counter" ? 1 : "any"}
        min={numeric ? (field.min ?? (field.type === "number" ? undefined : 0)) : undefined}
        max={numeric ? field.max : undefined}
        maxLength={numeric ? undefined : 200}
        className="min-w-0 grow"
        value={value === null || value === undefined ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          if (!numeric) return onChange(raw);
          onChange(raw === "" ? null : Number(raw));
        }}
      />
      {field.unit && <span className="text-xs text-base-content/45">{field.unit}</span>}
    </label>
  );
}

function ListEditor({
  field,
  items,
  settings,
  onChange,
}: {
  field: Extract<SettingFieldDef, { type: "list" }>;
  items: DraftListItem[];
  settings: DraftSettings;
  onChange: (items: DraftListItem[]) => void;
}) {
  const optionsOf = (sub: RecordFieldDef) => {
    if (sub.options || !sub.optionsFrom) return sub.options;
    const source = settings[sub.optionsFrom];
    return Array.isArray(source)
      ? source.map((it, i) => ({ value: itemId(it), label: String(it.name || `${sub.label} ${i + 1}`) }))
      : [];
  };
  const max = field.maxItems ?? 40;
  const update = (k: string, key: string, value: string | number | boolean | null) =>
    onChange(items.map((item) => (item._k === k ? { ...item, [key]: value } : item)));
  return (
    <div className="flex flex-col gap-2">
      {items.length === 0 && (
        <p className="rounded-md border border-dashed border-base-300 px-3 py-3 text-center text-xs text-base-content/50">
          Nenhum item ainda.
        </p>
      )}
      <ol className="flex flex-col gap-2">
        {items.map((item, index) => (
          <li
            key={item._k}
            className="grid grid-cols-[1.5rem_1fr_auto] items-start gap-2 rounded-md border border-base-300 bg-base-100 p-2"
          >
            <span className="pt-1.5 text-center font-mono text-xs text-base-content/45">{index + 1}</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {field.itemFields.map((sub) => (
                <div key={sub.key} className={sub.key === "name" ? "sm:col-span-2" : ""}>
                  <label htmlFor={`${item._k}-${sub.key}`} className="mb-1 block text-[11px] font-medium text-base-content/60">
                    {sub.label}
                    {sub.required && <span className="text-error"> *</span>}
                  </label>
                  <ScalarInput
                    field={{ ...sub, options: optionsOf(sub) }}
                    id={`${item._k}-${sub.key}`}
                    value={item[sub.key]}
                    onChange={(v) => update(item._k, sub.key, v)}
                  />
                </div>
              ))}
            </div>
            <IconButton
              label={`Remover ${field.itemLabel} ${index + 1}`}
              icon={<Trash2 />}
              variant="danger"
              onClick={() => onChange(items.filter((i) => i._k !== item._k))}
            />
          </li>
        ))}
      </ol>
      <ToolButton
        size="sm"
        icon={<Plus />}
        className="self-start"
        disabled={items.length >= max}
        onClick={() => onChange([...items, { _k: draftKey() }])}
      >
        Adicionar {field.itemLabel}
      </ToolButton>
    </div>
  );
}

export function ProtocolSetupForm({
  protocol,
  settings,
  onSettings,
  goals,
  onGoals,
  objective,
  onObjective,
  conditions,
  onConditions,
  sources = [],
  onSources,
  compareGroups,
  onCompareGroups,
}: {
  protocol: ProtocolDefinition;
  settings: DraftSettings;
  onSettings: (next: DraftSettings) => void;
  goals: DraftGoal[];
  onGoals: (next: DraftGoal[]) => void;
  objective: string;
  onObjective: (v: string) => void;
  conditions: string;
  onConditions: (v: string) => void;
  sources?: SourceRef[];
  onSources?: (next: SourceRef[]) => void;
  compareGroups?: DraftCompareGroup[];
  onCompareGroups?: (next: DraftCompareGroup[]) => void;
}) {
  const catalogField = (key: string) => Boolean(protocol.catalog) && (key === "missao" || key === "missoes");
  const chosen = (key: string) =>
    String(settings[key] ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  const set = (key: string, value: DraftSettings[string]) => {
    const next = { ...settings, [key]: value };
    // trocar a temporada invalida as missões escolhidas
    if (key === "temporada" && protocol.catalog && value !== settings.temporada) {
      if ("missao" in next) next.missao = null;
      if ("missoes" in next) next.missoes = null;
    }
    onSettings(next);
  };
  const goalMetrics = protocol.metrics;
  const usedMetrics = new Set(goals.map((g) => g.metric));

  return (
    <div className="flex flex-col gap-6">
      {protocol.notice && <InlineAlert type="warning">{protocol.notice}</InlineAlert>}

      <div>
        <FieldLabel htmlFor="protocol-objective">Objetivo</FieldLabel>
        <input
          id="protocol-objective"
          className="input w-full"
          maxLength={300}
          placeholder="O que vocês querem descobrir com este teste?"
          value={objective}
          onChange={(e) => onObjective(e.target.value)}
        />
      </div>

      {protocol.compares && compareGroups && onCompareGroups && (
        <CompareGroupsEditor protocol={protocol} groups={compareGroups} onGroups={onCompareGroups} />
      )}

      {onSources && (
        <ProtocolSources protocol={protocol} settings={settings} onSettings={onSettings} sources={sources} onSources={onSources} />
      )}

      {protocol.settings.map((field) => (
        <div key={field.key}>
          <FieldLabel htmlFor={`setting-${field.key}`}>
            {field.label}
            {field.required && <span className="text-error"> *</span>}
          </FieldLabel>
          {field.description && <p className="-mt-1 mb-2 text-xs text-base-content/50">{field.description}</p>}
          {catalogField(field.key) && protocol.catalog ? (
            <CatalogMissionPicker
              source={protocol.catalog}
              season={typeof settings.temporada === "string" ? settings.temporada : null}
              mode={field.key === "missoes" ? "sequence" : "single"}
              value={chosen(field.key)}
              onChange={(ids) => set(field.key, ids.join(",") || null)}
            />
          ) : field.type === "list" ? (
            <ListEditor
              field={field}
              settings={settings}
              items={(settings[field.key] as DraftListItem[] | undefined) ?? []}
              onChange={(items) => set(field.key, items)}
            />
          ) : (
            <ScalarInput
              field={field}
              id={`setting-${field.key}`}
              value={settings[field.key] as string | number | boolean | null}
              onChange={(v) => set(field.key, v)}
            />
          )}
        </div>
      ))}

      <div>
        <FieldLabel>Metas</FieldLabel>
        <p className="-mt-1 mb-2 text-xs text-base-content/50">
          Opcional. A análise mostra se cada meta foi atingida com as tentativas válidas.
        </p>
        <div className="flex flex-col gap-2">
          {goals.map((goal) => {
            const metric = goalMetrics.find((m) => m.key === goal.metric);
            const unit =
              metric?.format === "percent" || metric?.aggregate === "rate" || metric?.aggregate === "reliability"
                ? "%"
                : metric?.unit;
            return (
              <div key={goal._k} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[1fr_8rem_8rem_auto]">
                <select
                  aria-label="Indicador da meta"
                  className="select select-sm col-span-2 w-full sm:col-span-1"
                  value={goal.metric}
                  onChange={(e) => {
                    const next = goalMetrics.find((m) => m.key === e.target.value);
                    onGoals(
                      goals.map((g) =>
                        g._k === goal._k ? { ...g, metric: e.target.value, direction: next?.direction ?? g.direction } : g,
                      ),
                    );
                  }}
                >
                  {goalMetrics.map((m) => (
                    <option key={m.key} value={m.key} disabled={m.key !== goal.metric && usedMetrics.has(m.key)}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Direção da meta"
                  className="select select-sm w-full"
                  value={goal.direction}
                  onChange={(e) =>
                    onGoals(goals.map((g) => (g._k === goal._k ? { ...g, direction: e.target.value as MetricDirection } : g)))
                  }
                >
                  {(Object.keys(DIRECTION_LABEL) as MetricDirection[]).map((d) => (
                    <option key={d} value={d}>
                      {DIRECTION_LABEL[d]}
                    </option>
                  ))}
                </select>
                <label className="input input-sm flex items-center gap-1">
                  <input
                    aria-label="Valor da meta"
                    type="number"
                    step="any"
                    className="min-w-0 grow"
                    value={goal.target}
                    onChange={(e) => onGoals(goals.map((g) => (g._k === goal._k ? { ...g, target: e.target.value } : g)))}
                  />
                  {unit && <span className="text-xs text-base-content/45">{unit}</span>}
                </label>
                <IconButton
                  label="Remover meta"
                  icon={<Trash2 />}
                  variant="danger"
                  onClick={() => onGoals(goals.filter((g) => g._k !== goal._k))}
                />
              </div>
            );
          })}
          {goals.length < Math.min(goalMetrics.length, 12) && (
            <ToolButton
              size="sm"
              icon={<Target />}
              className="self-start"
              onClick={() => {
                const metric = goalMetrics.find((m) => !usedMetrics.has(m.key)) ?? goalMetrics[0];
                onGoals([...goals, { _k: draftKey(), metric: metric.key, target: "", direction: metric.direction }]);
              }}
            >
              Adicionar meta
            </ToolButton>
          )}
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="protocol-conditions">Condições de execução</FieldLabel>
        <textarea
          id="protocol-conditions"
          className="textarea w-full"
          rows={2}
          maxLength={1000}
          placeholder="Bateria, superfície, iluminação, versão do código…"
          value={conditions}
          onChange={(e) => onConditions(e.target.value)}
        />
      </div>
    </div>
  );
}
