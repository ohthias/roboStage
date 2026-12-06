"use client";

import { useEffect, useRef } from "react";

/**
 * Chama `onFrame(performance.now())` a cada quadro enquanto `active` for
 * verdadeiro, e uma vez quando ficar parado. Só atualiza a tela: o tempo
 * registrado nunca depende desta frequência. O laço é cancelado ao
 * desmontar ou ao desativar.
 */
export function useFrame(onFrame: (now: number) => void, active: boolean, deps: readonly unknown[] = []) {
  const cb = useRef(onFrame);
  useEffect(() => {
    cb.current = onFrame;
  });

  useEffect(() => {
    cb.current(performance.now());
    if (!active) return;
    let id = 0;
    const loop = () => {
      cb.current(performance.now());
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ...deps]);
}

/**
 * Texto que muda a cada quadro sem re-renderizar o React: escreve direto no
 * nó (e só quando o texto muda). Devolve o ref para pôr no elemento.
 */
export function useLiveText<T extends HTMLElement>(compute: (now: number) => string, active: boolean, deps: readonly unknown[] = []) {
  const ref = useRef<T>(null);
  const last = useRef("");
  useFrame(
    (now) => {
      const text = compute(now);
      if (text !== last.current && ref.current) {
        ref.current.textContent = text;
        last.current = text;
      }
    },
    active,
    deps,
  );
  return ref;
}
