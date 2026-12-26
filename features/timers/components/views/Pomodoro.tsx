"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Brain, Coffee, SkipForward, Sofa } from "lucide-react";

import { playSound } from "@/lib/audio";
import { ConfirmModal } from "@/features/timers/components/ConfirmModal";
import { ControlBar } from "@/features/timers/components/ControlBar";
import { TimerCircle } from "@/features/timers/components/TimerCircle";
import { TimerShell, formatTimer, toggleFullscreen } from "@/features/timers/components/TimerShell";
import { Button, Kbd, cn } from "@robostage/stageui";
import {
  PHASE_LABEL,
  POMO_PRESETS,
  getPreset,
  initialPomo,
  phaseMs,
  pomodoroReducer,
  type PomoPhase,
} from "@/features/timers/lib/pomodoro";
import { ToolToggle } from "@/components/kit";

const PREFS_KEY = "robostage:pomodoro:v1";

const PHASE_ICON: Record<PomoPhase, typeof Brain> = { focus: Brain, short: Coffee, long: Sofa };
const PHASE_CHIP: Record<PomoPhase, string> = {
  focus: "bg-primary text-primary-content",
  short: "bg-success text-success-content",
  long: "bg-info text-info-content",
};
const PHASE_RING: Record<PomoPhase, string> = { focus: "text-primary", short: "text-success", long: "text-info" };
const PHASE_HINT: Record<PomoPhase, string> = {
  focus: "Uma tarefa só. Celular longe.",
  short: "Levante, beba água, olhe longe.",
  long: "Pausa de verdade: saia da bancada.",
};

interface Props {
  backHref?: string;
}

export function Pomodoro({ backHref = "/obr/timers" }: Props) {
  const [state, dispatch] = useReducer(pomodoroReducer, undefined, () => initialPomo());
  const [muted, setMuted] = useState(false);
  const [task, setTask] = useState("");
  const [showExit, setShowExit] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevTransitions = useRef(state.transitions);
  const loaded = useRef(false);

  const preset = getPreset(state.presetId);
  const total = phaseMs(preset, state.phase);
  const seconds = Math.ceil(state.remainingMs / 1000);

  /* ================= PREFERÊNCIAS ================= */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw) as { presetId?: string; autoStart?: boolean };
        if (p.presetId) dispatch({ type: "SET_PRESET", id: p.presetId });
        if (typeof p.autoStart === "boolean") dispatch({ type: "SET_AUTO", value: p.autoStart });
      }
    } catch {
      /* sem preferências salvas */
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ presetId: state.presetId, autoStart: state.autoStart }));
    } catch {
      /* ignora */
    }
  }, [state.presetId, state.autoStart]);

  /* ================= MOTOR ================= */
  useEffect(() => {
    if (!state.running) return;
    const id = window.setInterval(() => dispatch({ type: "TICK", now: Date.now() }), 250);
    return () => clearInterval(id);
  }, [state.running]);

  /* ================= SONS E TÍTULO ================= */
  useEffect(() => {
    if (prevTransitions.current === state.transitions) return;
    prevTransitions.current = state.transitions;
    if (muted) return;
    playSound(state.phase === "focus" ? "go" : "end");
  }, [state.transitions, state.phase, muted]);

  useEffect(() => {
    if (muted || !state.running) return;
    if (seconds <= 3 && seconds > 0) playSound("tick");
  }, [seconds, state.running, muted]);

  useEffect(() => {
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, []);

  useEffect(() => {
    document.title = `${formatTimer(seconds)} · ${PHASE_LABEL[state.phase]} | RoboStage`;
  }, [seconds, state.phase]);

  /* ================= AÇÕES ================= */
  const goBack = useCallback(() => {
    window.location.href = backHref;
  }, [backHref]);

  const handleBack = useCallback(() => {
    if (state.running) setShowExit(true);
    else goBack();
  }, [state.running, goBack]);

  const handleToggle = useCallback(() => {
    dispatch(state.running ? { type: "PAUSE" } : { type: "START", now: Date.now() });
  }, [state.running]);

  const handleFullscreen = useCallback(() => toggleFullscreen(containerRef.current), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        handleToggle();
      } else if (e.key.toLowerCase() === "s") {
        dispatch({ type: "SKIP", now: Date.now() });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleToggle]);

  const inSet = state.completed % preset.every;
  const dotsDone = state.phase === "long" && state.completed > 0 ? preset.every : inSet;
  const focusMinutes = Math.floor(state.focusMs / 60_000);
  const PhaseIcon = PHASE_ICON[state.phase];
  const touched = state.remainingMs !== total;

  return (
    <TimerShell
      containerRef={containerRef}
      kicker="Pomodoro"
      status={{
        tone: state.running ? "running" : touched ? "paused" : "idle",
        label: `${PHASE_LABEL[state.phase]}${!state.running && touched ? " · pausado" : ""}`,
      }}
      onBack={handleBack}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      onFullscreen={handleFullscreen}
    >
      <ConfirmModal
        isOpen={showExit}
        onCancel={() => setShowExit(false)}
        onConfirm={() => {
          setShowExit(false);
          goBack();
        }}
        message="O pomodoro está rodando. Se você sair agora, o ciclo atual será perdido."
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-10 sm:px-6 lg:flex-row lg:items-center lg:gap-12">
        {/* ===== RELÓGIO ===== */}
        <section className="flex flex-1 flex-col items-center justify-center py-4">
          <div role="radiogroup" aria-label="Fase" className="mb-8 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">
            {(Object.keys(PHASE_LABEL) as PomoPhase[]).map((p) => {
              const Icon = PHASE_ICON[p];
              const on = state.phase === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => dispatch({ type: "SET_PHASE", phase: p })}
                  className={cn(
                    "flex items-center gap-1.5 rounded-tl-md rounded-br-md border px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                    on ? cn("stage-shadow-sm border-base-content", PHASE_CHIP[p]) : "border-base-300 bg-base-100 text-base-content/50 hover:text-base-content",
                  )}
                >
                  <Icon size={12} /> {PHASE_LABEL[p]} · {preset[p]}min
                </button>
              );
            })}
          </div>

          <TimerCircle totalTime={total} currentTime={state.remainingMs} colorClass={PHASE_RING[state.phase]}>
            <div className="flex flex-col items-center">
              <PhaseIcon size={22} className={cn("mb-2", PHASE_RING[state.phase])} aria-hidden />
              <span className="stage-display text-6xl leading-none tabular-nums text-base-content sm:text-7xl">
                {formatTimer(seconds)}
              </span>
              <span className="mt-2 max-w-[13rem] text-center font-mono text-[11px] uppercase tracking-[0.14em] text-base-content/45">
                {PHASE_HINT[state.phase]}
              </span>
            </div>
          </TimerCircle>

          <div className="w-full max-w-md">
            <ControlBar
              isRunning={state.running}
              onToggle={handleToggle}
              onReset={() => dispatch({ type: "RESTART_PHASE" })}
              onBack={handleBack}
              onFullscreen={handleFullscreen}
              isFullscreen
            />
          </div>

          <Button tone="ghost" size="sm" className="mt-4" iconLeft={<SkipForward size={16} />} onClick={() => dispatch({ type: "SKIP", now: Date.now() })}>
            {state.phase === "focus" ? "Pular para a pausa" : "Pular para o foco"}
          </Button>
        </section>

        {/* ===== PAINEL ===== */}
        <aside className="w-full shrink-0 space-y-5 lg:w-[340px]">
          <div className="stage-ink stage-shadow rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg bg-base-100 p-5">
            <label className="block">
              <span className="stage-kicker text-base-content/50">/ Foco deste bloco</span>
              <input
                value={task}
                onChange={(e) => setTask(e.target.value)}
                maxLength={80}
                placeholder="Ex.: calibrar o sensor de cor"
                className="mt-2 w-full rounded-tl-lg rounded-br-lg border-2 border-base-content/15 bg-base-200/60 px-3 py-2 text-sm font-semibold placeholder:font-normal placeholder:text-base-content/40 focus:border-primary focus:outline-none"
              />
            </label>

            <p className="stage-kicker mb-2 mt-5 text-base-content/50">/ Ciclo até a pausa longa</p>
            <div className="flex items-center gap-2" aria-label={`${dotsDone} de ${preset.every} focos do ciclo`}>
              {Array.from({ length: preset.every }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "grid size-9 place-items-center rounded-tl-lg rounded-br-lg border-2 font-mono text-xs font-bold",
                    i < dotsDone
                      ? "border-base-content bg-primary text-primary-content"
                      : i === inSet && state.phase === "focus"
                        ? "border-primary border-dashed text-primary"
                        : "border-base-300 text-base-content/35",
                  )}
                >
                  {i + 1}
                </span>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="stage-night rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm px-4 py-3 text-white">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-60">Focos</p>
                <p className="stage-display text-3xl leading-tight tabular-nums">{state.completed}</p>
              </div>
              <div className="stage-night rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm px-4 py-3 text-white">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-60">Min. de foco</p>
                <p className="stage-display text-3xl leading-tight tabular-nums">{focusMinutes}</p>
              </div>
            </div>
          </div>

          <div className="rounded-tl-[1.25rem] rounded-br-[1.25rem] border border-base-300 bg-base-100 p-4">
            <p className="stage-kicker mb-3 text-base-content/50">/ Ritmo</p>
            <div role="radiogroup" aria-label="Ritmo" className="grid gap-2">
              {POMO_PRESETS.map((p) => {
                const on = p.id === state.presetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => dispatch({ type: "SET_PRESET", id: p.id })}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-tl-lg rounded-br-lg border px-3 py-2 text-left transition-[transform,box-shadow,background-color] focus-visible:outline-2 focus-visible:outline-primary",
                      on ? "stage-shadow-sm -translate-y-0.5 border-base-content bg-accent text-accent-content" : "border-base-300 hover:bg-base-200/60",
                    )}
                  >
                    <span className="text-sm font-black">{p.label}</span>
                    <span className={cn("font-mono text-[11px]", on ? "opacity-80" : "text-base-content/55")}>{p.hint}</span>
                  </button>
                );
              })}
            </div>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 text-sm">
              <span className="text-base-content/75">Começar a próxima fase sozinho</span>
              <ToolToggle
                size="sm"
                checked={state.autoStart}
                onChange={(e) => dispatch({ type: "SET_AUTO", value: e.target.checked })}
              />
            </label>
            <p className="mt-4 text-[11px] leading-relaxed text-base-content/40 [&_kbd]:text-base-content">
              Atalhos: <Kbd>Espaço</Kbd> iniciar/pausar · <Kbd>S</Kbd> pular fase. Trocar o ritmo reinicia o bloco atual.
            </p>
          </div>
        </aside>
      </div>
    </TimerShell>
  );
}
