/**
 * Pomodoro — blocos de foco intercalados com pausas.
 * O tempo avança pela diferença de relógio entre TICKs (`now`), então a
 * contagem continua certa mesmo quando o navegador reduz o ritmo dos
 * intervalos numa aba em segundo plano.
 */

export type PomoPhase = "focus" | "short" | "long";

export interface PomoPreset {
  id: string;
  label: string;
  hint: string;
  /** Minutos de cada fase. */
  focus: number;
  short: number;
  long: number;
  /** Quantos focos até a pausa longa. */
  every: number;
}

export const POMO_PRESETS: PomoPreset[] = [
  { id: "classico", label: "Clássico", hint: "25 foco · 5 pausa · 15 longa", focus: 25, short: 5, long: 15, every: 4 },
  { id: "sprint", label: "Sprint", hint: "15 foco · 3 pausa · 10 longa", focus: 15, short: 3, long: 10, every: 4 },
  { id: "imersao", label: "Imersão", hint: "50 foco · 10 pausa · 20 longa", focus: 50, short: 10, long: 20, every: 3 },
];

export const PHASE_LABEL: Record<PomoPhase, string> = {
  focus: "Foco",
  short: "Pausa curta",
  long: "Pausa longa",
};

export interface PomoState {
  presetId: string;
  phase: PomoPhase;
  remainingMs: number;
  running: boolean;
  lastTick: number | null;
  /** Focos concluídos na sessão. */
  completed: number;
  /** Tempo total de foco na sessão (ms). */
  focusMs: number;
  /** Começa a próxima fase sozinho. */
  autoStart: boolean;
  /** Muda a cada troca de fase (para tocar som na view). */
  transitions: number;
}

export type PomoAction =
  | { type: "START"; now: number }
  | { type: "PAUSE" }
  | { type: "TICK"; now: number }
  | { type: "SKIP"; now: number }
  | { type: "RESTART_PHASE" }
  | { type: "RESET" }
  | { type: "SET_PRESET"; id: string }
  | { type: "SET_PHASE"; phase: PomoPhase }
  | { type: "SET_AUTO"; value: boolean };

export function getPreset(id: string): PomoPreset {
  return POMO_PRESETS.find((p) => p.id === id) ?? POMO_PRESETS[0];
}

export function phaseMs(preset: PomoPreset, phase: PomoPhase) {
  return preset[phase] * 60_000;
}

export function initialPomo(presetId = POMO_PRESETS[0].id, autoStart = true): PomoState {
  const preset = getPreset(presetId);
  return {
    presetId: preset.id,
    phase: "focus",
    remainingMs: phaseMs(preset, "focus"),
    running: false,
    lastTick: null,
    completed: 0,
    focusMs: 0,
    autoStart,
    transitions: 0,
  };
}

/** Fase seguinte; ao fechar um foco, conta o foco e escolhe pausa curta ou longa. */
function advance(state: PomoState, now: number, countFocus: boolean): PomoState {
  const preset = getPreset(state.presetId);
  let completed = state.completed;
  let next: PomoPhase;
  if (state.phase === "focus") {
    if (countFocus) completed += 1;
    next = completed > 0 && completed % preset.every === 0 && countFocus ? "long" : "short";
  } else {
    next = "focus";
  }
  const running = state.running && state.autoStart;
  return {
    ...state,
    phase: next,
    completed,
    remainingMs: phaseMs(preset, next),
    running,
    lastTick: running ? now : null,
    transitions: state.transitions + 1,
  };
}

export function pomodoroReducer(state: PomoState, action: PomoAction): PomoState {
  switch (action.type) {
    case "START":
      return state.running ? state : { ...state, running: true, lastTick: action.now };

    case "PAUSE":
      return { ...state, running: false, lastTick: null };

    case "TICK": {
      if (!state.running || state.lastTick === null) return state;
      const delta = Math.max(0, action.now - state.lastTick);
      const remainingMs = state.remainingMs - delta;
      const focusMs = state.phase === "focus" ? state.focusMs + Math.min(delta, state.remainingMs) : state.focusMs;
      if (remainingMs > 0) return { ...state, remainingMs, focusMs, lastTick: action.now };
      return advance({ ...state, focusMs, remainingMs: 0 }, action.now, true);
    }

    case "SKIP":
      // Pular não conta o foco como concluído.
      return advance(state, action.now, false);

    case "RESTART_PHASE":
      return { ...state, remainingMs: phaseMs(getPreset(state.presetId), state.phase), running: false, lastTick: null };

    case "RESET":
      return initialPomo(state.presetId, state.autoStart);

    case "SET_PRESET":
      return { ...initialPomo(action.id, state.autoStart), completed: state.completed, focusMs: state.focusMs };

    case "SET_PHASE":
      return {
        ...state,
        phase: action.phase,
        remainingMs: phaseMs(getPreset(state.presetId), action.phase),
        running: false,
        lastTick: null,
      };

    case "SET_AUTO":
      return { ...state, autoStart: action.value };

    default:
      return state;
  }
}
