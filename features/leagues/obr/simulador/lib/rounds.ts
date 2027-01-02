/** Rodadas feitas no simulador, guardadas neste navegador para o QuickDoc. */
import type { Mode } from "./programs";

export interface RoundNote {
  at: string;
  arena: string;
  robot: string;
  mode: Mode;
  /** "Ideal", "Com ruído" ou "Arena real" */
  conditions: string;
  points: number;
  failures: number;
  seconds: number;
  finished: boolean;
  /** primeira falha ou erro */
  why: string | null;
}

const KEY = "obr-simulador:rodadas:v1";
export const MAX_ROUNDS = 40;
const text = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0);

export function sanitizeRounds(raw: unknown): RoundNote[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_ROUNDS).flatMap((r) => {
    if (!r || typeof r !== "object" || !Number.isFinite(Date.parse(r.at))) return [];
    return [{ at: text(r.at, 30), arena: text(r.arena, 80), robot: text(r.robot, 80), mode: r.mode === "cpp" ? "cpp" : "blocks", conditions: text(r.conditions, 20), points: num(r.points), failures: num(r.failures), seconds: num(r.seconds), finished: r.finished === true, why: text(r.why) || null } satisfies RoundNote];
  });
}

/** da mais nova para a mais antiga */
export function readRounds(): RoundNote[] {
  try {
    return sanitizeRounds(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    return [];
  }
}
export function addRound(r: RoundNote) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify([r, ...readRounds()].slice(0, MAX_ROUNDS)));
  } catch {
    // sem espaço: a rodada continua na tela
  }
}
