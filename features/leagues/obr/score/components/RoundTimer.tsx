"use client";

import {
  Bell,
  BellOff,
  MinusCircle,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  TimerReset,
  Trash,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { IconButton, ToolButton, cn } from "@robostage/stageui";
import {
  ROUND_PHASE_LABEL,
  formatClock,
  useObrRoundTimer,
  type RoundPhase,
} from "@/features/leagues/obr/score/lib/roundTimer";

type Timer = ReturnType<typeof useObrRoundTimer>;

interface RoundTimerProps {
  timer: Timer;
  falhas: number;
  onFalha: () => void;
  onResetScore: () => void;
  className?: string;
}

const PHASE_CHIP: Record<RoundPhase, string> = {
  idle: "border-base-300 bg-base-100 text-base-content/60",
  calibration: "border-transparent bg-info text-info-content",
  round: "border-transparent bg-primary text-primary-content",
  finished: "border-transparent bg-base-content text-base-100",
};

const PHASE_DOT: Record<RoundPhase, string> = {
  idle: "bg-base-content/30",
  calibration: "bg-info-content",
  round: "bg-primary-content",
  finished: "bg-accent",
};

/**
 * Barra fixa do cronômetro do round (Pontuador OBR e LabTest · Competitivo).
 * Mesmo desenho do Timer do Pontuador FLL: relógio `stage-display`,
 * selo da fase em canto recortado, botões do kit ferramenta e barra de progresso.
 */
export default function RoundTimer({ timer, falhas, onFalha, onResetScore, className }: RoundTimerProps) {
  const { state, dispatch, total, penalty, toggle } = timer;
  const { phase, timeLeft, isRunning, giveUps, muted, elapsed, etapa } = state;
  const single = etapa === "nacional";

  const ratio = total > 0 ? timeLeft / total : 0;
  const inRound = phase === "round";
  const paused = !isRunning && (phase === "calibration" || phase === "round");

  const clockTone =
    phase === "finished" || (inRound && timeLeft <= 10)
      ? "text-error"
      : inRound && timeLeft <= 30
        ? "text-[color-mix(in_oklab,var(--color-warning)_70%,var(--color-base-content))]"
        : phase === "calibration"
          ? "text-info"
          : "";

  const barColor =
    phase === "calibration"
      ? "bg-info"
      : phase === "finished" || timeLeft <= 10
        ? "bg-error"
        : timeLeft <= 30
          ? "bg-warning"
          : "bg-primary";

  const mainLabel = phase === "idle" ? (single ? "Começar" : "Calibrar") : phase === "finished" ? "Novo round" : isRunning ? "Pausar" : "Retomar";
  const mainIcon = isRunning ? <Pause /> : phase === "finished" ? <RotateCcw /> : <Play />;

  return (
    <section
      aria-label="Cronômetro do round"
      className={cn(
        "stage-paper sticky top-[calc(var(--stage-nav-h)+1rem)] z-30 mx-auto w-full overflow-hidden rounded-tl-[1.25rem] rounded-br-[1.25rem] border border-base-300 bg-base-100/95 backdrop-blur",
        className,
      )}
    >
      <div className="flex flex-col gap-3 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        {/* ===== RELÓGIO ===== */}
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-tl-lg rounded-br-lg border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em]",
              PHASE_CHIP[phase],
            )}
          >
            <span aria-hidden className={cn("size-1.5 rounded-full", PHASE_DOT[phase], isRunning && "animate-pulse")} />
            {ROUND_PHASE_LABEL[phase]}
            {paused && " · pausa"}
          </span>

          <span role="timer" aria-live="off" className={cn("stage-display text-4xl tabular-nums sm:text-5xl", clockTone)}>
            {formatClock(timeLeft)}
          </span>

          <dl className="hidden min-w-0 flex-col text-[11px] leading-tight text-base-content/55 sm:flex">
            <div className="flex gap-1">
              <dt>Corrido</dt>
              <dd className="font-mono font-semibold text-base-content/80">{formatClock(elapsed)}</dd>
            </div>
            {giveUps.length > 0 && (
              <div className="flex gap-1 text-error">
                <dt>{giveUps.length === 1 ? "1 desistência" : `${giveUps.length} desistências`}</dt>
                <dd className="font-mono font-semibold">−{formatClock(penalty)}</dd>
              </div>
            )}
          </dl>

          <IconButton
            label={muted ? "Ativar som" : "Silenciar"}
            icon={muted ? <BellOff /> : <Bell />}
            onClick={() => dispatch({ type: "TOGGLE_MUTE" })}
            className="ml-auto lg:ml-0"
          />
        </div>

        {/* ===== CONTROLES ===== */}
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton size="md" variant={isRunning ? "secondary" : "primary"} icon={mainIcon} onClick={toggle}>
            {mainLabel}
          </ToolButton>

          {!single && (phase === "idle" || phase === "calibration") && (
            <ToolButton size="md" icon={<SkipForward />} onClick={() => dispatch({ type: "SKIP_CALIBRATION" })}>
              {phase === "idle" ? "Round direto" : "Iniciar round"}
            </ToolButton>
          )}

          {!single && (inRound || phase === "finished") && (
            <span className="inline-flex items-center">
              <ToolButton
                size="md"
                variant="danger"
                icon={<MinusCircle />}
                onClick={() => dispatch({ type: "GIVE_UP" })}
                disabled={!inRound}
                title="Desistência de checkpoint: retira 1 min do round"
                className="rounded-r-none"
              >
                Desistência <span className="font-mono text-xs">−1:00</span>
              </ToolButton>
              <IconButton
                size="md"
                variant="outline"
                label="Desfazer a última desistência (+1 min)"
                icon={<Undo2 />}
                onClick={() => dispatch({ type: "UNDO_GIVE_UP" })}
                disabled={giveUps.length === 0}
                className="-ml-px rounded-l-none"
              />
            </span>
          )}

          <ToolButton
            size="md"
            icon={<TriangleAlert />}
            onClick={onFalha}
            disabled={!inRound}
            title="Soma 1 falha de progresso na pontuação"
            className="text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]"
          >
            Falha
            <span className="grid min-w-5 place-items-center rounded bg-warning/20 px-1 font-mono text-xs tabular-nums">{falhas}</span>
          </ToolButton>

          {inRound && (
            <ToolButton size="md" variant="ghost" icon={<Square />} onClick={() => dispatch({ type: "FINISH" })} title="Encerrar o round agora (ex.: o robô chegou)">
              Encerrar
            </ToolButton>
          )}

          <span aria-hidden className="mx-1 hidden h-6 w-px bg-base-300 sm:block" />

          <IconButton size="md" variant="outline" label="Zerar cronômetro" icon={<TimerReset />} onClick={() => dispatch({ type: "RESET" })} />
          <IconButton size="md" variant="danger" label="Zerar pontuação" icon={<Trash />} onClick={onResetScore} />
        </div>
      </div>

      {/* barra de progresso */}
      <div className="h-1.5 bg-base-200">
        <div
          className={cn("h-full transition-[width] duration-1000 ease-linear", barColor)}
          style={{ width: `${(phase === "idle" ? 1 : ratio) * 100}%` }}
          role="progressbar"
          aria-label="Tempo restante da fase"
          aria-valuenow={Math.round(ratio * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </section>
  );
}
