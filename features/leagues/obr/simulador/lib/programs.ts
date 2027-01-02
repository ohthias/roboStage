/** Programas e escolhas do simulador neste navegador. */
import { MAX_CHECKPOINTS } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import type { WorkspaceJson } from "./lang/blocks";
import { MAX_SOURCE } from "./lang/compiler";
import type { Stage } from "./sim/referee";

export type Mode = "blocks" | "cpp";
export interface SavedProgram {
  cpp?: string;
  blocks?: WorkspaceJson;
}
/** o que aparece na tela: os dois lados, só o programa ou só a arena */
export type Layout = "split" | "program" | "arena";
export const FONT_SIZES = [11, 12, 13, 14, 16, 18, 20] as const;
export interface SimState {
  /** treino (`ex:<id>`), sorteio (`gen:<nível>:<nº>`) ou arena da biblioteca (`my:<id>`) */
  arena: string;
  robot: string | null;
  stage: Stage;
  mode: Mode;
  noise: boolean;
  /** largada, motores, luz e vítimas mudam a cada rodada */
  real: boolean;
  programs: Record<string, SavedProgram>;
  /** checkpoints por arena: lista de ladrilhos, "auto" ou, sem entrada, os que a arena já traz */
  checkpoints: Record<string, string[] | "auto">;
  /** semente que muda os elementos de lugar nesta pista; `null` = como foi desenhada */
  variation: number | null;
  layout: Layout;
  /** largura do programa no lado a lado, % */
  split: number;
  /** painel de resultado e sensores embaixo da pista: aberto, e a altura dele em % */
  info: boolean;
  infoSize: number;
  /** paleta de blocos aberta */
  palette: boolean;
  fontSize: number;
}

const KEY = "obr-simulador:v1";
const MAX_PROGRAMS = 30;
export const DEFAULT_STATE: SimState = { arena: "ex:iniciante", robot: null, stage: "regional", mode: "blocks", noise: false, real: false, programs: {}, checkpoints: {}, variation: null, layout: "split", split: 52, info: true, infoSize: 36, palette: true, fontSize: 13 };

export const SPLIT = { min: 28, max: 75 } as const;
export const INFO = { min: 18, max: 70 } as const;
const within = (v: unknown, { min, max }: { min: number; max: number }, fallback: number) => (typeof v === "number" && v >= min && v <= max ? v : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** entradas por arena: só chaves de arena entram, para um arquivo estragado não virar outra coisa */
const byArena = (v: unknown) =>
  Object.entries(obj(v))
    .filter(([k]) => /^(ex|my|gen):.{1,80}$/.test(k))
    .slice(-MAX_PROGRAMS);
const TILE = /^\d{1,2}:[0-8]:[01]$/;

export function sanitizeState(raw: unknown): SimState {
  const r = obj(raw);
  const programs: SimState["programs"] = {};
  for (const [k, v] of byArena(r.programs)) {
    const p = obj(v);
    programs[k] = { ...(typeof p.cpp === "string" ? { cpp: p.cpp.slice(0, MAX_SOURCE) } : {}), ...(p.blocks && typeof p.blocks === "object" ? { blocks: p.blocks as WorkspaceJson } : {}) };
  }
  const checkpoints: SimState["checkpoints"] = {};
  for (const [k, v] of byArena(r.checkpoints)) {
    if (v === "auto") checkpoints[k] = v;
    else if (Array.isArray(v)) checkpoints[k] = v.filter((x): x is string => typeof x === "string" && TILE.test(x)).slice(0, MAX_CHECKPOINTS);
  }
  return {
    arena: typeof r.arena === "string" ? r.arena : DEFAULT_STATE.arena,
    robot: typeof r.robot === "string" ? r.robot : null,
    stage: r.stage === "nacional" ? "nacional" : "regional",
    mode: r.mode === "cpp" ? "cpp" : "blocks",
    noise: r.noise === true,
    real: r.real === true,
    programs,
    checkpoints,
    variation: typeof r.variation === "number" && Number.isSafeInteger(r.variation) && r.variation > 0 ? r.variation : null,
    split: within(r.split, SPLIT, DEFAULT_STATE.split),
    info: r.info !== false,
    infoSize: within(r.infoSize, INFO, DEFAULT_STATE.infoSize),
    palette: r.palette !== false,
    layout: r.layout === "program" || r.layout === "arena" ? r.layout : "split",
    fontSize: (FONT_SIZES as readonly unknown[]).includes(r.fontSize) ? (r.fontSize as number) : DEFAULT_STATE.fontSize,
  };
}

export function readState(): SimState {
  try {
    return sanitizeState(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    return DEFAULT_STATE;
  }
}
export function writeState(s: SimState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // sem espaço ou bloqueado: o programa continua aberto na tela
  }
}
