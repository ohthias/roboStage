"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveThinkLab } from "../actions/thinklab";
import { pruneOutlines } from "../lib/edit";
import type { Board } from "../types";

export type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";

type Change = Board | ((b: Board) => Board);
const resolve = (change: Change, now: Board) => (typeof change === "function" ? change(now) : change);

const HISTORY = 100;
const DELAY = 900;

/**
 * O quadro aberto: conteúdo, desfazer e salvamento automático.
 *
 * - `commit`: uma ação, um passo no desfazer.
 * - `begin` + `live` + `end`: arraste ou digitação; vira um passo só, e nenhum se nada mudou.
 *
 * O salvamento é um de cada vez: mudança feita enquanto salva vai na próxima volta.
 */
export function useBoard(id: string, initial: Board, initialVersion: string) {
  const [board, setBoard] = useState(initial);
  const ref = useRef(initial);
  const past = useRef<Board[]>([]);
  const future = useRef<Board[]>([]);
  const before = useRef<Board | null>(null);
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });

  const saved = useRef(initial);
  const version = useRef(initialVersion);
  const busy = useRef<Promise<boolean> | null>(null);
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<string | null>(null);

  const show = useCallback((next: Board) => {
    ref.current = next;
    setBoard(next);
  }, []);
  const count = useCallback(() => setSteps({ undo: past.current.length, redo: future.current.length }), []);
  const push = useCallback(
    (previous: Board) => {
      past.current.push(previous);
      if (past.current.length > HISTORY) past.current.shift();
      future.current = [];
      count();
    },
    [count],
  );

  /** O quadro como está agora, para usar dentro de eventos. */
  const latest = useCallback(() => ref.current, []);

  const live = useCallback((change: Change) => show(resolve(change, ref.current)), [show]);
  const begin = useCallback(() => {
    before.current ??= ref.current;
  }, []);
  const end = useCallback(() => {
    const start = before.current;
    before.current = null;
    if (start && start !== ref.current) push(start);
  }, [push]);
  const cancel = useCallback(() => {
    if (before.current) show(before.current);
    before.current = null;
  }, [show]);
  const commit = useCallback(
    (change: Change) => {
      const open = before.current;
      const next = pruneOutlines(resolve(change, ref.current));
      if (next === ref.current) return;
      if (!open) push(ref.current);
      show(next);
    },
    [push, show],
  );

  const travel = useCallback(
    (from: { current: Board[] }, to: { current: Board[] }) => {
      if (before.current) return;
      const next = from.current.pop();
      if (!next) return;
      to.current.push(ref.current);
      show(next);
      count();
    },
    [count, show],
  );
  const undo = useCallback(() => travel(past, future), [travel]);
  const redo = useCallback(() => travel(future, past), [travel]);

  /** Salva até alcançar o que está na tela. `force` passa por cima da versão de outra pessoa. */
  const save = useCallback(
    function run(force = false): Promise<boolean> {
      if (busy.current) return busy.current.then(() => (saved.current === ref.current && !force ? true : run(force)));
      if (saved.current === ref.current && !force) return Promise.resolve(true);
      const sending = ref.current;
      setState("saving");
      const request = saveThinkLab(id, sending, force ? null : version.current)
        .then((r) => {
          if (!r.ok) {
            setError(r.error);
            setState("error");
            return false;
          }
          if (r.data.conflict) {
            setState("conflict");
            return false;
          }
          version.current = r.data.updatedAt;
          saved.current = sending;
          setError(null);
          setState(ref.current === sending ? "saved" : "dirty");
          return true;
        })
        .catch(() => {
          setError("Sem conexão com o RoboStage. O quadro continua aqui; tentamos de novo na próxima mudança.");
          setState("error");
          return false;
        })
        .finally(() => {
          busy.current = null;
        });
      busy.current = request;
      return request;
    },
    [id],
  );

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (board === saved.current || stateRef.current === "conflict") return;
    setState((s) => (s === "saving" ? s : "dirty"));
    const timer = window.setTimeout(() => void save(), DELAY);
    return () => window.clearTimeout(timer);
  }, [board, save]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current === ref.current || stateRef.current === "conflict") return;
      void save();
      e.preventDefault();
    };
    const hide = () => {
      if (document.visibilityState === "hidden" && saved.current !== ref.current && stateRef.current !== "conflict") void save();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
      // Saiu pela navegação do painel antes do prazo: salva o que faltou.
      if (saved.current !== ref.current && stateRef.current !== "conflict") void save();
    };
  }, [save]);

  return { board, latest, commit, begin, live, end, cancel, undo, redo, canUndo: steps.undo > 0, canRedo: steps.redo > 0, save, state, error };
}

export type BoardApi = ReturnType<typeof useBoard>;
