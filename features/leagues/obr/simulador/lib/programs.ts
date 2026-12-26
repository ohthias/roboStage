/** Programas e escolhas do simulador neste navegador. */
import type { WorkspaceJson } from "./lang/blocks";
import type { Stage } from "./sim/referee";

export type Mode = "blocks" | "cpp";
export interface SavedProgram {
  cpp?: string;
  blocks?: WorkspaceJson;
}
export interface SimState {
  /** exemplo (`ex:<id>`) ou arena da biblioteca (`my:<id>`) */
  arena: string;
  robot: string | null;
  stage: Stage;
  mode: Mode;
  noise: boolean;
  programs: Record<string, SavedProgram>;
}

const KEY = "obr-simulador:v1";
const MAX_PROGRAMS = 30;
export const DEFAULT_STATE: SimState = { arena: "ex:iniciante", robot: null, stage: "regional", mode: "blocks", noise: false, programs: {} };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function sanitizeState(raw: unknown): SimState {
  const r = obj(raw);
  const programs: SimState["programs"] = {};
  for (const [k, v] of Object.entries(obj(r.programs)).slice(-MAX_PROGRAMS)) {
    const p = obj(v);
    programs[k] = { ...(typeof p.cpp === "string" ? { cpp: p.cpp } : {}), ...(p.blocks && typeof p.blocks === "object" ? { blocks: p.blocks as WorkspaceJson } : {}) };
  }
  return {
    arena: typeof r.arena === "string" ? r.arena : DEFAULT_STATE.arena,
    robot: typeof r.robot === "string" ? r.robot : null,
    stage: r.stage === "nacional" ? "nacional" : "regional",
    mode: r.mode === "cpp" ? "cpp" : "blocks",
    noise: r.noise === true,
    programs,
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
