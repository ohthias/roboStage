"use client";

import { useSyncExternalStore } from "react";
import type { Theme } from "../lib/tones";

const read = (): Theme => (document.documentElement.getAttribute("data-theme") === "darkScheme" ? "dark" : "light");

function watch(fn: () => void) {
  const observer = new MutationObserver(fn);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** Tema do site: o desenho acompanha o claro e o escuro. */
export const useDrawTheme = (): Theme => useSyncExternalStore(watch, read, () => "light");
