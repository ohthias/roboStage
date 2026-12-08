/**
 * Cycle Test — relógio e transições da sessão, em funções puras.
 *
 * Nada aqui lê o relógio: quem chama passa `now` (um instante de
 * `performance.now()`). Os tempos saem da diferença entre instantes de
 * início, registro, pausa e retomada, nunca de um contador incrementado,
 * então a precisão não depende da frequência de atualização da tela.
 */
import type { Attempt, AttemptStatus, CycleConfig, CycleSession, EndReason, LiveSession, SessionClock } from "../types";
import { autoSessionName } from "./presets";

/** Toques mais rápidos que isso depois do último registro são ignorados (toque duplo acidental). */
export const MIN_ATTEMPT_MS = 150;
/** Ao finalizar, uma tentativa em andamento com pelo menos isso pede decisão (descartar ou registrar). */
export const INCOMPLETE_PROMPT_MS = 1_000;

export const EMPTY_CLOCK: SessionClock = { activeBase: 0, segmentStart: null, attemptStart: 0 };

/** Tempo ativo da sessão no instante `now`. */
export function activeAt(clock: SessionClock, now: number): number {
  return clock.activeBase + (clock.segmentStart == null ? 0 : Math.max(0, now - clock.segmentStart));
}

/** Tempo ativo limitado à janela do modo Por tempo. */
export function boundedActiveAt(live: Pick<LiveSession, "clock" | "config">, now: number): number {
  const active = activeAt(live.clock, now);
  return live.config.mode === "time" ? Math.min(active, live.config.durationMs) : active;
}

/** Duração da tentativa em andamento. */
export function currentAttemptMs(live: Pick<LiveSession, "clock" | "config">, now: number): number {
  return Math.max(0, boundedActiveAt(live, now) - live.clock.attemptStart);
}

/** Tentativas que contam para o limite do modo Por repetição (falhas incluídas). */
export function countedAttempts(attempts: readonly Attempt[]): number {
  return attempts.filter((a) => a.status !== "incomplete").length;
}

export function createIdle(config: CycleConfig, id: string): LiveSession {
  return { status: "idle", id, name: config.name.trim(), config, attempts: [], clock: { ...EMPTY_CLOCK }, startedAt: null };
}

export function startSession(live: LiveSession, now: number, date: Date): LiveSession {
  if (live.status !== "idle") return live;
  return {
    ...live,
    status: "running",
    name: live.config.name.trim() || autoSessionName(live.config.type, date),
    attempts: [],
    clock: { activeBase: 0, segmentStart: now, attemptStart: 0 },
    startedAt: date.toISOString(),
  };
}

export type RegisterResult =
  | { kind: "ok"; live: LiveSession; attempt: Attempt; reachedReps: boolean }
  | { kind: "ignored" }
  | { kind: "time-up" };

/**
 * Registra a tentativa atual como sucesso ou falha e começa a próxima no
 * mesmo instante. Só funciona com o relógio correndo.
 */
export function registerAttempt(live: LiveSession, status: Exclude<AttemptStatus, "incomplete">, now: number, id: string): RegisterResult {
  if (live.status !== "running") return { kind: "ignored" };
  const active = activeAt(live.clock, now);
  if (live.config.mode === "time" && active >= live.config.durationMs) return { kind: "time-up" };
  const duration = active - live.clock.attemptStart;
  if (duration < MIN_ATTEMPT_MS) return { kind: "ignored" };
  const attempt: Attempt = { id, status, durationMs: Math.round(duration), startMs: Math.round(live.clock.attemptStart), endMs: Math.round(active) };
  const attempts = [...live.attempts, attempt];
  const next: LiveSession = { ...live, attempts, clock: { ...live.clock, attemptStart: active } };
  const reachedReps = live.config.mode === "reps" && countedAttempts(attempts) >= live.config.repetitions;
  return { kind: "ok", live: next, attempt, reachedReps };
}

export function pauseSession(live: LiveSession, now: number): LiveSession {
  if (live.status !== "running") return live;
  return { ...live, status: "paused", clock: { ...live.clock, activeBase: activeAt(live.clock, now), segmentStart: null } };
}

export function resumeSession(live: LiveSession, now: number): LiveSession {
  if (live.status !== "paused") return live;
  return { ...live, status: "running", clock: { ...live.clock, segmentStart: now } };
}

/**
 * Desfaz o último registro: a tentativa volta a ser a atual, a partir do
 * início original dela. O tempo já transcorrido desde então continua
 * contando, nada se perde.
 */
export function undoLast(live: LiveSession): LiveSession {
  if (live.status === "idle" || live.attempts.length === 0) return live;
  const last = live.attempts[live.attempts.length - 1];
  return { ...live, attempts: live.attempts.slice(0, -1), clock: { ...live.clock, attemptStart: last.startMs } };
}

export type AttemptPatch = Partial<Pick<Attempt, "status" | "reason" | "note">>;

export function patchAttempt(attempts: readonly Attempt[], id: string, patch: AttemptPatch): Attempt[] {
  return attempts.map((a) => {
    if (a.id !== id) return a;
    const next: Attempt = { ...a, ...patch };
    // Motivo só faz sentido em falha: ao virar sucesso, sai.
    if (next.status === "success") delete next.reason;
    if (next.reason === "") delete next.reason;
    if (next.note === "") delete next.note;
    return next;
  });
}

export function removeAttempt(attempts: readonly Attempt[], id: string): Attempt[] {
  return attempts.filter((a) => a.id !== id);
}

/** O modo Por tempo chegou ao fim da janela? */
export function timeIsUp(live: LiveSession, now: number): boolean {
  return live.status === "running" && live.config.mode === "time" && activeAt(live.clock, now) >= live.config.durationMs;
}

/** Quanto falta (ms) para o fim da janela, ou `null` fora do modo Por tempo. */
export function timeRemaining(live: LiveSession, now: number): number | null {
  if (live.config.mode !== "time") return null;
  return Math.max(0, live.config.durationMs - activeAt(live.clock, now));
}

export type IncompleteChoice = "discard" | "incomplete";

/**
 * Encerra a sessão. A tentativa em andamento nunca vira sucesso: é
 * descartada ou registrada como incompleta, conforme a escolha.
 * Devolve `null` quando não sobra nenhuma tentativa (nada a salvar).
 */
export function finishSession(
  live: LiveSession,
  now: number,
  choice: IncompleteChoice,
  endReason: EndReason,
  endedAt: Date,
): CycleSession | null {
  if (live.status === "idle" || !live.startedAt) return null;
  const end = Math.round(boundedActiveAt(live, now));
  const attempts = [...live.attempts];
  const tail = end - live.clock.attemptStart;
  if (choice === "incomplete" && tail > 0) {
    attempts.push({ id: `${live.id}-tail`, status: "incomplete", durationMs: Math.round(tail), startMs: Math.round(live.clock.attemptStart), endMs: end });
  }
  if (attempts.length === 0) return null;
  // Por tempo: a janela inteira é o tempo ativo. Nos outros modos, um trecho
  // descartado não entra no tempo ativo (não foi um ciclo nem uma falha).
  const lastEnd = attempts[attempts.length - 1].endMs;
  const activeMs = live.config.mode === "time" ? end : choice === "incomplete" ? end : lastEnd;
  return {
    id: live.id,
    version: 1,
    name: live.name || autoSessionName(live.config.type, new Date(live.startedAt)),
    config: live.config,
    attempts,
    activeMs: Math.max(activeMs, lastEnd),
    startedAt: live.startedAt,
    endedAt: endedAt.toISOString(),
    endReason,
  };
}

/** Foto da sessão para salvar: o relógio vira tempo acumulado (sem instante de `performance.now()`). */
export function snapshotLive(live: LiveSession, now: number): LiveSession {
  return { ...live, clock: { activeBase: Math.round(boundedActiveAt(live, now)), segmentStart: null, attemptStart: live.clock.attemptStart } };
}

/**
 * Sessão recuperada depois de recarregar: volta pausada, com o tempo ativo
 * que estava salvo. O período com a página fechada não conta.
 */
export function recoverLive(saved: LiveSession): LiveSession {
  return { ...saved, status: "paused", clock: { ...saved.clock, segmentStart: null } };
}
