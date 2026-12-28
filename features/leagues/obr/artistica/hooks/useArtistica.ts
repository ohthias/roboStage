"use client";

import { useCallback, useSyncExternalStore } from "react";
import { STORAGE_KEY, emptyState, sanitizeState, type ArtState, type Project } from "../lib/store";

/**
 * Estado da Central, igual em todas as telas e abas. Cada mudança relê o que
 * está salvo antes de gravar: a central e o cronômetro podem estar abertos em
 * abas diferentes sem um apagar o trabalho do outro.
 */
const SERVER = emptyState();
const listeners = new Set<() => void>();
let cache: ArtState | null = null;
let failed = false;

function read(): ArtState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

const emit = () => listeners.forEach((l) => l());

function onStorage(e: StorageEvent) {
  if (e.key !== null && e.key !== STORAGE_KEY) return;
  cache = null;
  emit();
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("storage", onStorage);
      if (!failed) cache = null;
    }
  };
}

export function updateArtistica(fn: (s: ArtState) => ArtState) {
  // Sem armazenamento (aba privada, cota cheia), o que vale é a memória.
  const next = fn(failed && cache ? cache : read());
  cache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    failed = false;
  } catch {
    failed = true;
  }
  emit();
}

const noop = () => () => {};

export function useArtistica() {
  const state = useSyncExternalStore(subscribe, () => (cache ??= read()), () => SERVER);
  const loaded = useSyncExternalStore(noop, () => true, () => false);
  const unsaved = useSyncExternalStore(subscribe, () => failed, () => false);

  const updateProject = useCallback((id: string, patch: Partial<Project> | ((p: Project) => Partial<Project>)) => {
    updateArtistica((s) => ({
      ...s,
      projects: s.projects.map((p) => (p.id === id ? { ...p, ...(typeof patch === "function" ? patch(p) : patch) } : p)),
    }));
  }, []);

  const current = state.projects.find((p) => p.id === state.currentId) ?? null;
  return { state, loaded, unsaved, update: updateArtistica, updateProject, current };
}
