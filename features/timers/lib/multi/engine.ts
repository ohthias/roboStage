import type { MultiColor, MultiKind, MultiPrefs, MultiState, MultiTimer, TimerTemplate } from "./types";
import { MAX_TIMERS } from "./types";

/* ------------------------------------------------------------------ */
/*  Motor puro do MultiTimer.                                          */
/*  O tempo de cada timer sai só de accumulatedMs + (now - startedAt). */
/*  Nada é incrementado por intervalo: a tela pode atrasar à vontade.  */
/* ------------------------------------------------------------------ */

export const COLORS: MultiColor[] = ["primary", "info", "success", "accent", "secondary", "warning", "neutral"];

export const KIND_LABEL: Record<MultiKind, string> = {
  stopwatch: "Cronômetro",
  countdown: "Contagem regressiva",
  interval: "Repetição",
};

export const KIND_SHORT: Record<MultiKind, string> = {
  stopwatch: "Cronômetro",
  countdown: "Regressiva",
  interval: "Repetição",
};

export const DEFAULT_PREFS: MultiPrefs = { muted: false, view: "auto" };

/* ============================================================ TEMPO */

/** Tempo corrido total do timer no instante `now`. */
export function elapsedOf(t: Pick<MultiTimer, "accumulatedMs" | "startedAt" | "status">, now: number) {
  if (t.status === "running" && t.startedAt != null) return t.accumulatedMs + Math.max(0, now - t.startedAt);
  return t.accumulatedMs;
}

/** Duração total de uma repetição finita (sem descanso depois da última). Infinity se contínua. */
export function intervalTotal(t: Pick<MultiTimer, "durationMs" | "repeat">) {
  const { count, restMs } = t.repeat;
  if (count <= 0) return Infinity;
  return count * t.durationMs + (count - 1) * restMs;
}

/** Fim natural do timer (Infinity para cronômetro e repetição contínua). */
export function endOf(t: Pick<MultiTimer, "kind" | "durationMs" | "repeat">) {
  if (t.kind === "countdown") return t.durationMs;
  if (t.kind === "interval") return intervalTotal(t);
  return Infinity;
}

export type Derived = {
  elapsed: number;
  /** Valor mostrado: corrido (cronômetro) ou restante (contagens). */
  displayMs: number;
  /** 0–1 da fase atual; null quando não se aplica. */
  progress: number | null;
  phase: "work" | "rest";
  /** Repetição atual (1…). */
  rep: number;
  /** Repetições concluídas. */
  completedReps: number;
  /** Chegou ao fim natural (o status pode ainda não ter virado "done"). */
  finished: boolean;
};

export function derive(t: MultiTimer, now: number): Derived {
  const elapsed = elapsedOf(t, now);

  if (t.kind === "stopwatch") {
    return { elapsed, displayMs: elapsed, progress: null, phase: "work", rep: 1, completedReps: 0, finished: false };
  }

  if (t.kind === "countdown") {
    const d = Math.max(1, t.durationMs);
    const finished = elapsed >= d;
    return {
      elapsed,
      displayMs: Math.max(0, d - elapsed),
      progress: Math.min(1, elapsed / d),
      phase: "work",
      rep: 1,
      completedReps: finished ? 1 : 0,
      finished,
    };
  }

  // repetição
  const work = Math.max(1, t.durationMs);
  const rest = Math.max(0, t.repeat.restMs);
  const cycle = work + rest;
  const total = intervalTotal(t);
  if (elapsed >= total) {
    return { elapsed, displayMs: 0, progress: 1, phase: "work", rep: t.repeat.count, completedReps: t.repeat.count, finished: true };
  }
  const idx = Math.floor(elapsed / cycle);
  const within = elapsed - idx * cycle;
  const inWork = within < work;
  return {
    elapsed,
    displayMs: inWork ? work - within : cycle - within,
    progress: inWork ? within / work : (within - work) / Math.max(1, rest),
    phase: inWork ? "work" : "rest",
    rep: idx + 1,
    completedReps: idx + (inWork ? 0 : 1),
    finished: false,
  };
}

/* ======================================================== FORMATOS */

const pad = (n: number) => n.toString().padStart(2, "0");

/** Cronômetro: m:ss.cc (centésimos) ou h:mm:ss acima de 1 hora. */
export function formatStopwatch(ms: number, hundredths = true) {
  const v = Math.max(0, ms);
  const totalSec = Math.floor(v / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  const base = `${m}:${pad(s)}`;
  return hundredths ? `${base}.${pad(Math.floor((v % 1000) / 10))}` : base;
}

/** Contagem: m:ss arredondado para cima (0:01 até o último instante). */
export function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Duração legível curta: 30 s, 1 min, 1 min 30 s. */
export function formatDuration(ms: number) {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}

/* ========================================================= CRIAÇÃO */

let counter = 0;
export function newId() {
  counter += 1;
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `t-${Date.now().toString(36)}-${counter}`;
}

export const autoName = (seq: number) => `Timer ${pad(seq)}`;

export function makeTimer(tpl: Partial<TimerTemplate> & { kind: MultiKind }, id = newId()): MultiTimer {
  return {
    id,
    name: tpl.name ?? "Timer",
    color: tpl.color ?? "primary",
    kind: tpl.kind,
    status: "idle",
    durationMs: tpl.durationMs ?? (tpl.kind === "stopwatch" ? 0 : 60_000),
    accumulatedMs: 0,
    startedAt: null,
    repeat: tpl.repeat ?? { count: tpl.kind === "interval" ? 5 : 1, restMs: 0 },
    sound: tpl.sound ?? { enabled: true, warnAtMs: tpl.kind === "stopwatch" ? 0 : 10_000 },
    laps: [],
    inGroup: tpl.inGroup ?? true,
    expanded: false,
  };
}

export const toTemplate = (t: MultiTimer): TimerTemplate => ({
  name: t.name,
  color: t.color,
  kind: t.kind,
  durationMs: t.durationMs,
  repeat: { ...t.repeat },
  sound: { ...t.sound },
  inGroup: t.inGroup,
});

/** Estado inicial: um cronômetro pronto. Id fixo para o HTML do servidor bater com o do navegador. */
export function initialState(): MultiState {
  return {
    timers: [makeTimer({ kind: "stopwatch", name: autoName(1), color: "primary" }, "timer-inicial")],
    prefs: { ...DEFAULT_PREFS },
    seq: 1,
  };
}

/* ========================================================== REDUCER */

export type Action =
  | { type: "ADD"; tpl: Partial<TimerTemplate> & { kind: MultiKind } }
  | { type: "REMOVE"; id: string }
  | { type: "DUPLICATE"; id: string }
  | { type: "UPDATE"; id: string; patch: Partial<TimerTemplate>; reset?: boolean }
  | { type: "PATCH"; id: string; patch: Partial<Pick<MultiTimer, "inGroup" | "expanded" | "color" | "name">> }
  | { type: "TOGGLE"; id: string; now: number }
  | { type: "RESET"; id: string }
  | { type: "LAP"; id: string; now: number }
  | { type: "FINISH"; id: string }
  | { type: "START_ALL"; now: number }
  | { type: "PAUSE_ALL"; now: number }
  | { type: "RESUME_ALL"; now: number }
  | { type: "RESET_ALL" }
  | { type: "MOVE"; id: string; to: number }
  | { type: "LOAD"; templates: TimerTemplate[] }
  | { type: "HYDRATE"; state: MultiState }
  | { type: "PREFS"; patch: Partial<MultiPrefs> };

const run = (t: MultiTimer, now: number): MultiTimer => ({ ...t, status: "running", startedAt: now });
const pause = (t: MultiTimer, now: number): MultiTimer => ({ ...t, status: "paused", accumulatedMs: elapsedOf(t, now), startedAt: null });
const reset = (t: MultiTimer): MultiTimer => ({ ...t, status: "idle", accumulatedMs: 0, startedAt: null, laps: [] });

function mapOne(state: MultiState, id: string, fn: (t: MultiTimer) => MultiTimer): MultiState {
  return { ...state, timers: state.timers.map((t) => (t.id === id ? fn(t) : t)) };
}

function mapGroup(state: MultiState, fn: (t: MultiTimer) => MultiTimer): MultiState {
  return { ...state, timers: state.timers.map((t) => (t.inGroup ? fn(t) : t)) };
}

/** Cor que ainda não está no painel (ou a menos usada). */
export function nextColor(timers: MultiTimer[]): MultiColor {
  const used = new Map<MultiColor, number>();
  timers.forEach((t) => used.set(t.color, (used.get(t.color) ?? 0) + 1));
  return [...COLORS].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0];
}

export function reducer(state: MultiState, a: Action): MultiState {
  switch (a.type) {
    case "ADD": {
      if (state.timers.length >= MAX_TIMERS) return state;
      const seq = state.seq + 1;
      const t = makeTimer({ ...a.tpl, name: a.tpl.name?.trim() || autoName(seq), color: a.tpl.color ?? nextColor(state.timers) });
      return { ...state, seq, timers: [...state.timers, t] };
    }
    case "REMOVE":
      return { ...state, timers: state.timers.filter((t) => t.id !== a.id) };
    case "DUPLICATE": {
      if (state.timers.length >= MAX_TIMERS) return state;
      const i = state.timers.findIndex((t) => t.id === a.id);
      if (i < 0) return state;
      const src = state.timers[i];
      const copy = makeTimer({ ...toTemplate(src), name: `${src.name} (cópia)`.slice(0, 40) });
      const timers = [...state.timers];
      timers.splice(i + 1, 0, copy);
      return { ...state, timers };
    }
    case "UPDATE":
      return mapOne(state, a.id, (t) => {
        const next = { ...t, ...a.patch, repeat: a.patch.repeat ?? t.repeat, sound: a.patch.sound ?? t.sound };
        return a.reset ? reset(next) : next;
      });
    case "PATCH":
      return mapOne(state, a.id, (t) => ({ ...t, ...a.patch }));
    case "TOGGLE":
      return mapOne(state, a.id, (t) => {
        if (t.status === "running") return pause(t, a.now);
        if (t.status === "done") return t; // concluído: reinicie antes
        return run(t, a.now);
      });
    case "RESET":
      return mapOne(state, a.id, reset);
    case "LAP":
      return mapOne(state, a.id, (t) => (t.kind === "stopwatch" && t.status === "running" ? { ...t, laps: [...t.laps, elapsedOf(t, a.now)].slice(-99) } : t));
    case "FINISH":
      // Processa o fim uma vez só: só um timer rodando vira concluído.
      return mapOne(state, a.id, (t) => (t.status === "running" ? { ...t, status: "done", startedAt: null, accumulatedMs: endOf(t) } : t));
    case "START_ALL":
      // Mesmo instante para todos; não mexe em quem já roda, pausou ou concluiu.
      return mapGroup(state, (t) => (t.status === "idle" ? run(t, a.now) : t));
    case "PAUSE_ALL":
      return mapGroup(state, (t) => (t.status === "running" ? pause(t, a.now) : t));
    case "RESUME_ALL":
      return mapGroup(state, (t) => (t.status === "paused" ? run(t, a.now) : t));
    case "RESET_ALL":
      return mapGroup(state, reset);
    case "MOVE": {
      const from = state.timers.findIndex((t) => t.id === a.id);
      const to = Math.max(0, Math.min(state.timers.length - 1, a.to));
      if (from < 0 || from === to) return state;
      const timers = [...state.timers];
      const [item] = timers.splice(from, 1);
      timers.splice(to, 0, item);
      return { ...state, timers };
    }
    case "LOAD": {
      const timers = a.templates.slice(0, MAX_TIMERS).map((tpl) => makeTimer(tpl));
      return { ...state, timers, seq: timers.length };
    }
    case "HYDRATE":
      return a.state;
    case "PREFS":
      return { ...state, prefs: { ...state.prefs, ...a.patch } };
  }
}

/* ===================================================== PERSISTÊNCIA */

/**
 * Foto do estado para salvar: quem roda vira "paused" com o tempo corrido
 * até agora. Ao recarregar, nada conta o tempo em que a página ficou fechada.
 */
export function snapshot(state: MultiState, now: number): MultiState {
  return {
    ...state,
    timers: state.timers.map((t) => (t.status === "running" ? pause(t, now) : { ...t, startedAt: null })),
  };
}
