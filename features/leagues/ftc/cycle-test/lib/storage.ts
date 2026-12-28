/**
 * Cycle Test — persistência no localStorage, só neste aparelho.
 * Toda leitura passa pela validação de `schema.ts`; toda escrita é
 * protegida (storage cheio, bloqueado ou indisponível devolve `false`).
 */
import type { CycleConfig, CyclePrefs, CycleSession, LiveSession } from "../types";
import { DEFAULT_CONFIG, DEFAULT_PREFS } from "./presets";
import { configSchema, historySchema, liveSchema, prefsSchema } from "./schema";

type Slot = "prefs" | "config" | "history" | "live";

/** FTC e FRC usam a mesma bancada, cada uma com o seu histórico neste aparelho. */
const key = (slot: Slot) => {
  const league = typeof window !== "undefined" && window.location.pathname.startsWith("/frc/") ? "frc" : "ftc";
  return `robostage:${league}-cycle-test:v1:${slot}`;
};

function readJson(name: string): unknown {
  try {
    const raw = window.localStorage.getItem(name);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function writeJson(name: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadPrefs(): CyclePrefs {
  const raw = readJson(key("prefs"));
  return raw === undefined ? DEFAULT_PREFS : prefsSchema.parse(raw);
}

export function loadConfig(): CycleConfig {
  const raw = readJson(key("config"));
  return raw === undefined ? DEFAULT_CONFIG : configSchema.parse(raw);
}

export function loadHistory(): CycleSession[] {
  const raw = readJson(key("history"));
  return raw === undefined ? [] : historySchema.parse(raw);
}

export function loadLive(): LiveSession | null {
  const raw = readJson(key("live"));
  if (raw === undefined) return null;
  const r = liveSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export const savePrefs = (prefs: CyclePrefs) => writeJson(key("prefs"), prefs);
export const saveConfig = (config: CycleConfig) => writeJson(key("config"), config);
export const saveHistory = (history: CycleSession[]) => writeJson(key("history"), history);

/** Salva a foto da sessão em andamento (relógio já convertido em tempo acumulado). */
export function saveLive(live: LiveSession | null): boolean {
  if (!live || live.status === "idle") {
    try {
      window.localStorage.removeItem(key("live"));
    } catch {
      /* nada a remover */
    }
    return true;
  }
  const { clock, ...rest } = live;
  return writeJson(key("live"), { ...rest, clock: { activeBase: clock.activeBase, attemptStart: clock.attemptStart } });
}
