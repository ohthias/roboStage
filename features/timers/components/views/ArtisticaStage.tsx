"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Check, Drama, Flag, Hammer, PackageOpen, RotateCcw, Sparkles, Undo2 } from "lucide-react";

import { playSound } from "@/lib/audio";
import { CompletionModal } from "@/features/timers/components/CompletionModal";
import { ConfirmModal } from "@/features/timers/components/ConfirmModal";
import { ControlBar } from "@/features/timers/components/ControlBar";
import { TimerShell, formatTimer, toggleFullscreen } from "@/features/timers/components/TimerShell";
import { Button, Kbd, cn } from "@robostage/stageui";
import {
  ART_COUNTDOWN_MS,
  ART_PHASE_LABEL,
  ART_RESTART_PENALTY,
  ART_SHOW_MAX_MS,
  ART_SHOW_MIN_MS,
  ART_STAGE_MS,
  artisticaReducer,
  artisticaSummary,
  initialArt,
  type ArtPhase,
} from "@/features/timers/lib/artistica";

const sec = (ms: number) => Math.floor(ms / 1000);
const fmt = (ms: number) => formatTimer(sec(ms));

const STEPS: { phase: ArtPhase; label: string; icon: typeof Hammer }[] = [
  { phase: "setup", label: "Montagem", icon: Hammer },
  { phase: "show", label: "Apresentação", icon: Drama },
  { phase: "teardown", label: "Desmontagem", icon: PackageOpen },
];
const ORDER: ArtPhase[] = ["idle", "setup", "countdown", "show", "teardown", "done"];
const stepOf = (p: ArtPhase): ArtPhase => (p === "countdown" ? "show" : p);

interface Props {
  backHref?: string;
}

export function ArtisticaStage({ backHref = "/obr/timers" }: Props) {
  const [state, dispatch] = useReducer(artisticaReducer, undefined, initialArt);
  const [muted, setMuted] = useState(false);
  const [showExit, setShowExit] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevPhase = useRef<ArtPhase>(state.phase);

  const { phase, running, stageMs, showMs, restarts } = state;
  const sum = artisticaSummary(state);
  const stageSec = sec(stageMs);
  const showSec = sec(showMs);
  const countdownN = Math.ceil(state.countdownMs / 1000);

  /* ================= MOTOR ================= */
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => dispatch({ type: "TICK", now: Date.now() }), 200);
    return () => clearInterval(id);
  }, [running]);

  /* ================= SONS ================= */
  useEffect(() => {
    const before = prevPhase.current;
    prevPhase.current = phase;
    if (muted || before === phase) return;
    if (phase === "show") playSound("go");
    if (phase === "done") playSound("end");
  }, [phase, muted]);

  useEffect(() => {
    if (muted || phase !== "countdown") return;
    playSound("tick");
  }, [countdownN, phase, muted]);

  // Marcos: mínimo atingido, 30 s para o máximo, máximo estourado.
  useEffect(() => {
    if (muted || !running || phase !== "show") return;
    if (showSec === sec(ART_SHOW_MIN_MS)) playSound("go");
    if (showSec === sec(ART_SHOW_MAX_MS) - 30) playSound("warning");
    if (showSec === sec(ART_SHOW_MAX_MS)) playSound("end");
  }, [showSec, running, phase, muted]);

  useEffect(() => {
    if (muted || !running) return;
    if (stageSec === sec(ART_STAGE_MS) - 60) playSound("warning");
    if (stageSec === sec(ART_STAGE_MS)) playSound("end");
  }, [stageSec, running, muted]);

  /* ================= AÇÕES ================= */
  const goBack = useCallback(() => {
    window.location.href = backHref;
  }, [backHref]);

  const handleBack = useCallback(() => {
    if (running) setShowExit(true);
    else goBack();
  }, [running, goBack]);

  const reset = useCallback(() => {
    setDismissed(false);
    dispatch({ type: "RESET" });
  }, []);

  /** Ação principal de cada fase (botão grande e Enter). */
  const next = useCallback(() => {
    const now = Date.now();
    if (phase === "idle") dispatch({ type: "CALL", now });
    else if (phase === "setup") dispatch({ type: "START_SHOW", now });
    else if (phase === "countdown" || phase === "show") dispatch({ type: "END_SHOW" });
    else if (phase === "teardown") dispatch({ type: "CLEAN" });
  }, [phase]);

  const handleToggle = useCallback(() => {
    if (phase === "idle") return dispatch({ type: "CALL", now: Date.now() });
    if (phase === "done") return reset();
    dispatch(running ? { type: "PAUSE" } : { type: "RESUME", now: Date.now() });
  }, [phase, running, reset]);

  const handleFullscreen = useCallback(() => toggleFullscreen(containerRef.current), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        handleToggle();
      } else if (e.key === "Enter") {
        e.preventDefault();
        next();
      } else if (e.key.toLowerCase() === "r") {
        dispatch({ type: "RESTART" });
      } else if (e.key.toLowerCase() === "z") {
        dispatch({ type: "UNDO_RESTART" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleToggle, next]);

  const nextLabel: Record<ArtPhase, string> = {
    idle: "Equipe chamada · iniciar palco",
    setup: "3-2-1 · começar apresentação",
    countdown: "Encerrar apresentação",
    show: "Encerrar apresentação",
    teardown: "Palco limpo · parar",
    done: "Encerrado",
  };

  const showPct = Math.min(100, (showMs / ART_SHOW_MAX_MS) * 100);
  const minPct = (ART_SHOW_MIN_MS / ART_SHOW_MAX_MS) * 100;
  const stageLeftSec = sec(Math.max(0, sum.stageLeftMs));
  const showTone = sum.showOver
    ? "text-primary"
    : showMs >= ART_SHOW_MAX_MS - 30_000
      ? "text-warning"
      : showMs >= ART_SHOW_MIN_MS
        ? "text-success"
        : "text-base-content";

  const seg = (ms: number) => `${Math.min(100, (ms / ART_STAGE_MS) * 100)}%`;
  const phaseIdx = ORDER.indexOf(phase);

  return (
    <TimerShell
      containerRef={containerRef}
      kicker="Robótica Artística"
      status={{
        tone: running ? "running" : phase === "done" ? "finished" : phase === "idle" ? "idle" : "paused",
        label: `${ART_PHASE_LABEL[phase]}${!running && phase !== "idle" && phase !== "done" ? " · pausado" : ""}`,
      }}
      onBack={handleBack}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      onFullscreen={handleFullscreen}
      below={
        <div className="relative flex h-1.5 bg-base-300/70" aria-hidden>
          <div className="h-full bg-secondary transition-[width] duration-200" style={{ width: seg(state.setupMs) }} />
          <div className="h-full bg-success transition-[width] duration-200" style={{ width: seg(stageMs - state.setupMs - state.teardownMs) }} />
          <div className="h-full bg-accent transition-[width] duration-200" style={{ width: seg(state.teardownMs) }} />
        </div>
      }
    >
      <ConfirmModal
        isOpen={showExit}
        onCancel={() => setShowExit(false)}
        onConfirm={() => {
          setShowExit(false);
          goBack();
        }}
        message="O tempo de palco está correndo. Se você sair agora, o ensaio será perdido."
      />
      <CompletionModal
        isOpen={phase === "done" && !dismissed}
        title="Palco liberado"
        kicker="Fim do ensaio"
        bannerLabel="Tempo de palco"
        bannerValue={fmt(stageMs)}
        subTitle={
          sum.stageOverMs > 0
            ? `Passou ${fmt(sum.stageOverMs)} dos 7 minutos de palco: a equipe seria penalizada.`
            : `Dentro dos 7 minutos de palco (sobraram ${fmt(sum.stageLeftMs)}).`
        }
        details={[
          { label: "Tempo de palco", value: `${fmt(stageMs)} / 7:00` },
          { label: "Montagem", value: fmt(state.setupMs) },
          {
            label: "Apresentação",
            value: `${fmt(showMs)}${sum.showUnder ? " · abaixo de 1:30" : sum.showOver ? " · acima de 5:00" : " · ok"}`,
          },
          { label: "Desmontagem", value: fmt(state.teardownMs) },
          { label: "Reinícios", value: restarts.length ? `${restarts.length} (−${sum.restartPenalty} pts)` : "0" },
        ]}
        onReset={reset}
        onMenu={goBack}
        onClose={() => setDismissed(true)}
      />

      {/* contagem 3-2-1 em tela */}
      {phase === "countdown" && (
        <div className="pointer-events-none fixed inset-0 z-30 grid place-items-center bg-base-100/70 backdrop-blur-sm" aria-live="assertive">
          <span key={countdownN} className="stage-display animate-pop text-[12rem] leading-none text-primary sm:text-[16rem]">
            {Math.max(1, countdownN)}
          </span>
        </div>
      )}

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-10 pt-2 sm:px-6 lg:flex-row lg:items-start lg:gap-12 lg:pt-8">
        {/* ===== RELÓGIOS ===== */}
        <section className="flex flex-1 flex-col items-center">
          <ol className="mb-6 flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em]">
            {STEPS.map(({ phase: p, label, icon: Icon }, i) => {
              const on = stepOf(phase) === p;
              const done = phaseIdx > ORDER.indexOf(p) && !on;
              return (
                <li key={p} className="flex items-center gap-2">
                  {i > 0 && <span className="text-base-content/30">→</span>}
                  <span
                    className={cn(
                      "flex items-center gap-1.5 rounded-tl-md rounded-br-md border px-3 py-1",
                      on
                        ? "stage-shadow-sm border-base-content bg-secondary text-secondary-content"
                        : done
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-base-300 bg-base-100 text-base-content/50",
                    )}
                  >
                    {done ? <Check size={12} strokeWidth={3} /> : <Icon size={12} />} {label}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Apresentação */}
          <div className="stage-ink stage-shadow-lg w-full max-w-xl rounded-tl-[2rem] rounded-br-[2rem] rounded-tr-lg rounded-bl-lg bg-base-100 px-6 pb-6 pt-6">
            <div className="flex items-baseline justify-between">
              <p className="stage-kicker text-base-content/50">/ Apresentação · 1:30 a 5:00</p>
              {restarts.length > 0 && (
                <span className="font-mono text-[11px] font-bold text-primary">
                  {restarts.length} reinício(s) · −{sum.restartPenalty} pts
                </span>
              )}
            </div>
            <div className={cn("stage-display mt-2 text-center text-[5.5rem] leading-none tabular-nums transition-colors sm:text-9xl", showTone)} aria-live="off">
              {fmt(showMs)}
            </div>
            <p className="mt-2 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-base-content/50">
              {phase === "idle" || phase === "setup"
                ? "começa depois do 3-2-1"
                : sum.showOver
                  ? `passou ${fmt(showMs - ART_SHOW_MAX_MS)} do máximo`
                  : showMs < ART_SHOW_MIN_MS
                    ? `faltam ${fmt(ART_SHOW_MIN_MS - showMs)} para o mínimo`
                    : `restam ${fmt(ART_SHOW_MAX_MS - showMs)} até o máximo`}
            </p>

            {/* trilha 0 → 5:00 com a faixa válida a partir de 1:30 */}
            <div className="relative mt-6">
              <div className="relative h-3 overflow-hidden rounded-full border border-base-content/15 bg-base-200">
                <div className="absolute inset-y-0 bg-success/15" style={{ left: `${minPct}%`, right: 0 }} aria-hidden />
                <div
                  className={cn("relative h-full rounded-full transition-[width] duration-200", sum.showOver ? "bg-primary" : showMs >= ART_SHOW_MIN_MS ? "bg-success" : "bg-base-content")}
                  style={{ width: `${showPct}%` }}
                />
                {restarts.map((at, i) => (
                  <span key={i} className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${Math.min(100, (at / ART_SHOW_MAX_MS) * 100)}%` }} aria-hidden />
                ))}
              </div>
              <div className="relative mt-1.5 h-4 font-mono text-[10px] text-base-content/45">
                <span className="absolute left-0">0:00</span>
                <span className="absolute -translate-x-1/2" style={{ left: `${minPct}%` }}>
                  1:30 mín.
                </span>
                <span className="absolute right-0">5:00 máx.</span>
              </div>
            </div>
          </div>

          <ControlBar isRunning={running} onToggle={handleToggle} onReset={reset} onBack={handleBack} onFullscreen={handleFullscreen} isFullscreen />

          <div className="mt-6 flex w-full max-w-xl flex-col gap-3 sm:flex-row">
            <Button
              tone={phase === "show" || phase === "countdown" ? "ink" : "primary"}
              size="lg"
              className="flex-1"
              iconLeft={phase === "setup" ? <Sparkles size={20} /> : phase === "teardown" ? <Check size={20} /> : <Flag size={20} />}
              onClick={next}
              disabled={phase === "done"}
            >
              {nextLabel[phase]}
            </Button>
            {(phase === "show" || phase === "countdown") && (
              <Button tone="outline" size="lg" iconLeft={<RotateCcw size={20} />} onClick={() => dispatch({ type: "RESTART" })} disabled={phase !== "show"}>
                Reinício (−{ART_RESTART_PENALTY})
              </Button>
            )}
          </div>
        </section>

        {/* ===== PALCO ===== */}
        <aside className="w-full shrink-0 space-y-5 lg:w-[340px]">
          <div className="stage-ink stage-shadow rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg bg-base-100 p-5">
            <p className="stage-kicker text-base-content/50">/ Tempo de palco · 7:00</p>
            <div className="stage-night mt-3 rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm px-4 py-4 text-white">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-60">
                {sum.stageOverMs > 0 ? "Passou do limite" : "Restante"}
              </p>
              <p className={cn("stage-display text-5xl leading-tight tabular-nums", sum.stageOverMs > 0 ? "text-primary" : stageLeftSec <= 60 && phase !== "idle" ? "text-warning" : "")}>
                {sum.stageOverMs > 0 ? `+${fmt(sum.stageOverMs)}` : formatTimer(stageLeftSec)}
              </p>
              <p className="mt-1 font-mono text-[11px] opacity-60">usado {fmt(stageMs)}</p>
            </div>

            <dl className="mt-4 divide-y divide-dashed divide-base-300 text-sm">
              {[
                { label: "Montagem", value: fmt(state.setupMs), dot: "bg-secondary" },
                { label: "3-2-1 e apresentação", value: fmt(stageMs - state.setupMs - state.teardownMs), dot: "bg-success" },
                { label: "Desmontagem", value: fmt(state.teardownMs), dot: "bg-accent" },
              ].map((r) => (
                <div key={r.label} className="flex items-center justify-between py-1.5">
                  <dt className="flex items-center gap-2 text-base-content/65">
                    <span className={cn("size-2 rounded-full", r.dot)} aria-hidden /> {r.label}
                  </dt>
                  <dd className="font-mono font-bold tabular-nums">{r.value}</dd>
                </div>
              ))}
            </dl>

            {restarts.length > 0 && (
              <div className="mt-4">
                <p className="stage-kicker mb-2 text-base-content/50">/ Reinícios</p>
                <ul className="max-h-32 space-y-1 overflow-y-auto text-sm">
                  {restarts.map((at, i) => (
                    <li key={i} className="flex items-center justify-between rounded-md border border-base-300 bg-base-200/60 px-3 py-1.5">
                      <span>#{i + 1}</span>
                      <span className="font-mono tabular-nums text-base-content/60">em {fmt(at)} · −{ART_RESTART_PENALTY} pts</span>
                    </li>
                  ))}
                </ul>
                <Button tone="ghost" size="sm" className="mt-2 w-full" iconLeft={<Undo2 size={16} />} onClick={() => dispatch({ type: "UNDO_RESTART" })}>
                  Desfazer último reinício
                </Button>
              </div>
            )}
          </div>

          <div className="rounded-tl-[1.25rem] rounded-br-[1.25rem] border border-base-300 bg-base-100 p-4 text-[13px] leading-relaxed text-base-content/70">
            <p className="stage-kicker mb-2 text-base-content/50">/ Regras usadas</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>7 min no palco, do chamado da equipe até o palco limpo.</li>
              <li>Apresentação de 1:30 a 5:00, contando os reinícios.</li>
              <li>Cada reinício por responsabilidade da equipe: −{ART_RESTART_PENALTY} pontos.</li>
              <li>Início indicado com a contagem 3-2-1 ({ART_COUNTDOWN_MS / 1000} s).</li>
            </ul>
            <p className="mt-2 text-[11px] text-base-content/45">Manual Nacional · Robótica Artística · v1.2 (set/2025).</p>
            <p className="mt-3 text-[11px] text-base-content/40 [&_kbd]:text-base-content">
              <Kbd>Enter</Kbd> próxima etapa · <Kbd>Espaço</Kbd> pausar · <Kbd>R</Kbd> reinício · <Kbd>Z</Kbd> desfazer
            </p>
          </div>
        </aside>
      </div>
    </TimerShell>
  );
}
