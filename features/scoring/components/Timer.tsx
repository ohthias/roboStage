"use client";

import { useEffect, useRef, useState } from "react";
import { Trash } from "lucide-react";
import { ToolButton } from "@robostage/stageui";
import { TimerBar } from "./TimerBar";

interface TimerProps {
  duration?: number;
  showResetScore?: boolean;
  className?: string;
  startSound?: string;
  endSound?: string;
  onStart?: () => void;
  onPause?: () => void;
  onReset?: () => void;
  onFinish?: () => void;
  onResetScore?: () => void;
  /** Conteúdo extra à direita do relógio (ex.: placar). */
  aside?: React.ReactNode;
}

export default function Timer({
  duration = 150,
  showResetScore = false,
  className = "",
  startSound,
  endSound,
  onStart,
  onPause,
  onReset,
  onFinish,
  onResetScore,
  aside,
}: TimerProps) {
  const [timeLeft, setTimeLeft] = useState(duration);
  const [timerRunning, setTimerRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startAudio = useRef<HTMLAudioElement | null>(null);
  const endAudio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (startSound) {
      startAudio.current = new Audio(startSound);
    }
    if (endSound) {
      endAudio.current = new Audio(endSound);
    }
  }, [startSound, endSound]);

  useEffect(() => {
    setTimeLeft(duration);
    setTimerRunning(false);
    setHasStarted(false);
  }, [duration]);

  useEffect(() => {
    if (timerRunning && timeLeft > 0) {
      timerRef.current = setTimeout(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setTimerRunning(false);
      endAudio.current?.play();
      onFinish?.();
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [timerRunning, timeLeft, onFinish]);

  const startTimer = () => {
    if (timeLeft === 0) {
      setTimeLeft(duration);
      setHasStarted(false);
    }

    if (!timerRunning) {
      setTimerRunning(true);

      if (!hasStarted) {
        startAudio.current?.play();
        setHasStarted(true);
      }

      onStart?.();
    }
  };

  const pauseTimer = () => {
    setTimerRunning(false);
    onPause?.();
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimeLeft(duration);
    setHasStarted(false);
    onReset?.();
  };

  return (
    <TimerBar
      timeLeft={timeLeft}
      duration={duration}
      status={timerRunning ? "EM JOGO" : timeLeft === 0 ? "FIM" : hasStarted ? "PAUSADO" : "PRONTO"}
      running={timerRunning}
      started={hasStarted}
      onStart={startTimer}
      onPause={pauseTimer}
      onReset={resetTimer}
      aside={aside}
      className={className}
      actions={
        showResetScore && (
          <>
            <span aria-hidden className="mx-1 hidden h-6 w-px bg-base-300 sm:block" />
            <ToolButton size="md" variant="danger" icon={<Trash />} onClick={onResetScore}>
              <span className="hidden sm:inline">Zerar pontos</span>
            </ToolButton>
          </>
        )
      }
    />
  );
}
