"use client";

import { useSearchParams } from "next/navigation";

/** Modo demonstração (?demo=1): mantém o parâmetro nos links internos. */
export function withDemo(path: string, demo?: boolean): string {
  const on = demo ?? (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1");
  if (!on || /[?&]demo=1\b/.test(path)) return path;
  return path + (path.includes("?") ? "&" : "?") + "demo=1";
}

/** Versão para render (igual no servidor e no navegador). */
export function useDemoHref(path: string): string {
  const params = useSearchParams();
  return withDemo(path, params.get("demo") === "1");
}
