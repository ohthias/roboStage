"use client";

import { useSyncExternalStore } from "react";
import { isHomeLeague, type HomeLeague } from "./home-data";

/**
 * Liga escolhida na home, lembrada entre visitas (localStorage).
 *
 * Compartilhada pelo lançador do hero e pelo filtro do capítulo "Treinar":
 * escolher a FTC num lugar já filtra o outro. Quem volta ao site encontra
 * a própria liga aberta.
 *
 * O servidor e a hidratação usam `null` (nenhuma escolha), então o HTML bate;
 * a escolha salva entra logo depois de montar.
 */
const KEY = "home:league";
const listeners = new Set<() => void>();
let cache: HomeLeague | null | undefined;

function read(): HomeLeague | null {
  if (cache !== undefined) return cache;
  try {
    const v = localStorage.getItem(KEY);
    cache = isHomeLeague(v) ? v : null;
  } catch {
    cache = null; // modo privado / armazenamento bloqueado
  }
  return cache;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = undefined;
    fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function setStoredLeague(league: HomeLeague) {
  cache = league;
  try {
    localStorage.setItem(KEY, league);
  } catch {
    /* segue só na memória */
  }
  listeners.forEach((fn) => fn());
}

export function useStoredLeague(): HomeLeague | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
