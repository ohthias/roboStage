"use client";

import { useSyncExternalStore } from "react";
import { isAudience, type AudienceId } from "./audiences";

/**
 * Quem a pessoa disse que é, lembrado neste navegador (localStorage). Vale para
 * a conversa do hero e para o filtro de /recursos. Não muda a conta nem vai ao
 * servidor. Servidor e hidratação usam `null`, então o HTML bate.
 */
const KEY = "home:audience";
const listeners = new Set<() => void>();
let cache: AudienceId | null | undefined;

function read(): AudienceId | null {
  if (cache !== undefined) return cache;
  try {
    const v = localStorage.getItem(KEY);
    cache = isAudience(v) ? v : null;
  } catch {
    cache = null; // armazenamento bloqueado
  }
  return cache;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setStoredAudience(id: AudienceId | null) {
  cache = id;
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* segue só na memória */
  }
  listeners.forEach((fn) => fn());
}

export const useStoredAudience = () => useSyncExternalStore(subscribe, read, () => null);
