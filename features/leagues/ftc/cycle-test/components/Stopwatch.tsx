"use client";

import { useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Flag, Maximize2, Pause, Play, Undo2, X } from "lucide-react";

import { cn, useReducedMotion } from "@/components/stage";

import type { LiveSession } from "../types";
import type { CycleFeedback } from "../hooks/useCycleTest";
import { useFrame, useLiveText } from "../hooks/useFrame";
import { formatClock, formatDuration, formatPercent, modeSummary, testTypeLabel } from "../lib/presets";
import { boundedActiveAt, countedAttempts, currentAttemptMs } from "../lib/session";
import { computeStats } from "../lib/stats";
import { BigButton, Metric } from "./ui";

type Variant = "default" | "bench";

const FLASH: Record<CycleFeedback["kind"], string> = {
  success: "bg-success",
  goal: "bg-success",
  failure: "bg-error",
  undo: "bg-base-content",
};

export type StopwatchActions = {
  start: () => void;
  register: (status: "success" | "failure") => void;
  togglePause: () => void;
  undo: () => void;
  finish: () => void;
  openBench?: () => void;
};

/**
 * Cronômetro principal: tempo do ciclo atual em destaque, tentativa, tempo
 * total e indicadores essenciais. Os números que correm a cada quadro são
 * escritos direto no DOM (sem re-render do React).
 */
export function Stopwatch({
  live,
  feedback,
  actions,
  variant = "default",
  disabled,
}: {
  live: LiveSession;
  feedback: CycleFeedback | null;
  actions: StopwatchActions;
  variant?: Variant;
  disabled?: boolean;
}) {
  const reduced = useReducedMotion();
  const bench = variant === "bench";
  const running = live.status === "running";
  const { config } = live;
  const stats = useMemo(() => computeStats(live.attempts, 0, config.targetMs), [live.attempts, config.targetMs]);
  const attemptNumber = live.status === "idle" ? 1 : live.attempts.length + 1;
  const deps = [live.clock, live.config];

  const attemptRef = useLiveText<HTMLSpanElement>((now) => formatClock(live.status === "idle" ? 0 : currentAttemptMs(live, now)), running, deps);
  const totalRef = useLiveText<HTMLSpanElement>((now) => formatClock(live.status === "idle" ? 0 : boundedActiveAt(live, now), false), running, deps);
  const remainingRef = useLiveText<HTMLSpanElement>(
    (now) => formatClock(Math.max(0, config.durationMs - (live.status === "idle" ? 0 : boundedActiveAt(live, now))), false),
    running,
    deps,
  );

  // Barra da meta (ciclo atual × meta) e da janela de tempo, também sem re-render.
  const goalBar = useLiveBar(live, running, (now) => (config.targetMs ? currentAttemptMs(live, now) / config.targetMs : 0), "bg-success");
  const windowBar = useLiveBar(live, running, (now) => (config.mode === "time" ? boundedActiveAt(live, now) / config.durationMs : 0), "bg-primary");

  const counted = countedAttempts(live.attempts);
  const statusLabel = live.status === "running" ? "Cronometrando" : live.status === "paused" ? "Pausado" : "Pronto";

  return (
    <section
      aria-label="Cronômetro do teste"
      className={cn(
        "relative isolate overflow-hidden border-2 border-base-content bg-base-100",
        bench ? "flex h-full flex-col rounded-none border-0" : "rounded-tl-[2rem] rounded-br-[2rem] rounded-tr-lg rounded-bl-lg shadow-[8px_8px_0_0_var(--color-base-content)]",
      )}
    >
      {/* Brilho breve a cada registro: não bloqueia nada e some com movimento reduzido. */}
      <AnimatePresence>
        {feedback && !reduced && (
          <motion.div
            key={feedback.key}
            aria-hidden
            className={cn("pointer-events-none absolute inset-0 -z-10", FLASH[feedback.kind])}
            initial={{ opacity: 0.22 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      {/* Faixa superior */}
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-base-content/10 px-4 py-2.5 sm:px-6", bench && "px-5 py-3 sm:px-8")}>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em]",
            running ? "text-primary" : live.status === "paused" ? "text-warning" : "text-base-content/55",
          )}
          aria-live="polite"
        >
          <span className={cn("size-2 rounded-full", running ? "animate-live bg-primary" : live.status === "paused" ? "bg-warning" : "bg-base-content/30")} />
          {statusLabel}
        </span>
        <span className="min-w-0 truncate font-mono text-[11px] uppercase tracking-[0.12em] text-base-content/45">
          {live.config.name.trim() ? `${live.config.name.trim()} · ` : ""}
          {testTypeLabel(config.type)} · {modeSummary(config)}
          {config.targetMs != null && ` · meta ${formatDuration(config.targetMs)}`}
        </span>
        <span className="flex-1" />
        {actions.openBench && !bench && (
          <button
            type="button"
            onClick={actions.openBench}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-bold text-base-content/65 transition-colors hover:bg-base-content/[0.06] hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Maximize2 className="size-4" /> Modo bancada
          </button>
        )}
      </div>

      {/* Tempo do ciclo */}
      <div className={cn("flex flex-col items-center px-4 pb-4 pt-5 text-center sm:px-6", bench && "flex-1 justify-center pb-3 pt-3")}>
        <p className={cn("font-mono text-xs font-bold uppercase tracking-[0.22em] text-base-content/55", bench && "text-base sm:text-lg")}>
          Tentativa <span className="tabular-nums text-base-content">#{attemptNumber}</span>
          {config.mode === "reps" && <span className="tabular-nums text-base-content/45"> / {config.repetitions}</span>}
        </p>
        <span
          ref={attemptRef}
          role="timer"
          aria-label="Tempo do ciclo atual"
          className={cn(
            "mt-1 block font-mono font-black leading-none tracking-tighter tabular-nums [font-variant-numeric:tabular-nums]",
            bench ? "text-[clamp(3.5rem,min(20vw,24vh),15rem)]" : "text-[clamp(3rem,16vw,8.5rem)]",
            live.status === "paused" && "text-base-content/55",
          )}
        >
          0:00.00
        </span>

        {config.targetMs != null && (
          <div className={cn("mt-3 w-full max-w-md", bench && "max-w-2xl")}>
            <div className="h-2 overflow-hidden rounded-full bg-base-200" aria-hidden>
              <div ref={goalBar} className="h-full w-0 rounded-full bg-success transition-colors" />
            </div>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/45">Meta {formatDuration(config.targetMs)}</p>
          </div>
        )}

        <div className={cn("mt-3 flex flex-wrap items-baseline justify-center gap-x-5 gap-y-1 font-mono text-sm text-base-content/60", bench && "text-xl sm:text-2xl")}>
          <span>
            Total <span ref={totalRef} className="font-bold tabular-nums text-base-content">0:00</span>
          </span>
          {config.mode === "time" && (
            <span>
              Restante <span ref={remainingRef} className="font-bold tabular-nums text-base-content">{formatClock(config.durationMs, false)}</span>
            </span>
          )}
          {config.mode === "reps" && (
            <span>
              Feitas <b className="tabular-nums text-base-content">{counted}</b>/{config.repetitions}
            </span>
          )}
        </div>
        {config.mode === "time" && (
          <div className={cn("mt-2 h-1 w-full max-w-md overflow-hidden rounded-full bg-base-200", bench && "max-w-2xl")} aria-hidden>
            <div ref={windowBar} className="h-full w-0 bg-primary" />
          </div>
        )}
      </div>

      {/* Indicadores essenciais */}
      <div className={cn("grid grid-cols-3 gap-2 px-4 sm:px-6", bench && "gap-3 px-5 sm:px-8")}>
        <Metric label="Melhor" value={stats.best == null ? "—" : formatDuration(stats.best)} tone={stats.best != null ? "primary" : undefined} size={bench ? "lg" : "md"} />
        <Metric label="Média" value={stats.mean == null ? "—" : formatDuration(stats.mean)} hint={!bench ? "só sucessos" : undefined} size={bench ? "lg" : "md"} />
        <Metric
          label="Sucesso"
          value={stats.successRate == null ? "—" : formatPercent(stats.successRate)}
          hint={!bench && stats.total ? `${stats.successes}/${stats.total}` : undefined}
          size={bench ? "lg" : "md"}
        />
      </div>

      {/* Controles */}
      <div className={cn("space-y-2.5 p-4 sm:p-6", bench && "space-y-3 p-4 sm:p-6")}>
        {live.status === "idle" ? (
          <BigButton tone="primary" size={bench ? "bench" : "xl"} icon={<Play />} kbd="Espaço" className="w-full" onClick={actions.start} disabled={disabled}>
            Iniciar teste
          </BigButton>
        ) : (
          <>
            <div className="grid grid-cols-[2fr_1fr] gap-2.5 sm:gap-3">
              {running ? (
                <BigButton tone="success" size={bench ? "bench" : "xl"} icon={<Check />} kbd="Espaço" onClick={() => actions.register("success")} disabled={disabled}>
                  Registrar ciclo
                </BigButton>
              ) : (
                <BigButton tone="primary" size={bench ? "bench" : "xl"} icon={<Play />} kbd="P" onClick={actions.togglePause} disabled={disabled}>
                  Retomar
                </BigButton>
              )}
              <BigButton tone="error" size={bench ? "bench" : "xl"} icon={<X />} kbd="F" onClick={() => actions.register("failure")} disabled={disabled || !running}>
                Falha
              </BigButton>
            </div>
            <div className={cn("grid gap-2", bench ? "grid-cols-2" : "grid-cols-3")}>
              {running && (
                <BigButton size={bench ? "lg" : "md"} icon={<Pause />} kbd="P" onClick={actions.togglePause} disabled={disabled}>
                  Pausar
                </BigButton>
              )}
              {!bench && (
                <BigButton size="md" icon={<Undo2 />} kbd="Ctrl Z" onClick={actions.undo} disabled={disabled || live.attempts.length === 0}>
                  Desfazer
                </BigButton>
              )}
              <BigButton size={bench ? "lg" : "md"} icon={<Flag />} onClick={actions.finish} disabled={disabled} className={cn(!running && !bench && "col-span-2")}>
                Finalizar
              </BigButton>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/** Barra de progresso atualizada a cada quadro; troca para vermelho ao passar de 100%. */
function useLiveBar(live: LiveSession, running: boolean, ratio: (now: number) => number, base: string) {
  const ref = useRef<HTMLDivElement>(null);
  useFrame(
    (now) => {
      const el = ref.current;
      if (!el) return;
      const r = live.status === "idle" ? 0 : ratio(now);
      el.style.width = `${Math.min(100, Math.max(0, r * 100))}%`;
      const over = r > 1;
      el.classList.toggle("bg-error", over);
      el.classList.toggle(base, !over);
    },
    running,
    [live.clock, live.config, live.status],
  );
  return ref;
}
