"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion as useBugReducedMotion } from "@/components/stage/core/Motion";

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
 * Pedido de menos movimento para as animações didáticas da .BUG: os
 * laboratórios começam parados e só animam com "Reproduzir". Mesma regra do
 * resto do site (sistema ou Configurações › Preferências).
 */
export { useBugReducedMotion };

/** Começa pausado quando o usuário pede menos movimento. */
export function useAutoplay(defaultOn = true) {
  const reduce = useBugReducedMotion();
  const [userChoice, setUserChoice] = useState<boolean | null>(null);
  const playing = userChoice ?? (defaultOn && !reduce);
  return [playing, setUserChoice] as const;
}
