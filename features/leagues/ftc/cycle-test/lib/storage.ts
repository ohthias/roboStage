/**
 * Cycle Test — persistência no localStorage, só neste aparelho.
 * Toda leitura passa pela validação de `schema.ts`; toda escrita é
 * protegida (storage cheio, bloqueado ou indisponível devolve `false`).
 */
import type { CycleConfig, CyclePrefs, CycleSession, LiveSession } from "../types";
import { DEFAULT_CONFIG, DEFAULT_PREFS } from "./presets";
import { configSchema, historySchema, liveSchema, prefsSchema } from "./schema";

export const CYCLE_KEYS = {
  prefs: "robostage:ftc-cycle-test:v1:prefs",
  config: "robostage:ftc-cycle-test:v1:config",
  history: "robostage:ftc-cycle-test:v1:history",
  live: "robostage:ftc-cycle-test:v1:live",
} as const;

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadPrefs(): CyclePrefs {
  const raw = readJson(CYCLE_KEYS.prefs);
  return raw === undefined ? DEFAULT_PREFS : prefsSchema.parse(raw);
}

export function loadConfig(): CycleConfig {
  const raw = readJson(CYCLE_KEYS.config);
  return raw === undefined ? DEFAULT_CONFIG : configSchema.parse(raw);
}

export function loadHistory(): CycleSession[] {
  const raw = readJson(CYCLE_KEYS.history);
  return raw === undefined ? [] : historySchema.parse(raw);
}

export function loadLive(): LiveSession | null {
  const raw = readJson(CYCLE_KEYS.live);
  if (raw === undefined) return null;
  const r = liveSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export const savePrefs = (prefs: CyclePrefs) => writeJson(CYCLE_KEYS.prefs, prefs);
export const saveConfig = (config: CycleConfig) => writeJson(CYCLE_KEYS.config, config);
export const saveHistory = (history: CycleSession[]) => writeJson(CYCLE_KEYS.history, history);

/** Salva a foto da sessão em andamento (relógio já convertido em tempo acumulado). */
export function saveLive(live: LiveSession | null): boolean {
  if (!live || live.status === "idle") {
    try {
      window.localStorage.removeItem(CYCLE_KEYS.live);
    } catch {
      /* nada a remover */
    }
    return true;
  }
  const { clock, ...rest } = live;
  return writeJson(CYCLE_KEYS.live, { ...rest, clock: { activeBase: clock.activeBase, attemptStart: clock.attemptStart } });
}
