/**
 * Cycle Test (FTC) — tipos da bancada de testes cronometrados.
 *
 * Todas as durações ficam em milissegundos inteiros; o arredondamento só
 * acontece na apresentação. Posições no tempo (`startMs`, `endMs`) são
 * medidas em "tempo ativo da sessão": o relógio que para na pausa e não
 * conta o período em que a página esteve fechada.
 */

export type TestType = "full-cycle" | "intake" | "outtake" | "drive" | "mechanism" | "driver" | "custom";

export type TestMode = "free" | "time" | "reps";

export type AttemptStatus = "success" | "failure" | "incomplete";

export interface CycleConfig {
  /** Vazio = nome gerado automaticamente ao iniciar. */
  name: string;
  type: TestType;
  mode: TestMode;
  /** Modo Por tempo: duração da janela em ms. */
  durationMs: number;
  /** Modo Por repetição: quantidade de tentativas (falhas incluídas). */
  repetitions: number;
  /** Meta de tempo por ciclo, em ms. `null` = sem meta. */
  targetMs: number | null;
  pilot: string;
  robotVersion: string;
  notes: string;
}

export interface Attempt {
  id: string;
  durationMs: number;
  status: AttemptStatus;
  /** Início e fim no tempo ativo da sessão (ms). */
  startMs: number;
  endMs: number;
  /** Id de uma categoria de falha ou texto de um motivo personalizado. */
  reason?: string;
  note?: string;
}

export type EndReason = "manual" | "time" | "reps";

/** Sessão finalizada, salva no histórico. */
export interface CycleSession {
  id: string;
  version: 1;
  name: string;
  config: CycleConfig;
  attempts: Attempt[];
  /** Tempo total ativo (sem pausas). */
  activeMs: number;
  startedAt: string;
  endedAt: string;
  endReason: EndReason;
}

export type LiveStatus = "idle" | "running" | "paused";

/**
 * Relógio da sessão. `segmentStart` é um instante de `performance.now()`
 * (só vale nesta carga da página e nunca é salvo); `activeBase` é o tempo
 * ativo acumulado até o início do trecho atual; `attemptStart` é a posição,
 * no tempo ativo, em que a tentativa atual começou.
 */
export interface SessionClock {
  activeBase: number;
  segmentStart: number | null;
  attemptStart: number;
}

export interface LiveSession {
  status: LiveStatus;
  id: string;
  name: string;
  config: CycleConfig;
  attempts: Attempt[];
  clock: SessionClock;
  startedAt: string | null;
}

export interface CyclePrefs {
  sound: boolean;
  wakeLock: boolean;
  /** Motivos de falha criados pela equipe. */
  customReasons: string[];
  settingsOpen: boolean;
}

export interface SessionStats {
  total: number;
  successes: number;
  failures: number;
  incomplete: number;
  /** 0–1; `null` sem tentativas. */
  successRate: number | null;
  mean: number | null;
  median: number | null;
  best: number | null;
  worst: number | null;
  /** Desvio-padrão amostral; só com 3 ou mais sucessos. */
  stdDev: number | null;
  /** Coeficiente de variação (desvio / média), 0–1. */
  cv: number | null;
  activeMs: number;
  /** Sucessos dentro da meta; `null` sem meta. */
  goalsMet: number | null;
  /** Ciclos bem-sucedidos por minuto de tempo ativo (falhas incluídas no tempo). */
  perMinute: number | null;
  bestAttemptId: string | null;
}

export interface Insight {
  id: string;
  tone: "neutral" | "positive" | "attention";
  text: string;
}
