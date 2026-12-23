"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Minimize2, Sun } from "lucide-react";

import { cn } from "@/components/stage";

import type { LiveSession } from "../types";
import type { CycleFeedback } from "../hooks/useCycleTest";
import type { WakeLockState } from "../hooks/useWakeLock";
import { Stopwatch, type StopwatchActions } from "./Stopwatch";
import { useDialogBehavior } from "@/components/stage/core/dialog-behavior";

/**
 * Modo bancada: tela cheia para treinar ao lado da arena. Só o cronômetro,
 * os indicadores essenciais e os botões grandes; navegação e painéis somem.
 * Pede tela cheia ao navegador quando possível (e funciona sem ela).
 */
export function BenchMode({
  live,
  feedback,
  actions,
  onExit,
  wakeLock,
  wakeLockWanted,
  blocked,
}: {
  live: LiveSession;
  feedback: CycleFeedback | null;
  actions: StopwatchActions;
  onExit: () => void;
  wakeLock: WakeLockState;
  wakeLockWanted: boolean;
  blocked?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const exitRef = useRef(onExit);
  useEffect(() => {
    exitRef.current = onExit;
  });

  // Esc é do useCycleShortcuts, que também sabe quando o cronômetro está correndo.
  useDialogBehavior(true, onExit, ref, { closeOnEscape: false });

  useEffect(() => {
    let entered = false;
    const root = document.documentElement;
    if (root.requestFullscreen && !document.fullscreenElement) {
      root
        .requestFullscreen({ navigationUI: "hide" })
        .then(() => {
          entered = true;
        })
        .catch(() => {
          /* sem permissão ou sem suporte: segue na sobreposição */
        });
    }
    // Esc do próprio navegador sai da tela cheia sem disparar keydown: sai do modo também.
    const onFs = () => {
      if (entered && !document.fullscreenElement) exitRef.current();
    };
    document.addEventListener("fullscreenchange", onFs);
    ref.current?.focus();
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  return createPortal(
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Modo bancada do Cycle Test"
      data-cycle-bench
      data-texture="off"
      className="fixed inset-0 z-[90] flex flex-col bg-base-100 text-base-content outline-none"
    >
      <div className="flex items-center gap-3 border-b-2 border-base-content/10 px-4 py-2 sm:px-6">
        <span className="font-mono text-xs font-black uppercase tracking-[0.2em]">
          Cycle Test <span className="text-primary">·</span> bancada
        </span>
        <span className="flex-1" />
        {wakeLockWanted && (
          <span className={cn("hidden items-center gap-1 text-[11px] sm:inline-flex", wakeLock === "on" ? "text-success" : "text-base-content/45")}>
            <Sun className="size-3.5" />
            {wakeLock === "on" ? "Tela sempre ligada" : wakeLock === "unsupported" ? "Tela pode apagar (sem suporte)" : "Tela pode apagar"}
          </span>
        )}
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-base-300 px-3 text-sm font-bold transition-colors hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Minimize2 className="size-4" /> Sair <kbd className="hidden font-mono text-[10px] opacity-60 lg:inline">Esc</kbd>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Stopwatch live={live} feedback={feedback} actions={actions} variant="bench" disabled={blocked} />
      </div>
    </div>,
    document.body,
  );
}
