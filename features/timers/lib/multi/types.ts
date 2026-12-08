/* ------------------------------------------------------------------ */
/*  MultiTimer — modelo de dados. Tudo em milissegundos.               */
/*  `startedAt` é um instante de performance.now() e só vale na sessão */
/*  atual; ao salvar, timers rodando viram "paused" com o acumulado.   */
/* ------------------------------------------------------------------ */

export type MultiKind = "stopwatch" | "countdown" | "interval";
export type MultiStatus = "idle" | "running" | "paused" | "done";
export type MultiColor = "primary" | "secondary" | "accent" | "info" | "success" | "warning" | "neutral";
export type MultiView = "auto" | "compact" | "large";

export type RepeatConfig = {
  /** 0 = repetição contínua. */
  count: number;
  /** Descanso entre repetições (0 = sem descanso). */
  restMs: number;
};

export type SoundConfig = {
  enabled: boolean;
  /** Aviso de tempo restante (0 = desligado). */
  warnAtMs: number;
};

export type MultiTimer = {
  id: string;
  name: string;
  color: MultiColor;
  kind: MultiKind;
  status: MultiStatus;
  /** Duração da contagem (countdown) ou de cada repetição (interval). */
  durationMs: number;
  /** Tempo corrido antes da execução atual. */
  accumulatedMs: number;
  /** performance.now() do início da execução atual (null se parado). */
  startedAt: number | null;
  repeat: RepeatConfig;
  sound: SoundConfig;
  /** Voltas do cronômetro: tempo total em cada marcação. */
  laps: number[];
  /** Participa das ações coletivas. */
  inGroup: boolean;
  /** Ocupa a linha inteira da grade. */
  expanded: boolean;
};

/** Configuração editável (sem estado de execução) — usada em presets e painéis salvos. */
export type TimerTemplate = Pick<MultiTimer, "name" | "color" | "kind" | "durationMs" | "repeat" | "sound"> & {
  inGroup?: boolean;
};

export type SavedPanel = {
  id: string;
  name: string;
  savedAt: number;
  timers: TimerTemplate[];
};

export type MultiPrefs = {
  muted: boolean;
  view: MultiView;
};

export type MultiState = {
  timers: MultiTimer[];
  prefs: MultiPrefs;
  /** Contador para os nomes automáticos (Timer 01, Timer 02…). */
  seq: number;
};

export const MAX_TIMERS = 12;
