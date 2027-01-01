"use client";

import { useSyncExternalStore } from "react";

/**
 * A competição que a pessoa escolheu nas páginas das ferramentas. Fica no
 * navegador dela: quem marcou OBR no LabTest já encontra a OBR no Engrena.
 */
export type Liga = "fll" | "fll-future" | "obr-resgate" | "obr-artistica" | "ftc" | "proprio";

const KEY = "stage:liga";
const subs = new Set<() => void>();
let memory: string | null = null;

const read = () => {
  if (memory) return memory;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const subscribe = (cb: () => void) => {
  subs.add(cb);
  return () => void subs.delete(cb);
};

export function setLiga(value: Liga) {
  memory = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {}
  subs.forEach((f) => f());
}

/** A escolha, se a página tiver aquela competição; senão, a primeira da lista. */
export function useLiga(options: readonly Liga[]): Liga {
  const saved = useSyncExternalStore(subscribe, read, () => null);
  return options.find((o) => o === saved) ?? options[0];
}
