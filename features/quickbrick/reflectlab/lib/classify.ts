import type { ColorClass, RawValue, ReferenceSurface, ReflectanceClass, SensorConfig } from "../types";
import { referenceInterval } from "./calibration";
import { clamp, interpret, isOutOfRange, normalize } from "./normalize";
import { COLOR_NAME_ALIASES } from "./protocol";

export const REFLECTANCE_LABEL: Record<ReflectanceClass, string> = {
  light: "Claro",
  dark: "Escuro",
  intermediate: "Intermediário",
  unknown: "Superfície desconhecida",
  none: "Sem leitura",
};

export const COLOR_LABEL: Record<ColorClass, string> = {
  white: "Branco",
  black: "Preto",
  green: "Verde",
  red: "Vermelho",
  blue: "Azul",
  custom: "Cor calibrada",
  unknown: "Cor desconhecida",
  none: "Sem leitura",
};

/** Cores de exibição das superfícies físicas (iguais nos temas claro e escuro: representam o chão). */
export const COLOR_SWATCH: Record<Exclude<ColorClass, "custom" | "unknown" | "none">, string> = {
  white: "#f5f5f4",
  black: "#18181b",
  green: "#16a34a",
  red: "#dc2626",
  blue: "#2563eb",
};

/** Valor numérico de uma leitura (RGB vira o brilho médio; nome de cor não tem número). */
export function numericValue(v: RawValue | null | undefined): number | null {
  if (v == null) return null;
  if (typeof v === "number") return v;
  if (Array.isArray(v)) return (v[0] + v[1] + v[2]) / 3;
  return null;
}

export type ReflectanceResult = {
  cls: ReflectanceClass;
  raw: number | null;
  /** Valor após a inversão lógica (se ligada). */
  interpreted: number | null;
  /** 0–100 (0 = claro, 100 = escuro). */
  normalized: number | null;
  /** Estado lógico: 1 = linha (escuro), 0 = fundo (claro). */
  logical: 0 | 1 | null;
};

/**
 * Classifica uma leitura de refletância. Nunca devolve uma cor: só claro,
 * escuro, intermediário, desconhecida (fora da faixa calibrada) ou sem leitura.
 */
export function classifyReflectance(value: RawValue | null | undefined, sensor: SensorConfig, stale = false): ReflectanceResult {
  const raw = numericValue(value);
  if (raw == null || stale) return { cls: "none", raw, interpreted: null, normalized: null, logical: null };
  const normalized = normalize(raw, sensor);
  const interpreted = interpret(raw, sensor);
  if (normalized == null || isOutOfRange(raw, sensor)) return { cls: "unknown", raw, interpreted, normalized, logical: null };
  const logical: 0 | 1 = normalized >= sensor.threshold ? 1 : 0;
  let cls: ReflectanceClass;
  if (sensor.band <= 0) cls = logical ? "dark" : "light";
  else if (normalized <= sensor.threshold - sensor.band) cls = "light";
  else if (normalized >= sensor.threshold + sensor.band) cls = "dark";
  else cls = "intermediate";
  return { cls, raw, interpreted, normalized, logical };
}

export type SurfaceEstimate = {
  /** Superfícies cujo intervalo de referência contém a leitura. */
  matches: ReferenceSurface[];
  /** Mais de uma superfície cabe na leitura: não dá para afirmar qual é. */
  ambiguous: boolean;
};

/**
 * Estima a superfície de referência de uma leitura analógica. É sempre uma
 * estimativa: superfícies com refletância parecida (verde e preto, por
 * exemplo) podem caber no mesmo intervalo.
 */
export function estimateSurface(raw: number | null, sensorId: string, surfaces: ReferenceSurface[]): SurfaceEstimate {
  if (raw == null) return { matches: [], ambiguous: false };
  const matches = surfaces.filter((s) => {
    const st = s.stats[sensorId];
    if (!st) return false;
    const [lo, hi] = referenceInterval(st, 2.5);
    return raw >= lo && raw <= hi;
  });
  return { matches, ambiguous: matches.length > 1 };
}

export type ColorResult = {
  cls: ColorClass;
  label: string;
  swatch: string | null;
  /** Nomes das cores candidatas quando há ambiguidade. */
  ambiguousWith: string[];
  /** A cor veio de uma referência calibrada (true) ou da regra padrão (false). */
  calibrated: boolean;
  /** Sensor sem RGB: só há a refletância, nenhuma cor foi atribuída. */
  reflectanceOnly: boolean;
};

const NONE: ColorResult = { cls: "none", label: COLOR_LABEL.none, swatch: null, ambiguousWith: [], calibrated: false, reflectanceOnly: false };

function scaleRgb(rgb: [number, number, number], sensor: SensorConfig): [number, number, number] {
  const span = sensor.max - sensor.min || 1;
  return rgb.map((c) => clamp((c - sensor.min) / span, 0, 1)) as [number, number, number];
}

/** Regra padrão, sem calibração: brilho e saturação. Cores claras/escuras demais ou acinzentadas ficam "desconhecidas". */
export function defaultColorRule(rgb01: [number, number, number]): Exclude<ColorClass, "custom" | "none"> {
  const [r, g, b] = rgb01;
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  const brightness = (r + g + b) / 3;
  const sat = hi > 0 ? (hi - lo) / hi : 0;
  if (brightness >= 0.7 && sat < 0.2) return "white";
  if (hi <= 0.15) return "black";
  if (sat < 0.25) return "unknown";
  const sorted = [r, g, b].sort((a, z) => z - a);
  if (sorted[0] < sorted[1] * 1.15) return "unknown";
  if (hi === r) return "red";
  if (hi === g) return "green";
  return "blue";
}

/**
 * Classifica uma leitura no modo cores. RGB usa as referências calibradas do
 * sensor (vizinho mais próximo) e, sem elas, a regra padrão. Nome de cor
 * enviado pelo sensor é aceito como está. Leitura só de refletância nunca vira
 * verde ou vermelho: no máximo uma superfície de referência estimada.
 */
export function classifyColor(value: RawValue | null | undefined, sensor: SensorConfig, surfaces: ReferenceSurface[], stale = false): ColorResult {
  if (value == null || stale) return NONE;

  if (typeof value === "string") {
    const key = value.trim().toLowerCase();
    const alias = COLOR_NAME_ALIASES[key];
    if (alias) return { cls: alias, label: COLOR_LABEL[alias], swatch: COLOR_SWATCH[alias], ambiguousWith: [], calibrated: true, reflectanceOnly: false };
    const named = surfaces.find((s) => s.name.trim().toLowerCase() === key);
    if (named) return { cls: "custom", label: named.name, swatch: named.swatch, ambiguousWith: [], calibrated: true, reflectanceOnly: false };
    return { cls: "unknown", label: `Cor desconhecida (“${value}”)`, swatch: null, ambiguousWith: [], calibrated: false, reflectanceOnly: false };
  }

  if (typeof value === "number") {
    const est = estimateSurface(value, sensor.id, surfaces);
    const refl = classifyReflectance(value, sensor);
    if (est.matches.length === 1) {
      const s = est.matches[0];
      return { cls: "custom", label: `${s.name} (estimado)`, swatch: s.swatch, ambiguousWith: [], calibrated: true, reflectanceOnly: true };
    }
    if (est.ambiguous) {
      return { cls: "unknown", label: "Ambíguo", swatch: null, ambiguousWith: est.matches.map((m) => m.name), calibrated: true, reflectanceOnly: true };
    }
    return { cls: "unknown", label: REFLECTANCE_LABEL[refl.cls], swatch: null, ambiguousWith: [], calibrated: false, reflectanceOnly: true };
  }

  const rgb = scaleRgb(value, sensor);
  const refs = surfaces
    .map((s) => ({ s, ref: s.rgb?.[sensor.id] }))
    .filter((x): x is { s: ReferenceSurface; ref: [number, number, number] } => !!x.ref)
    .map(({ s, ref }) => {
      const r = scaleRgb(ref, sensor);
      const dist = Math.hypot(rgb[0] - r[0], rgb[1] - r[1], rgb[2] - r[2]) / Math.sqrt(3);
      return { s, dist };
    })
    .sort((a, b) => a.dist - b.dist);

  if (refs.length > 0) {
    const MAX_DIST = 0.12;
    const [best, second] = refs;
    if (best.dist <= MAX_DIST) {
      if (second && second.dist <= MAX_DIST && second.dist < best.dist * 1.25) {
        return { cls: "unknown", label: "Ambíguo", swatch: null, ambiguousWith: [best.s.name, second.s.name], calibrated: true, reflectanceOnly: false };
      }
      const alias = COLOR_NAME_ALIASES[best.s.name.trim().toLowerCase()];
      return {
        cls: alias ?? "custom",
        label: best.s.name,
        swatch: best.s.swatch,
        ambiguousWith: [],
        calibrated: true,
        reflectanceOnly: false,
      };
    }
    return { cls: "unknown", label: COLOR_LABEL.unknown, swatch: null, ambiguousWith: [], calibrated: true, reflectanceOnly: false };
  }

  const cls = defaultColorRule(rgb);
  return {
    cls,
    label: COLOR_LABEL[cls],
    swatch: cls === "unknown" ? null : COLOR_SWATCH[cls],
    ambiguousWith: [],
    calibrated: false,
    reflectanceOnly: false,
  };
}

export type ArrayHint = { title: string; detail: string; tone: "info" | "warning" | "success" };

/**
 * Leitura do conjunto (esquerda → direita). Sugestões didáticas, não
 * detecções: curva, cruzamento e descontinuidade só aparecem combinando
 * vários sensores, e a mesma combinação pode ter outras causas.
 */
export function describeArray(states: ReflectanceClass[]): ArrayHint | null {
  const valid = states.filter((s) => s !== "none" && s !== "unknown");
  if (states.length === 0 || valid.length === 0) return null;
  if (valid.length < states.length) {
    return { title: "Leitura incompleta", detail: "Algum sensor está sem leitura ou fora da faixa calibrada. A combinação abaixo não vale até todos lerem.", tone: "warning" };
  }
  const dark = states.map((s) => s === "dark");
  const n = states.length;
  const count = dark.filter(Boolean).length;
  const mid = (n - 1) / 2;
  const idx = dark.map((d, i) => (d ? i : -1)).filter((i) => i >= 0);
  const intermediate = states.some((s) => s === "intermediate");

  if (count === 0) {
    return intermediate
      ? { title: "Borda da linha?", detail: "Nenhum sensor está claramente no escuro, mas há leitura intermediária: um sensor pode estar sobre a borda da linha ou sobre outra superfície (como o verde).", tone: "info" }
      : { title: "Nenhuma linha sob os sensores", detail: "Todos no claro. Pode ser uma descontinuidade da linha, uma saída da pista ou o robô fora da linha: confirme com a leitura dos próximos instantes.", tone: "info" };
  }
  if (count === n && n >= 3) {
    return { title: "Todos no escuro", detail: "Combina com um cruzamento ou uma faixa larga, mas também com o robô parado sobre uma área escura. Só a sequência de leituras confirma.", tone: "info" };
  }
  if (n >= 3 && count >= Math.ceil(n / 2) && (dark[0] || dark[n - 1])) {
    const side = dark[0] && !dark[n - 1] ? "esquerda" : dark[n - 1] && !dark[0] ? "direita" : null;
    if (side) {
      return { title: `Escuro do centro até a ${side}`, detail: `Padrão típico de curva de 90° ou de bifurcação para a ${side}. Pode ser também o robô torto sobre a linha: confira com a movimentação.`, tone: "info" };
    }
  }
  const center = idx.reduce((a, b) => a + b, 0) / idx.length;
  const offset = center - mid;
  if (Math.abs(offset) < 0.51) return { title: "Linha no centro", detail: "Os sensores centrais estão no escuro: o robô está alinhado com a linha.", tone: "success" };
  return {
    title: `Linha deslocada para a ${offset < 0 ? "esquerda" : "direita"}`,
    detail: `O escuro está ${offset < 0 ? "à esquerda" : "à direita"} do centro da matriz: o robô precisaria corrigir para esse lado.`,
    tone: "info",
  };
}
