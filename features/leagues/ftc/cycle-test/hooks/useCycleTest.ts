"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "nanoid";

import { playSound, unlockAudio, type SoundType } from "@/lib/audio";

import type { AttemptStatus, CycleConfig, CyclePrefs, CycleSession, EndReason, LiveSession } from "../types";
import { DEFAULT_CONFIG, DEFAULT_PREFS } from "../lib/presets";
import {
  INCOMPLETE_PROMPT_MS,
  createIdle,
  currentAttemptMs,
  finishSession,
  patchAttempt,
  pauseSession,
  recoverLive,
  registerAttempt,
  removeAttempt,
  resumeSession,
  snapshotLive,
  startSession,
  timeIsUp,
  timeRemaining,
  undoLast,
  type AttemptPatch,
  type IncompleteChoice,
} from "../lib/session";
import { isGoalMet } from "../lib/stats";
import { MAX_SESSIONS } from "../lib/schema";
import { loadConfig, loadHistory, loadLive, loadPrefs, saveConfig, saveHistory, saveLive, savePrefs } from "../lib/storage";

export type PendingFinish = { reason: EndReason; tailMs: number; canCancel: boolean; resumeOnCancel: boolean };

export type CycleFeedback = { kind: "success" | "failure" | "goal" | "undo"; key: number };

/** Salva a sessão em andamento no máximo a cada 1 s enquanto corre. */
const AUTOSAVE_MS = 1000;

/**
 * Controlador do Cycle Test: sessão ao vivo, configuração, preferências,
 * histórico e persistência. O estado da sessão fica também num ref para que
 * atalhos e temporizadores sempre leiam o valor atual (sem closures velhas).
 */
export type CycleTestOptions = {
  /** Sessão finalizada (`null` quando não havia tentativa para salvar). */
  onFinished?: (session: CycleSession | null) => void;
  /** O navegador recusou gravar (cheio, bloqueado, modo privado…). */
  onStorageError?: () => void;
};

export function useCycleTest(options: CycleTestOptions = {}) {
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });
  const [prefs, setPrefs] = useState<CyclePrefs>(DEFAULT_PREFS);
  const [config, setConfigState] = useState<CycleConfig>(DEFAULT_CONFIG);
  const [history, setHistory] = useState<CycleSession[]>([]);
  const [live, setLiveState] = useState<LiveSession>(() => createIdle(DEFAULT_CONFIG, "pending"));
  const [loaded, setLoaded] = useState(false);
  const [recovery, setRecovery] = useState<LiveSession | null>(null);
  const [pendingFinish, setPendingFinish] = useState<PendingFinish | null>(null);
  const [feedback, setFeedback] = useState<CycleFeedback | null>(null);

  const liveRef = useRef(live);
  const prefsRef = useRef(prefs);
  const pendingRef = useRef(pendingFinish);
  const lastSave = useRef(0);
  const storageWarned = useRef(false);
  const storageFailed = useCallback(() => {
    // Avisa uma vez por visita; os registros continuam na memória.
    if (storageWarned.current) return;
    storageWarned.current = true;
    optionsRef.current.onStorageError?.();
  }, []);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  useEffect(() => {
    pendingRef.current = pendingFinish;
  }, [pendingFinish]);

  const commitLive = useCallback((next: LiveSession) => {
    liveRef.current = next;
    setLiveState(next);
  }, []);

  const sound = useCallback((type: SoundType) => {
    if (prefsRef.current.sound) playSound(type);
  }, []);

  const pulse = useCallback((kind: CycleFeedback["kind"]) => setFeedback({ kind, key: performance.now() }), []);

  /* ------------------------------------------------------------ carregar */
  useEffect(() => {
    // Lê o storage só no cliente, depois da hidratação (o servidor renderiza o estado padrão).
    const p = loadPrefs();
    const c = loadConfig();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do storage ao montar
    setPrefs(p);
    setConfigState(c);
    setHistory(loadHistory());
    commitLive(createIdle(c, nanoid(12)));
    const saved = loadLive();
    if (saved && saved.attempts.length + saved.clock.activeBase > 0) setRecovery(saved);
    setLoaded(true);
  }, [commitLive]);

  /* ------------------------------------------------------------- salvar */
  const persistLive = useCallback((force = false) => {
    if (!loaded) return;
    const now = performance.now();
    if (!force && now - lastSave.current < AUTOSAVE_MS) return;
    lastSave.current = now;
    const current = liveRef.current;
    if (!saveLive(current.status === "idle" ? null : snapshotLive(current, now))) storageFailed();
  }, [loaded, storageFailed]);

  useEffect(() => {
    // Enquanto a pessoa não decide sobre a sessão recuperável, não sobrescreve.
    if (loaded && !recovery) persistLive(true);
  }, [live.status, live.attempts, live.clock.attemptStart, loaded, recovery, persistLive]);

  useEffect(() => {
    if (!loaded || live.status !== "running" || recovery) return;
    const id = window.setInterval(() => persistLive(true), AUTOSAVE_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") persistLive(true);
    };
    const onPageHide = () => persistLive(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [loaded, live.status, recovery, persistLive]);

  useEffect(() => {
    if (loaded && !saveHistory(history)) storageFailed();
  }, [history, loaded, storageFailed]);
  useEffect(() => {
    if (loaded) savePrefs(prefs);
  }, [prefs, loaded]);
  useEffect(() => {
    if (loaded) saveConfig(config);
  }, [config, loaded]);

  /* ------------------------------------------------------ configuração */
  const setConfig = useCallback(
    (patch: Partial<CycleConfig> | ((c: CycleConfig) => CycleConfig)) => {
      setConfigState((prev) => {
        const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
        if (liveRef.current.status === "idle") commitLive({ ...liveRef.current, config: next, name: next.name.trim() });
        return next;
      });
    },
    [commitLive],
  );

  const updatePrefs = useCallback((patch: Partial<CyclePrefs>) => setPrefs((p) => ({ ...p, ...patch })), []);

  const addCustomReason = useCallback((label: string) => {
    const clean = label.trim().slice(0, 60);
    if (!clean) return null;
    setPrefs((p) => (p.customReasons.includes(clean) ? p : { ...p, customReasons: [...p.customReasons, clean].slice(-30) }));
    return clean;
  }, []);

  /* ------------------------------------------------------- finalização */
  const complete = useCallback(
    (choice: IncompleteChoice, reason: EndReason) => {
      const current = liveRef.current;
      setPendingFinish(null);
      if (current.status === "idle") return null;
      const session = finishSession(current, performance.now(), choice, reason, new Date());
      commitLive(createIdle(config, nanoid(12)));
      saveLive(null);
      sound("end");
      if (session) {
        setHistory((h) => [session, ...h.filter((s) => s.id !== session.id)].slice(0, MAX_SESSIONS));
      }
      optionsRef.current.onFinished?.(session);
      return session;
    },
    [commitLive, config, sound],
  );

  /** Pede o encerramento: congela o relógio e, se houver ciclo em andamento, pergunta o que fazer com ele. */
  const requestFinish = useCallback(
    (reason: EndReason = "manual") => {
      const current = liveRef.current;
      if (current.status === "idle" || pendingRef.current) return;
      const now = performance.now();
      const wasRunning = current.status === "running";
      const frozen = pauseSession(current, now);
      commitLive(frozen);
      const tail = currentAttemptMs(frozen, now);
      if (reason === "reps" || tail < INCOMPLETE_PROMPT_MS) {
        complete("discard", reason);
        return;
      }
      setPendingFinish({ reason, tailMs: tail, canCancel: reason === "manual", resumeOnCancel: wasRunning });
    },
    [commitLive, complete],
  );

  const cancelFinish = useCallback(() => {
    const p = pendingRef.current;
    if (!p || !p.canCancel) return;
    setPendingFinish(null);
    if (p.resumeOnCancel) commitLive(resumeSession(liveRef.current, performance.now()));
  }, [commitLive]);

  /* ------------------------------------------------------------ ações */
  const start = useCallback(() => {
    const current = liveRef.current;
    if (current.status !== "idle" || recovery) return;
    void unlockAudio().catch(() => {});
    commitLive(startSession({ ...current, config, id: nanoid(12) }, performance.now(), new Date()));
    sound("go");
  }, [commitLive, config, recovery, sound]);

  const register = useCallback(
    (status: Exclude<AttemptStatus, "incomplete">) => {
      const current = liveRef.current;
      if (pendingRef.current) return;
      const r = registerAttempt(current, status, performance.now(), nanoid(10));
      if (r.kind === "time-up") {
        requestFinish("time");
        return;
      }
      if (r.kind !== "ok") return;
      commitLive(r.live);
      const goal = isGoalMet(r.attempt, r.live.config.targetMs);
      sound(status === "failure" ? "fail" : goal ? "goal" : "cycle");
      pulse(status === "failure" ? "failure" : goal ? "goal" : "success");
      if (r.reachedReps) requestFinish("reps");
    },
    [commitLive, pulse, requestFinish, sound],
  );

  const togglePause = useCallback(() => {
    const current = liveRef.current;
    if (pendingRef.current) return;
    const now = performance.now();
    if (current.status === "running") commitLive(pauseSession(current, now));
    else if (current.status === "paused") commitLive(resumeSession(current, now));
  }, [commitLive]);

  const undo = useCallback(() => {
    const current = liveRef.current;
    if (pendingRef.current || current.status === "idle" || !current.attempts.length) return;
    commitLive(undoLast(current));
    pulse("undo");
  }, [commitLive, pulse]);

  const primary = useCallback(() => {
    const s = liveRef.current.status;
    if (s === "idle") start();
    else if (s === "running") register("success");
  }, [register, start]);

  /** Edição de tentativas: na sessão ao vivo (sessionId nulo) ou numa sessão do histórico. */
  const editAttempt = useCallback(
    (sessionId: string | null, attemptId: string, patch: AttemptPatch) => {
      if (!sessionId) {
        const current = liveRef.current;
        commitLive({ ...current, attempts: patchAttempt(current.attempts, attemptId, patch) });
        return;
      }
      setHistory((h) => h.map((s) => (s.id === sessionId ? { ...s, attempts: patchAttempt(s.attempts, attemptId, patch) } : s)));
    },
    [commitLive],
  );

  const deleteAttempt = useCallback(
    (sessionId: string | null, attemptId: string) => {
      if (!sessionId) {
        const current = liveRef.current;
        commitLive({ ...current, attempts: removeAttempt(current.attempts, attemptId) });
        return;
      }
      setHistory((h) =>
        h.flatMap((s) => {
          if (s.id !== sessionId) return [s];
          const attempts = removeAttempt(s.attempts, attemptId);
          return attempts.length ? [{ ...s, attempts }] : [];
        }),
      );
    },
    [commitLive],
  );

  /* -------------------------------------------------------- recuperação */
  const acceptRecovery = useCallback(() => {
    if (!recovery) return;
    const back = recoverLive(recovery);
    setConfigState(back.config);
    commitLive(back);
    setRecovery(null);
  }, [commitLive, recovery]);

  const discardRecovery = useCallback(() => {
    setRecovery(null);
    saveLive(null);
  }, []);

  /* ------------------------------------------------------------ histórico */
  const updateSession = useCallback((id: string, patch: Partial<Pick<CycleSession, "name">> & { notes?: string }) => {
    setHistory((h) =>
      h.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s };
        if (patch.name !== undefined) next.name = patch.name.trim().slice(0, 120) || s.name;
        if (patch.notes !== undefined) next.config = { ...s.config, notes: patch.notes.slice(0, 2000) };
        return next;
      }),
    );
  }, []);

  const deleteSession = useCallback((id: string) => setHistory((h) => h.filter((s) => s.id !== id)), []);

  /** Repetir: mesmas configurações, nova sessão; os resultados originais ficam intactos. */
  const repeatSession = useCallback(
    (session: CycleSession) => {
      if (liveRef.current.status !== "idle") return false;
      const next: CycleConfig = { ...session.config, notes: "" };
      setConfigState(next);
      commitLive(createIdle(next, nanoid(12)));
      return true;
    },
    [commitLive],
  );

  const importSessions = useCallback(
    (sessions: CycleSession[]) => {
      const ids = new Set(history.map((s) => s.id));
      // Mesmo id já salvo: entra como cópia, sem apagar o original.
      const incoming = sessions.map((s) => {
        const copy = ids.has(s.id) ? { ...s, id: nanoid(12) } : s;
        ids.add(copy.id);
        return copy;
      });
      setHistory([...incoming, ...history].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, MAX_SESSIONS));
      return incoming.length;
    },
    [history],
  );

  /* ----------------------------------------------- fim automático (tempo) */
  useEffect(() => {
    if (live.status !== "running" || live.config.mode !== "time") return;
    const check = () => {
      if (timeIsUp(liveRef.current, performance.now())) requestFinish("time");
    };
    const remaining = timeRemaining(live, performance.now()) ?? 0;
    // O registro é limitado à janela; o temporizador só dispara o encerramento.
    const id = window.setTimeout(check, Math.max(0, remaining) + 5);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [live, requestFinish]);

  const sessionsById = useMemo(() => new Map(history.map((s) => [s.id, s])), [history]);

  return {
    loaded,
    prefs,
    updatePrefs,
    addCustomReason,
    config,
    setConfig,
    live,
    history,
    sessionsById,
    recovery,
    acceptRecovery,
    discardRecovery,
    pendingFinish,
    cancelFinish,
    complete,
    requestFinish,
    start,
    register,
    togglePause,
    undo,
    primary,
    editAttempt,
    deleteAttempt,
    updateSession,
    deleteSession,
    repeatSession,
    importSessions,
    feedback,
  };
}

export type CycleController = ReturnType<typeof useCycleTest>;
