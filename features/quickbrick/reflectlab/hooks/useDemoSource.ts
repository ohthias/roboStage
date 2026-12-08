"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardId, RawValue, SensorConfig } from "../types";
import { DEFAULT_DEMO, generateDemoPacket, ROUTE_PERIOD, type DemoState } from "../lib/demo";

/**
 * Fonte simulada: gera pacotes no mesmo formato do firmware, no mesmo
 * intervalo de amostragem, e entrega para `onPacket`. Só roda com `active`.
 */
export function useDemoSource({
  active,
  sensors,
  board,
  focusY,
  intervalMs,
  onPacket,
}: {
  active: boolean;
  sensors: SensorConfig[];
  board: BoardId;
  focusY: number;
  intervalMs: number;
  onPacket: (values: Record<string, RawValue>) => void;
}) {
  const [demo, setDemo] = useState<DemoState>(DEFAULT_DEMO);
  const [pose, setPose] = useState({ travel: 0, t: 0 });
  const ctx = useRef({ demo, sensors, board, focusY, onPacket });
  const clock = useRef({ travel: 0, t: 0, last: 0 });
  useEffect(() => {
    ctx.current = { demo, sensors, board, focusY, onPacket };
  });

  useEffect(() => {
    if (!active) return;
    const every = Math.max(20, intervalMs);
    clock.current.last = performance.now();
    let frames = 0;
    const id = window.setInterval(() => {
      const { demo: d, sensors: s, board: b, focusY: fy, onPacket: emit } = ctx.current;
      const now = performance.now();
      const dt = Math.min(0.2, (now - clock.current.last) / 1000);
      clock.current.last = now;
      if (d.preset === "route" && d.playing) {
        clock.current.t += dt;
        clock.current.travel = (clock.current.travel + d.speed * dt) % ROUTE_PERIOD;
      }
      emit(generateDemoPacket(d, s, b, fy, d.preset === "route" ? clock.current.travel : 0, clock.current.t));
      // A posição do percurso vai para a tela a ~15 fps.
      if (d.preset === "route" && ++frames % Math.max(1, Math.round(66 / every)) === 0) setPose({ travel: clock.current.travel, t: clock.current.t });
    }, every);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  const patch = useCallback((p: Partial<DemoState>) => setDemo((d) => ({ ...d, ...p })), []);
  const setManual = useCallback((sensorId: string, value: RawValue) => setDemo((d) => ({ ...d, preset: "custom", manual: { ...d.manual, [sensorId]: value } })), []);
  const resetRoute = useCallback(() => {
    clock.current.travel = 0;
    clock.current.t = 0;
    setPose({ travel: 0, t: 0 });
  }, []);

  return { demo, patch, setManual, travel: pose.travel, time: pose.t, resetRoute };
}
