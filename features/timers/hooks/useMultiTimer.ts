"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";

import { playSound, type SoundType } from "@/lib/audio";
import { derive, endOf, initialState, newId, reducer, snapshot, toTemplate, type Action, type Derived } from "@/features/timers/lib/multi/engine";
import { loadPanels, loadState, savePanels, saveState } from "@/features/timers/lib/multi/storage";
import type { MultiKind, MultiPrefs, MultiTimer, SavedPanel, TimerTemplate } from "@/features/timers/lib/multi/types";

/* ------------------------------------------------------------------ */
/*  useMultiTimer — estado, relógio central, avisos e persistência.    */
/*                                                                     */
/*  · Um único requestAnimationFrame atualiza a tela de todos.         */
/*  · O tempo vem de performance.now(); a tela só lê, não conta.       */
/*  · Cada fim é processado uma vez (FINISH só age em quem roda).      */
/*  · Avisos detectados com atraso (aba em segundo plano) ficam só     */
/*    no visual: o navegador pode suspender a página e o áudio.        */
/* ------------------------------------------------------------------ */

const FRAME_MS = 33; // ~30 quadros/s bastam para os centésimos
const SAVE_EVERY_MS = 1000;
const LATE_MS = 2000; // aviso mais atrasado que isso não toca
const SOUND_GAP_MS = 350; // vários avisos juntos viram um som só
const JUST_DONE_MS = 4000;

const SOUND_PRIORITY: Record<SoundType, number> = { end: 4, cycle: 3, warning: 2, go: 1, start: 1, tick: 0, fail: 0, goal: 0 };

type Prev = Pick<Derived, "displayMs" | "rep" | "phase" | "completedReps">;

export function useMultiTimer() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [now, setNow] = useState(0);
  // reducer (e não useState) para carregar do localStorage dentro do efeito
  const [meta, setMeta] = useReducer(
    (m: { loaded: boolean; panels: SavedPanel[] }, patch: Partial<{ loaded: boolean; panels: SavedPanel[] }>) => ({ ...m, ...patch }),
    { loaded: false, panels: [] },
  );
  const { loaded, panels } = meta;
  const [justDone, setJustDone] = useState<Record<string, number>>({});

  const stateRef = useRef(state);
  const prevRef = useRef(new Map<string, Prev>());
  const lastSaveRef = useRef(0);
  const lastSoundRef = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /* ================= CARREGAR ================= */
  useEffect(() => {
    const saved = loadState();
    if (saved && saved.timers.length > 0) dispatch({ type: "HYDRATE", state: saved });
    else if (saved) dispatch({ type: "PREFS", patch: saved.prefs });
    setMeta({ panels: loadPanels(), loaded: true });
  }, []);

  /* ================= SALVAR ================= */
  const persist = useCallback(() => {
    saveState(snapshot(stateRef.current, performance.now()));
    lastSaveRef.current = performance.now();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    saveState(snapshot(state, performance.now()));
    lastSaveRef.current = performance.now();
  }, [state, loaded]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") persist();
    };
    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [persist]);

  /* ================= SOM ================= */
  const play = useCallback((sounds: SoundType[]) => {
    if (!sounds.length || stateRef.current.prefs.muted) return;
    const t = performance.now();
    if (t - lastSoundRef.current < SOUND_GAP_MS) return;
    const top = [...sounds].sort((a, b) => SOUND_PRIORITY[b] - SOUND_PRIORITY[a])[0];
    lastSoundRef.current = t;
    playSound(top);
  }, []);

  /* ================= EVENTOS ================= */
  const check = useCallback(
    (at: number) => {
      const sounds: SoundType[] = [];
      const finished: string[] = [];
      const prevs = prevRef.current;
      const alive = new Set<string>();

      for (const t of stateRef.current.timers) {
        if (t.status !== "running") continue;
        alive.add(t.id);
        const d = derive(t, at);
        const prev = prevs.get(t.id);
        const audible = t.sound.enabled;

        if (d.finished) {
          finished.push(t.id);
          if (audible && d.elapsed - endOf(t) <= LATE_MS) sounds.push("end");
        } else if (prev) {
          // repetição concluída (uma de cada vez; saltos = aba suspensa)
          if (t.kind === "interval" && d.completedReps === prev.completedReps + 1 && audible) sounds.push("cycle");

          // aviso de tempo restante, na fase de trabalho
          const warn = t.sound.warnAtMs;
          if (
            audible &&
            warn > 0 &&
            warn < t.durationMs &&
            d.phase === "work" &&
            prev.phase === "work" &&
            prev.rep === d.rep &&
            prev.displayMs > warn &&
            d.displayMs <= warn &&
            warn - d.displayMs <= LATE_MS
          ) {
            sounds.push("warning");
          }
        }
        prevs.set(t.id, { displayMs: d.displayMs, rep: d.rep, phase: d.phase, completedReps: d.completedReps });
      }

      for (const id of [...prevs.keys()]) if (!alive.has(id)) prevs.delete(id);

      if (finished.length) {
        finished.forEach((id) => {
          prevs.delete(id);
          dispatch({ type: "FINISH", id });
        });
        const stamp = Date.now();
        setJustDone((j) => ({ ...j, ...Object.fromEntries(finished.map((id) => [id, stamp])) }));
      }
      play(sounds);

      if (at - lastSaveRef.current > SAVE_EVERY_MS) persist();
    },
    [play, persist],
  );

  /* ================= RELÓGIO CENTRAL ================= */
  const anyRunning = state.timers.some((t) => t.status === "running");

  useEffect(() => {
    if (!anyRunning) return;
    let raf = 0;
    let last = 0;
    const frame = () => {
      const t = performance.now();
      if (t - last >= FRAME_MS) {
        last = t;
        setNow(t);
        check(t);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // rAF para em aba oculta: um verificador lento só para disparar os fins.
    const bg = window.setInterval(() => {
      if (document.hidden) check(performance.now());
    }, 1000);
    const onVisible = () => {
      if (!document.hidden) {
        const t = performance.now();
        setNow(t);
        check(t);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(bg);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [anyRunning, check]);

  // limpa o destaque de "acabou de concluir"
  useEffect(() => {
    const ids = Object.keys(justDone);
    if (!ids.length) return;
    const id = window.setTimeout(() => {
      const cut = Date.now() - JUST_DONE_MS;
      setJustDone((j) => Object.fromEntries(Object.entries(j).filter(([, v]) => v > cut)));
    }, JUST_DONE_MS);
    return () => clearTimeout(id);
  }, [justDone]);

  /* ================= AÇÕES ================= */
  const soundOnStart = useCallback(
    (willStart: MultiTimer[]) => {
      if (willStart.some((t) => t.sound.enabled)) play(["go"]);
    },
    [play],
  );

  const actions = useMemo(() => {
    const stamp = () => {
      const t = performance.now();
      setNow(t);
      return t;
    };
    return {
      add: (tpl: Partial<TimerTemplate> & { kind: MultiKind }) => dispatch({ type: "ADD", tpl }),
      remove: (id: string) => dispatch({ type: "REMOVE", id }),
      duplicate: (id: string) => dispatch({ type: "DUPLICATE", id }),
      update: (id: string, patch: Partial<TimerTemplate>, reset?: boolean) => dispatch({ type: "UPDATE", id, patch, reset }),
      patch: (id: string, patch: Extract<Action, { type: "PATCH" }>["patch"]) => dispatch({ type: "PATCH", id, patch }),
      toggle: (id: string) => {
        const t = stateRef.current.timers.find((x) => x.id === id);
        if (!t || t.status === "done") return;
        if (t.status !== "running") soundOnStart([t]);
        dispatch({ type: "TOGGLE", id, now: stamp() });
      },
      reset: (id: string) => dispatch({ type: "RESET", id }),
      lap: (id: string) => {
        const t = stateRef.current.timers.find((x) => x.id === id);
        if (t?.sound.enabled) play(["cycle"]);
        dispatch({ type: "LAP", id, now: stamp() });
      },
      startAll: () => {
        soundOnStart(stateRef.current.timers.filter((t) => t.inGroup && t.status === "idle"));
        dispatch({ type: "START_ALL", now: stamp() });
      },
      pauseAll: () => dispatch({ type: "PAUSE_ALL", now: stamp() }),
      resumeAll: () => {
        soundOnStart(stateRef.current.timers.filter((t) => t.inGroup && t.status === "paused"));
        dispatch({ type: "RESUME_ALL", now: stamp() });
      },
      resetAll: () => dispatch({ type: "RESET_ALL" }),
      move: (id: string, to: number) => dispatch({ type: "MOVE", id, to }),
      load: (templates: TimerTemplate[]) => {
        prevRef.current.clear();
        dispatch({ type: "LOAD", templates });
      },
      setPrefs: (patch: Partial<MultiPrefs>) => dispatch({ type: "PREFS", patch }),
    };
  }, [play, soundOnStart]);

  /* ================= PAINÉIS SALVOS ================= */
  const savePanel = useCallback(
    (name: string) => {
      const panel: SavedPanel = {
        id: newId(),
        name: name.trim().slice(0, 60) || "Meu painel",
        savedAt: Date.now(),
        timers: stateRef.current.timers.map(toTemplate),
      };
      const next = [panel, ...panels];
      savePanels(next);
      setMeta({ panels: next });
    },
    [panels],
  );

  const deletePanel = useCallback(
    (id: string) => {
      const next = panels.filter((p) => p.id !== id);
      savePanels(next);
      setMeta({ panels: next });
    },
    [panels],
  );

  /* ================= RESUMO ================= */
  const summary = useMemo(() => {
    const group = state.timers.filter((t) => t.inGroup);
    return {
      running: state.timers.filter((t) => t.status === "running").length,
      paused: state.timers.filter((t) => t.status === "paused").length,
      done: state.timers.filter((t) => t.status === "done").length,
      group: group.length,
      canStart: group.some((t) => t.status === "idle"),
      canPause: group.some((t) => t.status === "running"),
      canResume: group.some((t) => t.status === "paused"),
      canReset: group.some((t) => t.status !== "idle"),
    };
  }, [state.timers]);

  return { state, now, loaded, anyRunning, summary, justDone, actions, panels, savePanel, deletePanel };
}

export type MultiTimerApi = ReturnType<typeof useMultiTimer>;
