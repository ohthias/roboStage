"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Laço de animação com requestAnimationFrame que:
 * - só roda com `running` ligado;
 * - pausa quando o elemento sai da tela ou a aba fica oculta;
 * - entrega `dt` em segundos, limitado a `maxDt` (evita salto após travadas);
 * - cancela o RAF, o observer e os listeners ao desmontar.
 */
export function useLoop<T extends Element>(running: boolean, tick: (dt: number) => void, maxDt = 0.1) {
  const ref = useRef<T>(null);
  const tickRef = useRef(tick);
  const [visible, setVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    tickRef.current = tick;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const on = () => setPageVisible(document.visibilityState !== "hidden");
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  const active = running && visible && pageVisible;

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, maxDt);
      last = now;
      if (dt > 0) tickRef.current(dt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, maxDt]);

  return { ref, active };
}

/**
 * Pedido de menos movimento para as animações didáticas da .BUG.
 * Diferente do `useReducedMotion` da Stage UI, o `data-motion="full"` global do
 * site não anula aqui a preferência do sistema: os laboratórios começam parados
 * e só animam se a pessoa apertar "Reproduzir". `data-motion="off"` também pausa.
 */
function readReduce() {
  if (typeof window === "undefined") return false;
  if (document.documentElement.dataset.motion === "off") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function subscribeReduce(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => {
    mq.removeEventListener("change", cb);
    mo.disconnect();
  };
}
export function useBugReducedMotion() {
  return useSyncExternalStore(subscribeReduce, readReduce, () => false);
}

/** Começa pausado quando o usuário pede menos movimento. */
export function useAutoplay(defaultOn = true) {
  const reduce = useBugReducedMotion();
  const [userChoice, setUserChoice] = useState<boolean | null>(null);
  const playing = userChoice ?? (defaultOn && !reduce);
  return [playing, setUserChoice] as const;
}
