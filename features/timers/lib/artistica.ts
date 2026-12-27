/**
 * Timer da OBR Robótica Artística (fichas e
 * manuais de 2026, Nacional p. 38 e Estadual p. 33):
 * - 7 min no palco, do chamado da equipe até o palco limpo (montagem,
 *   apresentação com reinícios e desmontagem);
 * - apresentação de 1:30 a 5:00, contando os reinícios;
 * - cada reinício, intervenção não planejada ou bloco completo de 10 s além
 *   do tempo, por responsabilidade da equipe, tira 3 pontos;
 * - a equipe indica o início com a contagem "3-2-1".
 *
 * O tempo avança pela diferença de relógio entre TICKs (`now`).
 */

export const ART_STAGE_MS = 7 * 60_000;
export const ART_SHOW_MIN_MS = 90_000;
export const ART_SHOW_MAX_MS = 5 * 60_000;
export const ART_RESTART_PENALTY = 3;
export const ART_OVERTIME_BLOCK_MS = 10_000;
export const ART_COUNTDOWN_MS = 3_000;

export type ArtPhase = "idle" | "setup" | "countdown" | "show" | "teardown" | "done";

export const ART_PHASE_LABEL: Record<ArtPhase, string> = {
  idle: "Aguardando chamada",
  setup: "Montagem",
  countdown: "3-2-1",
  show: "Apresentação",
  teardown: "Desmontagem",
  done: "Palco limpo",
};

export interface ArtState {
  phase: ArtPhase;
  running: boolean;
  lastTick: number | null;
  /** Tempo de palco usado (ms). */
  stageMs: number;
  /** Tempo de apresentação, somando os reinícios (ms). */
  showMs: number;
  countdownMs: number;
  /** Momento (showMs) de cada reinício. */
  restarts: number[];
  /** Quantas intervenções já existiam em cada reinício: essas deixam de descontar. */
  cleared: number[];
  /** Momento de cada intervenção não planejada. */
  interventions: number[];
  /** Tempo de palco gasto em cada parte. */
  setupMs: number;
  teardownMs: number;
}

export type ArtAction =
  | { type: "CALL"; now: number }
  | { type: "START_SHOW"; now: number }
  | { type: "TICK"; now: number }
  | { type: "RESTART" }
  | { type: "UNDO_RESTART" }
  | { type: "INTERVENTION" }
  | { type: "UNDO_INTERVENTION" }
  | { type: "END_SHOW" }
  | { type: "CLEAN" }
  | { type: "PAUSE" }
  | { type: "RESUME"; now: number }
  | { type: "RESET" };

export const initialArt = (): ArtState => ({
  phase: "idle",
  running: false,
  lastTick: null,
  stageMs: 0,
  showMs: 0,
  countdownMs: ART_COUNTDOWN_MS,
  restarts: [],
  cleared: [],
  interventions: [],
  setupMs: 0,
  teardownMs: 0,
});

const active = (p: ArtPhase) => p === "setup" || p === "countdown" || p === "show" || p === "teardown";

export function artisticaReducer(state: ArtState, action: ArtAction): ArtState {
  switch (action.type) {
    case "CALL":
      if (state.phase !== "idle") return state;
      return { ...state, phase: "setup", running: true, lastTick: action.now };

    case "START_SHOW":
      if (state.phase !== "setup") return state;
      return {
        ...state,
        phase: "countdown",
        countdownMs: ART_COUNTDOWN_MS,
        running: true,
        lastTick: state.running ? state.lastTick : action.now,
      };

    case "TICK": {
      if (!state.running || state.lastTick === null) return state;
      const delta = Math.max(0, action.now - state.lastTick);
      const next: ArtState = { ...state, lastTick: action.now, stageMs: state.stageMs + delta };
      if (state.phase === "setup") next.setupMs += delta;
      if (state.phase === "teardown") next.teardownMs += delta;
      if (state.phase === "show") next.showMs += delta;
      if (state.phase === "countdown") {
        const left = state.countdownMs - delta;
        if (left > 0) next.countdownMs = left;
        else {
          next.countdownMs = 0;
          next.phase = "show";
          next.showMs += -left;
        }
      }
      return next;
    }

    case "RESTART":
      if (state.phase !== "show") return state;
      // "Pontuações e deduções são redefinidas para 0" a cada reinício (ficha do
      // palco): só as intervenções da última passagem contam.
      return { ...state, restarts: [...state.restarts, state.showMs], cleared: [...state.cleared, state.interventions.length] };

    case "UNDO_RESTART":
      if (!state.restarts.length) return state;
      return { ...state, restarts: state.restarts.slice(0, -1), cleared: state.cleared.slice(0, -1) };

    case "INTERVENTION":
      if (state.phase !== "show") return state;
      return { ...state, interventions: [...state.interventions, state.showMs] };

    case "UNDO_INTERVENTION":
      return state.interventions.length ? { ...state, interventions: state.interventions.slice(0, -1) } : state;

    case "END_SHOW":
      if (state.phase !== "show" && state.phase !== "countdown") return state;
      return { ...state, phase: "teardown" };

    case "CLEAN":
      if (!active(state.phase)) return state;
      return { ...state, phase: "done", running: false, lastTick: null };

    case "PAUSE":
      return { ...state, running: false, lastTick: null };

    case "RESUME":
      if (!active(state.phase) || state.running) return state;
      return { ...state, running: true, lastTick: action.now };

    case "RESET":
      return initialArt();

    default:
      return state;
  }
}

export function artisticaSummary(state: ArtState) {
  const stageOverMs = Math.max(0, state.stageMs - ART_STAGE_MS);
  // Passar do tempo de palco e do de apresentação é, em geral, o mesmo atraso:
  // conta o maior dos dois, não a soma. Quem avalia pode corrigir na ficha.
  const overtimeBlocks = Math.floor(Math.max(stageOverMs, state.showMs - ART_SHOW_MAX_MS, 0) / ART_OVERTIME_BLOCK_MS);
  const interventions = Math.max(0, state.interventions.length - (state.cleared.at(-1) ?? 0));
  const penalties = state.restarts.length + interventions + overtimeBlocks;
  const showStarted = state.showMs > 0 || state.phase === "show";
  return {
    stageLeftMs: ART_STAGE_MS - state.stageMs,
    stageOverMs,
    showUnder: showStarted && state.showMs < ART_SHOW_MIN_MS,
    showOver: state.showMs > ART_SHOW_MAX_MS,
    overtimeBlocks,
    /** Intervenções depois do último reinício: as que descontam. */
    interventions,
    penalty: penalties * ART_RESTART_PENALTY,
  };
}
