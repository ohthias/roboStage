"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FromSim, ToSim } from "../lib/sim/protocol";
import type { Frame, RunSummary, SimConfig } from "../lib/sim/runner";

export type SimStatus = "idle" | "running" | "paused" | "ended" | "crashed";
/** sem resposta por este tempo, o worker é encerrado */
const HANG_MS = 5000;
const MAX_LOG = 300;
/** rastro guardado: as voltas mais recentes, e o começo de uma volta longa sai quando ela enche */
const MAX_LAPS = 12;
const MAX_TRAIL = 3000;

export interface TrailPoint {
  x: number;
  y: number;
  z: number;
}

/** Quadro atual, trilha e mensagens. Fica fora do React para não redesenhar a página toda a cada quadro. */
export class SimStore {
  frame: Frame | null = null;
  trail: TrailPoint[][] = [];
  log: { id: number; t: number; text: string }[] = [];
  private seq = 0;
  private listeners = new Set<() => void>();
  private failures = 0;

  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  };
  private emit() {
    this.listeners.forEach((f) => f());
  }
  reset() {
    this.frame = null;
    this.trail = [];
    this.log = [];
    this.failures = 0;
    this.emit();
  }
  push(frame: Frame) {
    this.frame = frame;
    // cada volta ao checkpoint começa um traço novo
    if (!this.trail.length || frame.failures.length > this.failures) this.trail = [...this.trail, []].slice(-MAX_LAPS);
    this.failures = frame.failures.length;
    const cur = this.trail[this.trail.length - 1];
    const last = cur[cur.length - 1];
    const { x, y, z } = frame.pose;
    if (!last || Math.hypot(last.x - x, last.y - y) > 12) this.trail = [...this.trail.slice(0, -1), [...cur.slice(-MAX_TRAIL + 1), { x, y, z }]];
    if (frame.messages.length) this.log = [...this.log, ...frame.messages.map((m) => ({ ...m, id: ++this.seq }))].slice(-MAX_LOG);
    this.emit();
  }
}

/** lê algo do quadro; `every` limita as atualizações (painéis de texto não precisam de 60 por segundo) */
export function useSim<T>(store: SimStore, pick: (s: SimStore) => T, every = 0): T {
  const cache = useRef<{ at: number; v: T; end: unknown } | null>(null);
  const get = () => {
    const now = performance.now();
    const c = cache.current;
    if (c && every && store.frame && now - c.at < every && c.end === store.frame.end) return c.v;
    const v = pick(store);
    if (c && Object.is(c.v, v)) return c.v;
    cache.current = { at: now, v, end: store.frame?.end };
    return v;
  };
  const subscribe = useCallback(
    (f: () => void) => {
      if (!every) return store.subscribe(f);
      let late: ReturnType<typeof setTimeout> | undefined;
      const off = store.subscribe(() => {
        f();
        // ao pausar, o último valor não pode ficar preso no limite de atualizações
        clearTimeout(late);
        late = setTimeout(f, every + 5);
      });
      return () => {
        clearTimeout(late);
        off();
      };
    },
    [store, every],
  );
  return useSyncExternalStore(subscribe, get, () => pick(store));
}

export function useSimulation() {
  const [store] = useState(() => new SimStore());
  const [status, setStatus] = useState<SimStatus>("idle");
  const [crash, setCrash] = useState<string | null>(null);
  const worker = useRef<Worker | null>(null);
  const heard = useRef(0);

  const kill = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);
  useEffect(() => kill, [kill]);

  const send = (m: ToSim) => worker.current?.postMessage(m);

  const load = useCallback(
    (config: SimConfig) => {
      kill();
      store.reset();
      setCrash(null);
      const w = new Worker(new URL("../lib/sim/sim.worker.ts", import.meta.url), { type: "module" });
      worker.current = w;
      heard.current = performance.now();
      const fail = (message: string) => {
        if (worker.current !== w) return;
        kill();
        setCrash(message);
        setStatus("crashed");
      };
      w.onmessage = (e: MessageEvent<FromSim>) => {
        if (worker.current !== w) return;
        heard.current = performance.now();
        if (e.data.type === "crash") return fail(e.data.message);
        if (e.data.type !== "frame") return;
        store.push(e.data.frame);
        if (e.data.frame.end) setStatus("ended");
      };
      w.onerror = () => fail("Não foi possível iniciar a simulação neste navegador.");
      w.postMessage({ type: "load", config } satisfies ToSim);
    },
    [kill, store],
  );

  // vigia: se o worker parar de responder, encerra em vez de deixar a tela esperando
  useEffect(() => {
    if (status !== "running") return;
    heard.current = performance.now();
    const id = setInterval(() => {
      if (document.hidden) heard.current = performance.now();
      else if (performance.now() - heard.current > HANG_MS) {
        kill();
        setCrash("A simulação parou de responder e foi encerrada.");
        setStatus("crashed");
      }
    }, 1000);
    return () => clearInterval(id);
  }, [status, kill]);

  return {
    store,
    status,
    crash,
    load,
    run: (speed: number) => {
      setStatus("running");
      send({ type: "run", speed });
    },
    setSpeed: (speed: number) => status === "running" && send({ type: "run", speed }),
    pause: () => {
      setStatus("paused");
      send({ type: "pause" });
    },
    step: () => {
      setStatus("paused");
      send({ type: "step" });
    },
    /** falha declarada pelo capitão */
    declareFailure: () => send({ type: "fail" }),
    stop: () => {
      kill();
      store.reset();
      setCrash(null);
      setStatus("idle");
    },
  };
}

export interface Batch {
  total: number;
  results: RunSummary[];
  error: string | null;
}

/** várias rodadas seguidas, sem desenhar, num worker à parte: a rodada da tela continua de pé */
export function useBatch() {
  const [batch, setBatch] = useState<Batch | null>(null);
  const worker = useRef<Worker | null>(null);
  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  const clear = useCallback(() => {
    stop();
    setBatch(null);
  }, [stop]);
  const start = useCallback(
    (config: SimConfig, seeds: number[]) => {
      stop();
      setBatch({ total: seeds.length, results: [], error: null });
      const w = new Worker(new URL("../lib/sim/sim.worker.ts", import.meta.url), { type: "module" });
      worker.current = w;
      const fail = (error: string) => {
        if (worker.current !== w) return;
        stop();
        setBatch((b) => b && { ...b, error });
      };
      w.onmessage = (e: MessageEvent<FromSim>) => {
        if (worker.current !== w) return;
        if (e.data.type === "crash") return fail(e.data.message);
        if (e.data.type !== "batch") return;
        const { results } = e.data;
        setBatch((b) => b && { ...b, results });
        if (results.length >= seeds.length) stop();
      };
      w.onerror = () => fail("Não foi possível iniciar a simulação neste navegador.");
      w.postMessage({ type: "batch", config, seeds } satisfies ToSim);
    },
    [stop],
  );
  return { batch, start, clear };
}
