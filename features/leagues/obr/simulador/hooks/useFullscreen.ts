"use client";

import { useSyncExternalStore } from "react";

const subscribe = (f: () => void) => {
  document.addEventListener("fullscreenchange", f);
  return () => document.removeEventListener("fullscreenchange", f);
};

/** Tela cheia do navegador. Vale para a página toda, para os diálogos e menus aparecerem junto. */
export function useFullscreen() {
  const on = useSyncExternalStore(subscribe, () => !!document.fullscreenElement, () => false);
  // iPhone não tem: sem suporte, o botão não aparece
  const supported = useSyncExternalStore(subscribe, () => !!document.fullscreenEnabled, () => false);
  const toggle = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: "hide" })).catch(() => {});
  return { on, supported, toggle };
}

/** tela estreita: um painel por vez */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (f) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
