"use client";

import { useCallback, useSyncExternalStore } from "react";
import { VIEW_STORAGE_KEY, type ViewMode } from "./explorer-types";

/**
 * Modo de visualização das pastas (grade ou lista) guardado no navegador.
 * `useSyncExternalStore` em vez de efeito + setState: o servidor e a
 * hidratação usam "grid" e o valor salvo entra sem render em cascata.
 */
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(): ViewMode {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

const serverView = (): ViewMode => "grid";

export function useStoredView(): [ViewMode, (next: ViewMode) => void] {
  const view = useSyncExternalStore(subscribe, read, serverView);
  const setView = useCallback((next: ViewMode) => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      /* localStorage indisponível: vale só nesta visita */
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [view, setView];
}
