"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Contagem regressiva pelo relógio do aparelho, e não por "ticks": a aba pode
 * ficar em segundo plano ou travar sem o tempo atrasar.
 */
export function useRunClock(seconds: number, onEnd?: () => void) {
  const total = seconds * 1000;
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const base = useRef(0);
  const startedAt = useRef(0);
  const end = useRef(onEnd);

  useEffect(() => {
    end.current = onEnd;
  });

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const now = Math.min(total, base.current + (performance.now() - startedAt.current));
      setElapsedMs(now);
      if (now >= total) {
        base.current = total;
        setRunning(false);
        end.current?.();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [running, total]);

  const start = useCallback(() => {
    if (base.current >= total) return;
    startedAt.current = performance.now();
    setRunning(true);
  }, [total]);

  const pause = useCallback(() => {
    if (!running) return;
    base.current = Math.min(total, base.current + (performance.now() - startedAt.current));
    setElapsedMs(base.current);
    setRunning(false);
  }, [running, total]);

  const reset = useCallback(() => {
    base.current = 0;
    startedAt.current = performance.now();
    setElapsedMs(0);
    setRunning(false);
  }, []);

  return {
    /** Segundos que faltam, para a tela (2:00 no primeiro instante). */
    left: Math.ceil((total - elapsedMs) / 1000),
    /** Segundos inteiros já corridos, como na súmula. */
    elapsed: Math.floor(elapsedMs / 1000),
    running,
    started: elapsedMs > 0 || running,
    finished: elapsedMs >= total,
    start,
    pause,
    reset,
  };
}
