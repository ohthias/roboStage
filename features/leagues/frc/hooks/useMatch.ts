"use client";

import { useEffect, useRef } from "react";
import { playSound } from "@/lib/audio";
import { useRunClock } from "@/features/timers/hooks/useRunClock";
import type { FrcGame } from "../lib/games";
import { modeRange, momentAt, type MatchMode } from "../lib/match-clock";

/** Uma partida correndo: o relógio da arena, o período atual e os sons de cada troca. */
export function useMatch(game: FrcGame, mode: MatchMode, muted = false) {
  const { start, end } = modeRange(game, mode);
  const clock = useRunClock(end - start, () => {
    if (!muted) playSound("end");
  });
  const { left, running, started, finished } = clock;
  const moment = momentAt(game, end - left);
  const last = useRef<string | null>(null);
  const period = moment.slot.id;

  useEffect(() => {
    if (!running) {
      if (!started) last.current = null;
      return;
    }
    if (last.current === period) return;
    last.current = period;
    if (muted) return;
    const i = game.periods.findIndex((p) => p.id === period);
    const kind = game.periods[i].kind;
    // Começo de AUTO ou TELEOP, últimos segundos ou troca de turno.
    if (kind === "gap") playSound("cycle");
    else if (i === game.periods.length - 1) playSound("warning");
    else if (kind !== game.periods[i - 1]?.kind) playSound("go");
    else playSound("cycle");
  }, [running, started, period, muted, game]);

  return { ...clock, ...moment, finished, status: finished ? "Fim da partida" : started ? moment.slot.label : "Pronto" };
}
