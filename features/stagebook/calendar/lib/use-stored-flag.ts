"use client";

import { useMemo, useSyncExternalStore } from "react";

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

/** Lista de textos deste navegador (ex.: tipos escondidos). */
const texts = new Map<string, string>();
const readText = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return texts.get(key) ?? "[]";
  }
};
export function storeList(key: string, list: string[]) {
  const text = JSON.stringify(list);
  texts.set(key, text);
  try {
    localStorage.setItem(key, text);
  } catch {
    /* fica só na memória */
  }
  window.dispatchEvent(new Event(EVENT));
}
export function useStoredList(key: string): string[] {
  const text = useSyncExternalStore(subscribe, () => readText(key), () => "[]");
  return useMemo(() => {
    try {
      const v: unknown = JSON.parse(text);
      return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  }, [text]);
}
