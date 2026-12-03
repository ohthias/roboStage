"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, TimerReset } from "lucide-react";
import { Panel, ToolButton, cn } from "@/components/stage";

interface InterviewTimerProps {
  /** Duração em minutos (a entrevista tem até 10). */
  minutes: number;
}

function fmt(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Cronômetro regressivo para ensaiar a entrevista com o tempo real. */
export default function InterviewTimer({ minutes }: InterviewTimerProps) {
  const total = minutes * 60;
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const endAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    endAt.current = Date.now() + left * 1000;
    const id = window.setInterval(() => {
      const next = Math.round(((endAt.current ?? Date.now()) - Date.now()) / 1000);
      if (next <= 0) {
        setLeft(0);
        setRunning(false);
      } else {
        setLeft(next);
      }
    }, 250);
    return () => window.clearInterval(id);
    // `left` só é lido ao iniciar: o relógio segue o horário de término.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const done = left === 0;
  const lastTwo = !done && left <= 120;
  const pct = ((total - left) / total) * 100;

  return (
    <Panel title="Ensaio cronometrado" icon={<TimerReset />} className="no-print">
      <div className="flex items-center gap-3">
        <p
          aria-live={done ? "assertive" : "off"}
          className={cn(
            "stage-display min-w-[5.5rem] text-4xl tabular-nums leading-none",
            done ? "text-primary" : lastTwo ? "text-warning" : "text-base-content",
          )}
        >
          {done ? "Tempo!" : fmt(left)}
        </p>
        <div className="ml-auto flex gap-1.5">
          <ToolButton
            variant="primary"
            icon={running ? <Pause /> : <Play />}
            onClick={() => (done ? (setLeft(total), setRunning(true)) : setRunning((r) => !r))}
          >
            {running ? "Pausar" : left === total || done ? "Iniciar" : "Seguir"}
          </ToolButton>
          <ToolButton
            variant="ghost"
            icon={<RotateCcw />}
            aria-label="Zerar cronômetro"
            onClick={() => {
              setRunning(false);
              setLeft(total);
            }}
          />
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-base-200" aria-hidden="true">
        <div
          className={cn("h-full transition-[width] duration-300", done ? "bg-primary" : lastTwo ? "bg-warning" : "bg-secondary")}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-base-content/60">
        A entrevista dura até {minutes} minutos. Reservem tempo para as perguntas dos juízes.
      </p>
    </Panel>
  );
}
