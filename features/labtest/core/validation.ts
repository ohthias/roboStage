// ---------------------------------------------------------------------------
// Validação em runtime de configuração e registros genéricos. Roda no
// servidor antes de qualquer gravação (o cliente nunca é a fonte da verdade)
// e também no navegador, para mostrar o erro antes de enviar.
// ---------------------------------------------------------------------------

import { ValidationError } from "@/features/stagebook/lib/validation";
import type {
  ProtocolDefinition,
  ProtocolGoal,
  ProtocolSettings,
  RecordFieldDef,
  ScalarValue,
  SettingFieldDef,
  SettingListItem,
} from "./types";

export const LIMITS = {
  text: 200,
  longText: 1000,
  listItems: 40,
  number: 1_000_000,
  goals: 12,
} as const;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const isEmpty = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && !v.trim());

/** Id curto e estável para itens de lista (cenas, eventos, etapas…). */
export function slugId(label: string, taken: Set<string>): string {
  const base =
    label
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "item";
  let id = base;
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
  taken.add(id);
  return id;
}

/** Opções de um select: fixas ou vindas de uma lista da configuração. */
export function fieldOptions(field: RecordFieldDef, settings: ProtocolSettings) {
  if (field.options) return field.options;
  if (field.optionsFrom) {
    const list = settings[field.optionsFrom];
    if (Array.isArray(list)) {
      return list.map((item) => ({
        value: item.id,
        label: String(item.name ?? item.label ?? item.id),
      }));
    }
  }
  return [];
}

/**
 * Valida um valor escalar contra a definição do campo. Devolve o valor
 * normalizado ou lança `ValidationError` com mensagem em português.
 */
export function parseScalar(
  field: Pick<RecordFieldDef, "key" | "label" | "type" | "min" | "max" | "required" | "options" | "optionsFrom">,
  raw: unknown,
  settings: ProtocolSettings,
): ScalarValue {
  if (isEmpty(raw)) {
    if (field.required) throw new ValidationError(`Preencha "${field.label}".`);
    return null;
  }
  switch (field.type) {
    case "number":
    case "duration":
    case "counter": {
      const n = typeof raw === "string" ? Number(raw.replace(",", ".")) : raw;
      if (typeof n !== "number" || !Number.isFinite(n)) {
        throw new ValidationError(`"${field.label}" precisa ser um número.`);
      }
      if (field.type !== "number" && n < 0) {
        throw new ValidationError(`"${field.label}" não pode ser negativo.`);
      }
      if (field.type === "counter" && !Number.isInteger(n)) {
        throw new ValidationError(`"${field.label}" precisa ser um número inteiro.`);
      }
      const lo = field.min ?? -LIMITS.number;
      const hi = field.max ?? LIMITS.number;
      if (n < lo || n > hi) {
        throw new ValidationError(`"${field.label}" precisa ficar entre ${lo} e ${hi}.`);
      }
      return n;
    }
    case "boolean":
      if (typeof raw !== "boolean") throw new ValidationError(`"${field.label}" precisa ser sim ou não.`);
      return raw;
    case "select": {
      const value = String(raw);
      const options = fieldOptions(field as RecordFieldDef, settings);
      if (!options.some((o) => o.value === value)) {
        throw new ValidationError(`Opção inválida em "${field.label}".`);
      }
      return value;
    }
    case "text": {
      if (typeof raw !== "string") throw new ValidationError(`"${field.label}" precisa ser texto.`);
      return raw.trim().slice(0, LIMITS.text);
    }
  }
}

function parseSettingField(field: SettingFieldDef, raw: unknown, previous: ProtocolSettings): SettingValue {
  if (field.type === "list") {
    const list = Array.isArray(raw) ? raw : [];
    const min = field.minItems ?? (field.required ? 1 : 0);
    const max = Math.min(field.maxItems ?? LIMITS.listItems, LIMITS.listItems);
    if (list.length < min) {
      throw new ValidationError(
        `Adicione ao menos ${min} ${min === 1 ? field.itemLabel : `${field.itemLabel}s`} em "${field.label}".`,
      );
    }
    if (list.length > max) throw new ValidationError(`"${field.label}" aceita até ${max} itens.`);
    const taken = new Set<string>();
    return list.map((rawItem, index): SettingListItem => {
      const item = isObj(rawItem) ? rawItem : {};
      const out: Record<string, string | number | boolean | null> = {};
      for (const sub of field.itemFields) {
        // `optionsFrom` aponta para uma lista anterior da configuração.
        out[sub.key] = parseScalar(
          { ...sub, label: `${sub.label} (${field.itemLabel} ${index + 1})` },
          item[sub.key],
          previous,
        );
      }
      const label = String(out.name ?? out.label ?? `${field.itemLabel}-${index + 1}`);
      const given = typeof item.id === "string" && /^[a-z0-9-]{1,32}$/.test(item.id) && !taken.has(item.id)
        ? item.id
        : null;
      if (given) taken.add(given);
      return { ...out, id: given ?? slugId(label, taken) };
    });
  }
  if (field.type === "textarea") {
    if (isEmpty(raw)) {
      if (field.required) throw new ValidationError(`Preencha "${field.label}".`);
      return null;
    }
    if (typeof raw !== "string") throw new ValidationError(`"${field.label}" precisa ser texto.`);
    return raw.trim().slice(0, LIMITS.longText);
  }
  return parseScalar(field as RecordFieldDef, raw, {});
}

type SettingValue = ProtocolSettings[string];

/** Configuração do protocolo, validada e com ids estáveis nos itens de lista. */
export function parseSettings(protocol: ProtocolDefinition, raw: unknown): ProtocolSettings {
  const input = isObj(raw) ? raw : {};
  const out: ProtocolSettings = {};
  for (const field of protocol.settings) out[field.key] = parseSettingField(field, input[field.key], out);
  return out;
}

/** Metas: só métricas do protocolo, alvo numérico e direção válida. */
export function parseGoals(protocol: ProtocolDefinition, raw: unknown): ProtocolGoal[] {
  if (!Array.isArray(raw)) return [];
  if (raw.length > LIMITS.goals) throw new ValidationError(`Defina no máximo ${LIMITS.goals} metas.`);
  const seen = new Set<string>();
  return raw.flatMap((g): ProtocolGoal[] => {
    if (!isObj(g)) return [];
    const metric = protocol.metrics.find((m) => m.key === g.metric);
    if (!metric) throw new ValidationError("Meta com indicador inválido.");
    if (seen.has(metric.key)) throw new ValidationError(`Meta repetida para "${metric.label}".`);
    seen.add(metric.key);
    const target = typeof g.target === "string" ? Number(g.target) : g.target;
    if (typeof target !== "number" || !Number.isFinite(target) || Math.abs(target) > LIMITS.number) {
      throw new ValidationError(`Informe um valor válido para a meta de "${metric.label}".`);
    }
    const direction =
      g.direction === "maximize" || g.direction === "minimize" || g.direction === "target"
        ? g.direction
        : metric.direction;
    return [{ metric: metric.key, target, direction }];
  });
}

/** Valores genéricos de uma tentativa, conforme `recordFields`. */
export function parseRecordValues(
  protocol: ProtocolDefinition,
  settings: ProtocolSettings,
  raw: unknown,
): Record<string, ScalarValue> {
  const input = isObj(raw) ? raw : {};
  const known = new Set(protocol.recordFields.map((f) => f.key));
  if (Object.keys(input).some((k) => !known.has(k))) {
    throw new ValidationError("A tentativa contém um campo que não pertence a este protocolo.");
  }
  const out: Record<string, ScalarValue> = {};
  for (const field of protocol.recordFields) out[field.key] = parseScalar(field, input[field.key], settings);
  return out;
}

/** Itens de uma lista da configuração (cenas, eventos, etapas, critérios). */
export function settingList(settings: ProtocolSettings, key: string | undefined): SettingListItem[] {
  if (!key) return [];
  const list = settings[key];
  return Array.isArray(list) ? list : [];
}

export function asNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
