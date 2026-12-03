"use client";

/**
 * Armazenamento local do QuickScout (só no aparelho, sem conta):
 * - preferências: equipe escolhida, último evento e favoritos;
 * - cópia dos últimos dados consultados, para leitura sem conexão.
 *
 * Toda leitura/escrita é protegida: localStorage pode estar cheio,
 * bloqueado ou indisponível. Nada aqui identifica o visitante.
 */
import { useCallback, useSyncExternalStore } from "react";

const PREFS_KEY = "robostage:quickscout:prefs:v1";
const DATA_PREFIX = "robostage:quickscout:data:v1:";
const DATA_INDEX = "robostage:quickscout:data-index:v1";
const MAX_ENTRIES = 8;
const MAX_ENTRY_BYTES = 600_000;

export type QuickScoutPrefs = {
  team?: number;
  teamName?: string;
  lastEvent?: { season: number; code: string; name: string };
  favorites: string[]; // "2026:BRSPQ1"
};

const DEFAULT_PREFS: QuickScoutPrefs = { favorites: [] };

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
function safeRemove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function readPrefs(): QuickScoutPrefs {
  const raw = safeGet(PREFS_KEY);
  if (!raw) return DEFAULT_PREFS;
  try {
    const p = JSON.parse(raw) as Partial<QuickScoutPrefs>;
    return {
      team: Number.isInteger(p.team) && p.team! > 0 && p.team! < 100000 ? p.team : undefined,
      teamName: typeof p.teamName === "string" ? p.teamName.slice(0, 80) : undefined,
      lastEvent:
        p.lastEvent && typeof p.lastEvent.code === "string" && /^[A-Z0-9]{3,20}$/.test(p.lastEvent.code)
          ? { season: Number(p.lastEvent.season), code: p.lastEvent.code, name: String(p.lastEvent.name ?? "").slice(0, 120) }
          : undefined,
      favorites: Array.isArray(p.favorites) ? p.favorites.filter((f) => typeof f === "string" && /^\d{4}:[A-Z0-9]{3,20}$/.test(f)).slice(0, 50) : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const listeners = new Set<(p: QuickScoutPrefs) => void>();

export function writePrefs(update: (p: QuickScoutPrefs) => QuickScoutPrefs) {
  const next = update(readPrefs());
  safeSet(PREFS_KEY, JSON.stringify(next));
  listeners.forEach((l) => l(next));
  return next;
}

let cachedRaw: string | null | undefined;
let cachedPrefs: QuickScoutPrefs = DEFAULT_PREFS;
function snapshot(): QuickScoutPrefs {
  const raw = safeGet(PREFS_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedPrefs = readPrefs();
  }
  return cachedPrefs;
}
function subscribe(cb: () => void) {
  const l = () => cb();
  listeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === PREFS_KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}
const serverSnapshot = () => DEFAULT_PREFS;
const loadedSnapshot = () => true;
const notLoaded = () => false;

/** Preferências reativas. Vazias no servidor; carregam do aparelho ao hidratar. */
export function usePrefs() {
  const prefs = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const loaded = useSyncExternalStore(subscribe, loadedSnapshot, notLoaded);
  const update = useCallback((fn: (p: QuickScoutPrefs) => QuickScoutPrefs) => writePrefs(fn), []);
  return { prefs, update, loaded };
}

export const favoriteKey = (season: number, code: string) => `${season}:${code.toUpperCase()}`;

/* --------------------------------------------- dados para uso offline */

export type StoredData<T> = { savedAt: string; data: T };

export function saveOffline<T>(key: string, data: T) {
  const body = JSON.stringify({ savedAt: new Date().toISOString(), data });
  if (body.length > MAX_ENTRY_BYTES) return;
  let index: string[] = [];
  try {
    index = JSON.parse(safeGet(DATA_INDEX) ?? "[]");
  } catch {
    index = [];
  }
  index = [key, ...index.filter((k) => k !== key)];
  while (index.length > MAX_ENTRIES) safeRemove(DATA_PREFIX + index.pop()!);
  if (!safeSet(DATA_PREFIX + key, body)) {
    // cheio: libera o mais antigo e tenta de novo uma vez
    const old = index.pop();
    if (old) safeRemove(DATA_PREFIX + old);
    if (!safeSet(DATA_PREFIX + key, body)) return;
  }
  safeSet(DATA_INDEX, JSON.stringify(index));
}

export function loadOffline<T>(key: string): StoredData<T> | null {
  const raw = safeGet(DATA_PREFIX + key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredData<T>;
    return parsed && typeof parsed.savedAt === "string" ? parsed : null;
  } catch {
    return null;
  }
}
