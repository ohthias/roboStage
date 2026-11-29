"use client";

import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

/** Alvo de digitação: atalhos de uma tecla não disparam aqui dentro. */
function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

/**
 * Atalho de teclado do LabTest.
 * - `key`: tecla (ex.: "/", "n", "Enter").
 * - `mod`: exige Ctrl (Windows/Linux) ou ⌘ (Mac). Com `mod`, vale até dentro de campos.
 */
export function useHotkey(key: string, handler: (e: KeyboardEvent) => void, opts: { mod?: boolean; enabled?: boolean } = {}) {
  const { mod = false, enabled = true } = opts;
  const run = useEffectEvent(handler);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      const hasMod = e.metaKey || e.ctrlKey;
      if (mod ? !hasMod : hasMod || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      run(e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, mod, enabled]);
}

/** "⌘" no Mac, "Ctrl" nos demais (só no navegador; no servidor fica "Ctrl"). */
export function modKeyLabel() {
  if (typeof navigator === "undefined") return "Ctrl";
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl";
}

const noopSubscribe = () => () => {};

/** Rótulo da tecla modificadora sem divergir entre servidor e navegador na hidratação. */
export function useModKey() {
  return useSyncExternalStore(noopSubscribe, modKeyLabel, () => "Ctrl");
}
