'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize, MoreVertical, Pause, RotateCcw, Type } from 'lucide-react';
import { THEMES } from '@/features/timers/lib/themes';
import { toolButton, toolMenuPanel } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";

const TOTAL_SECONDS = 2 * 60 + 30; // 2min30sQ
const DEFAULT_WORD = 'LEGO!';

type Status = 'idle' | 'intro' | 'running' | 'paused' | 'finished';
type ThemeKey = keyof typeof THEMES;

function formatTime(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function RobotGame() {
  const [status, setStatus] = useState<Status>('idle');
  const [timeLeft, setTimeLeft] = useState(TOTAL_SECONDS);
  const [word, setWord] = useState(DEFAULT_WORD);
  const [wordInput, setWordInput] = useState(DEFAULT_WORD);
  const [introStep, setIntroStep] = useState('3');
  const [themeKey, setThemeKey] = useState<ThemeKey>('bioglow');

  const containerRef = useRef<HTMLElement>(null);
  const modalRef = useRef<HTMLDialogElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const introTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearAllTimers = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    introTimeoutsRef.current.forEach(clearTimeout);
    introTimeoutsRef.current = [];
    intervalRef.current = null;
  }, []);

  const startMainTimer = useCallback(() => {
    intervalRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setStatus('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const startIntro = useCallback(() => {
    setStatus('intro');
    setIntroStep('3');
    const sequence = ['3', '2', '1', word];

    sequence.forEach((step, i) => {
      const t = setTimeout(() => {
        setIntroStep(step);
        if (i === sequence.length - 1) {
          const t2 = setTimeout(() => {
            setStatus('running');
            startMainTimer();
          }, 800);
          introTimeoutsRef.current.push(t2);
        }
      }, i * 800);
      introTimeoutsRef.current.push(t);
    });
  }, [word, startMainTimer]);

  const handleScreenClick = () => {
    if (status === 'idle' || status === 'finished') {
      clearAllTimers();
      setTimeLeft(TOTAL_SECONDS);
      startIntro();
    } else if (status === 'running') {
      if (intervalRef.current) clearInterval(intervalRef.current);
      setStatus('paused');
    } else if (status === 'paused') {
      setStatus('running');
      startMainTimer();
    }
    // durante 'intro' o clique é ignorado
  };

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearAllTimers();
    setStatus('idle');
    setTimeLeft(TOTAL_SECONDS);
  };

  const handleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const openWordModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    setWordInput(word);
    modalRef.current?.showModal();
  };

  const saveWord = (e: React.MouseEvent) => {
    e.stopPropagation();
    const trimmed = wordInput.trim();
    if (trimmed) setWord(trimmed.toUpperCase());
  };

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  const elapsed = TOTAL_SECONDS - timeLeft;
  const progressRatio = status === 'idle' ? 0 : elapsed / TOTAL_SECONDS;
  const theme = THEMES[themeKey];

  const actionLabel = {
    idle: 'Iniciar round',
    intro: 'Contagem de largada',
    running: 'Pausar',
    paused: 'Continuar',
    finished: 'Recomeçar round',
  }[status];

  return (
    // O clique na tela inteira é um atalho do mouse e do toque. Quem usa
    // teclado ou leitor de tela tem o botão central, com a mesma ação.
    <main id="conteudo"
      ref={containerRef}
      onClick={handleScreenClick}
      className="relative flex h-screen w-full select-none flex-col items-center justify-center overflow-hidden cursor-pointer"
      style={{
        color: theme.textColor,
        backgroundImage: `linear-gradient(rgba(11, 12, 16, 0.72), rgba(11, 12, 16, 0.72)), url(${theme.backgroundURL})`,
        backgroundPosition: 'center',
        backgroundSize: 'cover',
      }}
    >
      <h1 className="sr-only">Round do Robô: cronômetro de 2min30s</h1>

      {/* Menu superior direito */}
      <div
        className="dropdown dropdown-end absolute right-4 top-4 z-50"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          tabIndex={0}
          role="button"
          aria-label="Opções do cronômetro"
          className={toolButton({ variant: "ghost", size: "md", square: true, className: "text-[#F4F1EA] hover:bg-white/10" })}
        >
          <MoreVertical className="h-6 w-6" />
        </div>
        <ul
          className={cn(toolMenuPanel, "dropdown-content z-[1] mt-2 w-56 text-base-content")}
        >
          <li>
            <details>
              <summary className="px-2 text-xs uppercase tracking-widest opacity-60">
                Tema
              </summary>
              <ul className="mt-2">
                {Object.entries(THEMES).map(([key, value]) => (
                  <li key={key}>
                    <button
                      type="button"
                      aria-pressed={themeKey === key}
                      onClick={(e) => {
                        e.stopPropagation();
                        setThemeKey(key as ThemeKey);
                      }}
                      className={themeKey === key ? 'bg-base-300' : 'hover:bg-base-200'}
                    >
                      {value.name}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          </li>
          <li>
            <button type="button" onClick={handleFullscreen} className="hover:bg-base-200">
              <Maximize className="h-4 w-4" /> Tela cheia
            </button>
          </li>
          <li>
            <button type="button" onClick={handleReset} className="hover:bg-base-200">
              <RotateCcw className="h-4 w-4" /> Resetar
            </button>
          </li>
          <li>
            <button type="button" onClick={openWordModal} className="hover:bg-base-200">
              <Type className="h-4 w-4" /> Escolher palavra
            </button>
          </li>
        </ul>
      </div>

      <div className="relative flex items-center justify-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleScreenClick();
          }}
          className="absolute flex w-max cursor-pointer flex-col items-center gap-3 rounded-2xl p-6 outline-offset-4 outline-[#F5B942]"
        >
          <span className="sr-only">{actionLabel}.</span>
          {status === 'idle' && (
            <>
              <span className="font-mono text-6xl font-bold tabular-nums text-[#F4F1EA]/80">
                {formatTime(TOTAL_SECONDS)}
              </span>
              <span className="text-sm uppercase tracking-widest text-[#F4F1EA]/75">
                toque para iniciar
              </span>
            </>
          )}

          {status === 'intro' && (
            <span
              key={introStep}
              className="animate-[pulse_0.8s_ease-in-out] text-9xl font-black tracking-tight text-[#F5B942]"
            >
              {introStep}
            </span>
          )}

          {(status === 'running' || status === 'paused') && (
            <>
              <span className="font-mono text-9xl font-bold tabular-nums">
                {formatTime(timeLeft)}
              </span>
              {status === 'paused' && (
                <span className="flex items-center gap-1 text-xs uppercase tracking-widest text-[#F5B942]">
                  <Pause className="h-3 w-3" /> pausado
                </span>
              )}
            </>
          )}

          {status === 'finished' && (
            <>
              <span className="text-2xl font-black uppercase tracking-tight text-[#F5B942]">
                tempo!
              </span>
              <span className="text-xs uppercase tracking-widest text-[#F4F1EA]/75">
                toque para reiniciar
              </span>
            </>
          )}
        </button>
      </div>
      <p className="sr-only" role="status">
        {{ idle: '', intro: 'Preparar', running: 'Valendo', paused: 'Pausado', finished: 'Tempo encerrado' }[status]}
      </p>

      {/* Modal escolher palavra */}
      {/* <dialog> nativo de propósito: em tela cheia, só a top layer aparece por cima do cronômetro. */}
      <dialog
        ref={modalRef}
        aria-labelledby="round-word-title"
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) modalRef.current?.close();
        }}
        className="m-auto w-[min(24rem,calc(100vw-1.5rem))] cursor-default overflow-hidden rounded-xl border border-base-300 bg-base-100 p-0 text-base-content shadow-2xl backdrop:bg-black/50"
      >
        <form method="dialog">
          <h2 id="round-word-title" className="px-4 pb-2 pt-4 text-[15px] font-bold leading-tight">
            Escolher palavra
          </h2>
          <div className="px-4 py-2">
            <ToolInput
              className="h-9 text-sm"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              placeholder="Digite a palavra"
              aria-label="Palavra da largada"
              maxLength={20}
            />
          </div>
          <div className="mt-2 flex flex-row-reverse justify-start gap-2 border-t border-base-300 bg-base-200/40 px-4 py-2.5">
            <ToolButton variant="primary" type="submit" onClick={saveWord}>
              Salvar
            </ToolButton>
            <ToolButton type="button" onClick={() => modalRef.current?.close()}>
              Cancelar
            </ToolButton>
          </div>
        </form>
      </dialog>
    </main>
  );
}