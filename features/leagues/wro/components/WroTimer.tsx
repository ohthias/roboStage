"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dices, SkipForward } from "lucide-react";
import { Button, Kbd, cn } from "@robostage/stageui";

import { playSound } from "@/lib/audio";
import { CompletionModal } from "@/features/timers/components/CompletionModal";
import { ConfirmModal } from "@/features/timers/components/ConfirmModal";
import { ControlBar } from "@/features/timers/components/ControlBar";
import { TimerCircle } from "@/features/timers/components/TimerCircle";
import { TimerShell, toggleFullscreen } from "@/features/timers/components/TimerShell";
import { useRunClock } from "@/features/timers/hooks/useRunClock";
import { formatClock } from "../lib/scoring";
import { ROBOSPORTS_MAX, ROBOSPORTS_MIN, WRO_TIMERS, drawMatchSeconds, type WroTimerMode } from "../lib/timers";

export function WroTimer({ mode, backHref }: { mode: WroTimerMode; backHref: string }) {
  const config = WRO_TIMERS[mode];
  const container = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(0);
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // RoboSports: a duração é sorteada antes de cada partida.
  const [drawn, setDrawn] = useState<number | null>(null);
  const autoStart = useRef(false);

  const current = config.phases[phase];
  const seconds = config.random ? (drawn ?? ROBOSPORTS_MAX) : current.seconds;
  const last = phase === config.phases.length - 1;

  const clock = useRunClock(seconds, () => {
    if (last) {
      if (!muted) playSound("end");
      return;
    }
    if (!muted) playSound("go");
    autoStart.current = true;
    setPhase((p) => p + 1);
  });
  const { left, running, started, finished, start, pause, reset } = clock;
  const done = finished && last;

  // Etapa nova: zera o relógio e segue contando.
  useEffect(() => {
    if (!autoStart.current) return;
    autoStart.current = false;
    reset();
    start();
  }, [phase, reset, start]);

  useEffect(() => {
    if (!running || muted) return;
    if (left === 30 || left === 60) playSound("warning");
    else if (left > 0 && left <= 5) playSound("tick");
  }, [left, running, muted]);

  const restart = useCallback(() => {
    autoStart.current = false;
    setPhase(0);
    setDrawn(null);
    reset();
  }, [reset]);

  const waitingDraw = config.random && drawn === null;

  const toggle = useCallback(() => {
    if (done || waitingDraw) return;
    if (running) return pause();
    if (!started && !muted) playSound("go");
    start();
  }, [done, waitingDraw, running, started, muted, pause, start]);

  const skip = () => {
    autoStart.current = running;
    reset();
    setPhase((p) => p + 1);
  };

  const leave = () => {
    window.location.href = backHref;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Com o foco em um botão, o espaço já é o clique dele.
      if (e.code !== "Space" || (e.target as HTMLElement)?.closest("button, input, a, [role=dialog]")) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const ratio = left / seconds;
  const label = done ? "Encerrado" : running ? current.label : started ? "Pausado" : waitingDraw ? "Sorteie a duração" : "Pronto";

  return (
    <TimerShell
      containerRef={container}
      kicker={config.title}
      status={{ tone: done ? "finished" : running ? "running" : started ? "paused" : "idle", label }}
      onBack={() => (running ? setLeaving(true) : leave())}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      onFullscreen={() => toggleFullscreen(container.current)}
    >
      <ConfirmModal isOpen={leaving} onCancel={() => setLeaving(false)} onConfirm={leave} />
      <CompletionModal isOpen={done} title="Tempo encerrado" subTitle={config.done} onReset={restart} onMenu={leave} />

      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 pb-12">
        {config.phases.length > 1 && (
          <ol className="mb-8 flex flex-wrap items-center justify-center gap-2 text-sm font-bold">
            {config.phases.map((p, i) => (
              <li
                key={p.label}
                aria-current={i === phase ? "step" : undefined}
                className={cn(
                  "rounded-tl-md rounded-br-md border px-3 py-1",
                  i === phase ? "stage-shadow-sm border-base-content bg-accent text-accent-content" : "border-base-300 bg-base-100 text-base-content/70",
                )}
              >
                {p.label} · {formatClock(p.seconds)}
              </li>
            ))}
          </ol>
        )}

        <TimerCircle
          totalTime={seconds}
          currentTime={left}
          colorClass={ratio > 0.5 ? "text-success" : ratio > 0.2 ? "text-warning" : "text-error"}
        >
          <span className="stage-display text-6xl leading-none tabular-nums sm:text-7xl">{waitingDraw ? "?:??" : formatClock(left)}</span>
        </TimerCircle>

        {config.random && (
          <Button
            tone="secondary"
            className="mt-8"
            iconLeft={<Dices size={18} aria-hidden />}
            disabled={started && !done}
            onClick={() => {
              reset();
              setDrawn(drawMatchSeconds());
            }}
          >
            {drawn === null ? `Sortear entre ${formatClock(ROBOSPORTS_MIN)} e ${formatClock(ROBOSPORTS_MAX)}` : "Sortear de novo"}
          </Button>
        )}

        <ControlBar
          isRunning={running}
          onToggle={toggle}
          onReset={restart}
          onBack={() => (running ? setLeaving(true) : leave())}
          onFullscreen={() => toggleFullscreen(container.current)}
          isFullscreen
        />

        {!last && (
          <Button tone="ghost" size="sm" className="mt-5" iconLeft={<SkipForward size={16} aria-hidden />} onClick={skip}>
            Ir para {config.phases[phase + 1].label.toLowerCase()}
          </Button>
        )}

        <p className="mt-8 max-w-lg text-center text-sm leading-6 text-base-content/75">{config.note}</p>
        <p className="mt-2 hidden text-sm text-base-content/70 sm:block">
          <Kbd>Espaço</Kbd> inicia e pausa
        </p>
      </section>
    </TimerShell>
  );
}
