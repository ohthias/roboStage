"use client";

import { useSyncExternalStore } from "react";

/** Preferência liga/desliga deste navegador. Começa desligada; sem armazenamento, vale até recarregar. */
const memory = new Map<string, boolean>();
const EVENT = "robostage:flag";

const read = (key: string) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return memory.get(key) ?? false;
  }
};
export function storeFlag(key: string, on: boolean) {
  memory.set(key, on);
  try {
    localStorage.setItem(key, on ? "1" : "0");
  } catch {
    /* fica só na memória */
  }
  window.dispatchEvent(new Event(EVENT));
}
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
export const useStoredFlag = (key: string) => useSyncExternalStore(subscribe, () => read(key), () => false);
