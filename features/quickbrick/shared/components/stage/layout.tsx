"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** tamanho de painel redimensionável, lembrado no navegador */
export function usePanelSize(key: string, initial: number, min: number, max: number) {
  // os editores só montam no navegador, então dá para ler o valor salvo na criação
  const [size, setSize] = useState(() => {
    try {
      const v = typeof window !== "undefined" ? Number(localStorage.getItem(`qb-panel:${key}`)) : 0;
      return v >= min && v <= max ? v : initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: number) => {
      const c = Math.max(min, Math.min(max, v));
      setSize(c);
      try {
        localStorage.setItem(`qb-panel:${key}`, String(Math.round(c)));
      } catch {
        /* ignora */
      }
    },
    [key, min, max],
  );
  return [size, set] as const;
}

/** alça para arrastar e redimensionar um painel */
export function ResizeHandle({ dir, value, onDelta, label }: { dir: "x" | "y"; /** Tamanho atual do painel, em px. */ value: number; onDelta: (d: number) => void; label: string }) {
  const last = useRef<number | null>(null);
  return (
    <div
      role="separator"
      aria-orientation={dir === "x" ? "vertical" : "horizontal"}
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuetext={`${Math.round(value)} pixels`}
      tabIndex={0}
      className={`group relative z-10 shrink-0 ${dir === "x" ? "w-1.5 cursor-col-resize" : "h-1.5 cursor-row-resize"} bg-transparent hover:bg-primary/30 focus:bg-primary/40 focus:outline-none`}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        last.current = dir === "x" ? e.clientX : e.clientY;
      }}
      onPointerMove={(e) => {
        if (last.current === null) return;
        const v = dir === "x" ? e.clientX : e.clientY;
        onDelta(v - last.current);
        last.current = v;
      }}
      onPointerUp={() => (last.current = null)}
      onKeyDown={(e) => {
        const k: Record<string, number> = dir === "x" ? { ArrowLeft: -16, ArrowRight: 16 } : { ArrowUp: -16, ArrowDown: 16 };
        const d = k[e.key];
        if (d) {
          e.preventDefault();
          onDelta(d);
        }
      }}
    />
  );
}
