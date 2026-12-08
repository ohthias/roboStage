"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const SPEEDS = [0.5, 1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

/**
 * Relógio da reprodução de uma fase. Avança com requestAnimationFrame só
 * enquanto toca e cancela o laço ao pausar ou desmontar.
 */
export function usePlayback(duration: number, onEnd?: () => void) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const raf = useRef<number | null>(null);
  const last = useRef<number | null>(null);
  const tRef = useRef(0);
  const endRef = useRef(onEnd);
  useEffect(() => {
    endRef.current = onEnd;
  });

  const stop = useCallback(() => {
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
    last.current = null;
  }, []);

  useEffect(() => {
    if (!playing) return stop;
    const tick = (now: number) => {
      const dt = last.current == null ? 0 : (now - last.current) / 1000;
      last.current = now;
      const next = Math.min(duration, tRef.current + dt * speed);
      tRef.current = next;
      setT(next);
      if (next >= duration) {
        setPlaying(false);
        endRef.current?.();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return stop;
  }, [playing, speed, duration, stop]);

  // pausa quando a aba fica escondida
  useEffect(() => {
    const onVis = () => document.hidden && setPlaying(false);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const seek = useCallback(
    (v: number) => {
      const c = Math.min(duration, Math.max(0, v));
      tRef.current = c;
      setT(c);
    },
    [duration],
  );

  const play = useCallback(() => {
    if (tRef.current >= duration) seek(0);
    setPlaying(true);
  }, [duration, seek]);

  const pause = useCallback(() => setPlaying(false), []);
  const restart = useCallback(() => {
    seek(0);
    setPlaying(false);
  }, [seek]);

  return { t, playing, speed, setSpeed, play, pause, restart, seek, active: playing || t > 0 };
}
