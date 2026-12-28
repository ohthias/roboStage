"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Kbd, PillChoice, cn } from "@robostage/stageui";

import { playSound } from "@/lib/audio";
import { ConfirmModal } from "@/features/timers/components/ConfirmModal";
import { ControlBar } from "@/features/timers/components/ControlBar";
import { TimerShell, toggleFullscreen } from "@/features/timers/components/TimerShell";
import { useMatch } from "../hooks/useMatch";
import { ALLIANCE_LABEL, GAMES, gameById, type Alliance, type FrcGame } from "../lib/games";
import { activeHubs, modeRange, timeline, type MatchMode } from "../lib/match-clock";
import { formatClock } from "../lib/scoring";
import { HubLights } from "./HubLights";

const MODES: { value: MatchMode; label: string }[] = [
  { value: "full", label: "Partida" },
  { value: "auto", label: "Só AUTO" },
  { value: "teleop", label: "Só TELEOP" },
];

export function FrcMatchTimer({ backHref }: { backHref: string }) {
  const [mode, setMode] = useState<MatchMode>("full");
  const [gameId, setGameId] = useState(GAMES[0].id);
  // A chave recomeça o relógio ao trocar a temporada ou o trecho treinado.
  return <Timer key={`${gameId}-${mode}`} game={gameById(gameId)!} onGame={setGameId} mode={mode} onMode={setMode} backHref={backHref} />;
}

type TimerProps = { game: FrcGame; onGame: (id: string) => void; mode: MatchMode; onMode: (m: MatchMode) => void; backHref: string };

function Timer({ game, onGame, mode, onMode, backHref }: TimerProps) {
  const container = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [first, setFirst] = useState<Alliance | null>(null);
  const match = useMatch(game, mode, muted);
  const { running, started, finished, slot, display, inSlot, start, pause, reset } = match;

  const { start: from, end: to } = modeRange(game, mode);
  const slots = timeline(game).filter((s) => s.start >= from && s.end <= to);

  // Contagem dos cinco segundos finais.
  useEffect(() => {
    if (running && !muted && slot.kind !== "gap" && display > 0 && display <= 5) playSound("tick");
  }, [display, running, muted, slot.kind]);

  const toggle = useCallback(() => {
    if (finished) return;
    if (running) pause();
    else start();
  }, [finished, running, pause, start]);

  const leave = () => {
    window.location.href = backHref;
  };
  const back = () => (running ? setLeaving(true) : leave());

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

  return (
    <TimerShell
      containerRef={container}
      kicker={`Partida ${game.name} ${game.season}`}
      status={{ tone: finished ? "finished" : running ? "running" : started ? "paused" : "idle", label: started && !running && !finished ? "Pausado" : match.status }}
      onBack={back}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      onFullscreen={() => toggleFullscreen(container.current)}
    >
      <ConfirmModal isOpen={leaving} onCancel={() => setLeaving(false)} onConfirm={leave} />

      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pb-12">
        {!running && (
          <div className="flex flex-col items-center gap-3">
            <PillChoice label="Temporada" size="sm" value={game.id} onChange={onGame} options={GAMES.map((g) => ({ value: g.id, label: `${g.name} ${g.season}` }))} />
            <PillChoice label="Trecho da partida" tone="secondary" size="sm" value={mode} onChange={onMode} options={MODES} />
          </div>
        )}

        <p role="timer" aria-label="Relógio da partida" className="stage-display mt-6 text-[clamp(6rem,24vw,13rem)] leading-none tabular-nums">
          {formatClock(display)}
        </p>
        <p className="mt-3 text-center text-2xl font-black">{finished ? "Fim da partida" : slot.label}</p>
        <p className="mt-1 text-center text-base-content/75">
          {finished ? "Confira o placar e a posição dos robôs." : `${slot.hint}. ${slot.id === slots[slots.length - 1].id ? "Acaba" : "Troca"} em ${inSlot} s.`}
        </p>

        <ol aria-label="Períodos" className="mt-8 flex w-full gap-1.5">
          {slots.map((s) => {
            const now = !finished && s.id === slot.id;
            const done = finished || s.end <= slot.start;
            return (
              <li key={s.id} aria-current={now ? "step" : undefined} style={{ flexGrow: s.seconds, flexBasis: 0 }} className="min-w-1.5">
                <span aria-hidden className="block h-3 overflow-hidden rounded-sm bg-base-300">
                  <span
                    className={cn("block h-full", now ? "bg-accent" : "bg-base-content/70")}
                    style={{ width: done ? "100%" : now ? `${((s.seconds - inSlot) / s.seconds) * 100}%` : 0 }}
                  />
                </span>
                <span className={cn("mt-1.5 hidden text-xs sm:block", now ? "font-bold" : "text-base-content/70", s.kind === "gap" && "sm:sr-only")}>{s.label}</span>
              </li>
            );
          })}
        </ol>

        {game.hub && mode !== "auto" && (
          <div className="mt-8 w-full max-w-xl">
            <HubLights name={game.hub.name} active={activeHubs(slot, first)} />
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <span className="text-sm font-bold">Quem fez mais no AUTO?</span>
              <PillChoice
                size="sm"
                tone="secondary"
                label="Quem fez mais no AUTO"
                // Quem fez mais começa inativa: a primeira ativa é a outra.
                value={first === null ? null : first === "red" ? "blue" : "red"}
                onChange={(a: Alliance) => setFirst(a === "red" ? "blue" : "red")}
                options={[
                  { value: "red", label: ALLIANCE_LABEL.red },
                  { value: "blue", label: ALLIANCE_LABEL.blue },
                ]}
              />
            </div>
            <p className="mt-3 text-center text-sm leading-6 text-base-content/75">{game.hub.rule}</p>
          </div>
        )}

        <ControlBar
          isRunning={running}
          onToggle={toggle}
          onReset={() => {
            setFirst(null);
            reset();
          }}
          onBack={back}
          onFullscreen={() => toggleFullscreen(container.current)}
          isFullscreen
        />
        <p className="mt-6 hidden text-sm text-base-content/70 sm:block">
          <Kbd>Espaço</Kbd> inicia e pausa
        </p>
      </section>
    </TimerShell>
  );
}
