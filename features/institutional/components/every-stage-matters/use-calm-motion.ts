"use client";

import { useSyncExternalStore } from "react";
import { useLowPower, useReducedMotion } from "@/components/stage";

const noop = () => () => {};

/**
 * true quando a página deve ficar parada: "reduzir movimento" (do sistema ou
 * das Configurações) ou modo leve. No servidor e até hidratar também é true:
 * os enfeites só entram quando se sabe que podem.
 */
export function useCalmMotion() {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const reduce = useReducedMotion();
  const lite = useLowPower();
  return !hydrated || reduce || lite;
}
