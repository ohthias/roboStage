"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const noopSubscribe = () => () => {};

/**
 * BodyPortal — renderiza no `document.body`.
 * Modais com `position: fixed` ficam presos a qualquer ancestral com
 * transform/filter/animação (ex.: `animate-rise`); no body eles cobrem a tela.
 * No servidor e na hidratação não renderiza nada (o modal abre depois).
 */
export function BodyPortal({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  return mounted ? createPortal(children, document.body) : null;
}
