"use client";

import { useSyncExternalStore } from "react";
import { useLowPower, useReducedMotion } from "@robostage/stageui";

const noop = () => () => {};

/**
 * true quando a página deve ficar parada: só com "reduzir movimento" (do sistema
 * ou das Configurações). No servidor e até hidratar também é true: os enfeites
 * entram quando se sabe que podem.
 *
 * O modo leve da Stage UI não desliga mais o movimento das páginas do site. Ele
 * muda a conta: ver `useLiteMotion`.
 */
export function useCalmMotion() {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const reduce = useReducedMotion();
  return !hydrated || reduce;
}

/** Aparelho fraco: a mesma animação, com menos quadros e só `transform` e `opacity`. */
export const useLiteMotion = () => useLowPower();
