import type { ReactNode } from "react";
import { Pause, Play, TimerReset } from "lucide-react";
import { IconButton, ToolButton, cn } from "@robostage/stageui";

type Tone = "primary" | "warning" | "error";

/** A barra do cronômetro, grudada no topo. Só desenha: quem conta o tempo é quem usa. */
export function TimerBar({ timeLeft, duration, clock, status, tone, running, started, finished, onStart, onPause, onReset, aside, actions, className }: {
  timeLeft: number;
  duration: number;
  /** Texto do relógio, quando ele não é o tempo que falta (o da FRC conta por período). */
  clock?: string;
  status: string;
  tone?: Tone;
  running: boolean;
  started: boolean;
  /** Impede reiniciar pelo botão principal. */
  finished?: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  /** Conteúdo extra à direita do relógio (ex.: placar). */
  aside?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const progress = (timeLeft / duration) * 100;
  const color = tone ?? (timeLeft <= 10 ? "error" : timeLeft <= 30 ? "warning" : "primary");
  const text = clock ?? `${String(Math.floor(timeLeft / 60)).padStart(2, "0")}:${String(timeLeft % 60).padStart(2, "0")}`;

  return (
    <section
      aria-label="Cronômetro da partida"
      className={cn(
        "stage-paper sticky top-[calc(var(--stage-nav-h)+1rem)] z-20 mx-auto w-full overflow-hidden rounded-tl-[1.25rem] rounded-br-[1.25rem] border border-base-300 bg-base-100/95 backdrop-blur",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap sm:px-5">
        <div className="flex items-baseline gap-3">
          <span
            role="timer"
            aria-live="off"
            className={cn(
              "stage-display text-4xl tabular-nums sm:text-5xl",
              color === "error" && "text-error",
              color === "warning" && "text-[color-mix(in_oklab,var(--color-warning)_70%,var(--color-base-content))]",
            )}
          >
            {text}
          </span>
          <span className="stage-kicker hidden text-base-content/45 sm:inline">/ {status}</span>
        </div>

        {aside && <div className="order-last flex w-full justify-center sm:order-none sm:ml-auto sm:w-auto">{aside}</div>}

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          {running ? (
            <ToolButton size="md" variant="secondary" icon={<Pause />} onClick={onPause}>
              Pausar
            </ToolButton>
          ) : (
            <ToolButton size="md" variant="primary" icon={<Play />} onClick={onStart} disabled={finished}>
              {started && timeLeft > 0 ? "Continuar" : "Iniciar"}
            </ToolButton>
          )}
          <IconButton label="Reiniciar tempo" icon={<TimerReset />} size="md" variant="outline" onClick={onReset} />
          {actions}
        </div>
      </div>

      <div className="h-1.5 bg-base-200">
        <div
          className={cn(
            "h-full transition-[width] duration-1000 ease-linear",
            color === "error" ? "bg-error" : color === "warning" ? "bg-warning" : "bg-primary",
          )}
          style={{ width: `${progress}%` }}
          role="progressbar"
          aria-label="Tempo restante"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </section>
  );
}
