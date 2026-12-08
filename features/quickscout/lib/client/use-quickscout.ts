"use client";

/**
 * Busca de dados no navegador. Só fala com os endpoints internos
 * (/api/quickscout/*) — nunca com a FIRST.
 *
 * - cancela requisições obsoletas (AbortController);
 * - atualiza sozinho no intervalo sugerido pelo servidor, pausa com a aba
 *   escondida e amplia o intervalo quando nada muda;
 * - guarda a última resposta válida para leitura sem conexão.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadOffline, saveOffline } from "./storage";

export type FetchError = { status: number; state: string; message: string; retryAfterSec?: number };

export type ResourceState<T> = {
  data: T | null;
  error: FetchError | null;
  loading: boolean;
  /** "offline" = cópia guardada neste aparelho. */
  source: "network" | "offline" | null;
  savedAt?: string;
  refresh: () => void;
  online: boolean;
};

/** Mantém ?demo=1 do endereço da página nas chamadas internas. */
export function apiUrl(path: string): string {
  if (typeof window === "undefined") return path;
  const demo = new URLSearchParams(window.location.search).get("demo") === "1";
  if (!demo) return path;
  return path + (path.includes("?") ? "&" : "?") + "demo=1";
}

export async function getJson<T>(path: string, signal?: AbortSignal, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiUrl(path), { ...init, signal, headers: { Accept: "application/json", ...(init?.headers ?? {}) } });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw { status: 0, state: "sem_conexao", message: "Sem conexão com a internet." } satisfies FetchError;
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string; state?: string };
  if (!res.ok) {
    const retry = Number(res.headers.get("retry-after"));
    throw {
      status: res.status,
      state: body.state ?? "indisponivel",
      message: body.error ?? "Não foi possível carregar os dados.",
      retryAfterSec: Number.isFinite(retry) && retry > 0 ? retry : undefined,
    } satisfies FetchError;
  }
  return body;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

type Options<T> = {
  enabled?: boolean;
  offlineKey?: string;
  /** Intervalo base (s). Sem valor, usa `sync.nextRefreshSec` da resposta. */
  refreshSec?: number;
  /** O que identifica "nada mudou" (ex.: resultsHash). */
  fingerprint?: (data: T) => string;
};

export function useQuickScout<T extends { sync?: { nextRefreshSec?: number } }>(path: string | null, opts: Options<T> = {}): ResourceState<T> {
  const { enabled = true, offlineKey, refreshSec, fingerprint } = opts;
  const [state, setState] = useState<Omit<ResourceState<T>, "refresh" | "online">>({ data: null, error: null, loading: !!path && enabled, source: null });
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const ctrl = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unchanged = useRef(0);
  const lastPrint = useRef<string | null>(null);
  const nextAt = useRef<number>(0);
  const fpRef = useRef(fingerprint);
  const loadRef = useRef<() => void>(() => {});
  useEffect(() => {
    fpRef.current = fingerprint;
  }, [fingerprint]);

  const schedule = useCallback(
    (baseSec: number, run: () => void) => {
      if (timer.current) clearTimeout(timer.current);
      const factor = Math.min(3, 1 + 0.5 * unchanged.current);
      const ms = Math.max(15, baseSec) * 1000 * factor;
      nextAt.current = Date.now() + ms;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      timer.current = setTimeout(run, ms);
    },
    [],
  );

  const load = useCallback(() => {
    if (!path || !enabled) return;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    // Mostra logo a cópia local (se houver) enquanto a rede responde.
    const stored = offlineKey ? loadOffline<T>(offlineKey) : null;
    setState((s) => (s.data || !stored ? { ...s, loading: true } : { data: stored.data, error: null, loading: true, source: "offline", savedAt: stored.savedAt }));
    getJson<T>(path, c.signal)
      .then((data) => {
        if (c.signal.aborted) return;
        const print = fpRef.current ? fpRef.current(data) : null;
        if (print !== null && print === lastPrint.current) unchanged.current++;
        else unchanged.current = 0;
        lastPrint.current = print;
        if (offlineKey) saveOffline(offlineKey, data);
        setState({ data, error: null, loading: false, source: "network", savedAt: new Date().toISOString() });
        const base = refreshSec ?? data.sync?.nextRefreshSec;
        if (base) schedule(base, () => loadRef.current());
      })
      .catch((err: FetchError | Error) => {
        if ((err as Error).name === "AbortError") return;
        const e = err as FetchError;
        const stored = offlineKey ? loadOffline<T>(offlineKey) : null;
        setState((s) => ({
          data: s.data ?? stored?.data ?? null,
          error: e,
          loading: false,
          source: s.data ? s.source : stored ? "offline" : null,
          savedAt: s.data ? s.savedAt : stored?.savedAt,
        }));
        // Erro temporário: tenta de novo mais tarde (respeitando Retry-After).
        if (e.status === 0 || e.status === 429 || e.status >= 500) schedule(Math.max(e.retryAfterSec ?? 0, 60), () => loadRef.current());
      });
  }, [path, enabled, offlineKey, refreshSec, schedule]);

  useEffect(() => {
    loadRef.current = load;
    unchanged.current = 0;
    lastPrint.current = null;
    // Sincroniza com um sistema externo (rede/armazenamento): é o caso de uso de um effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    return () => {
      ctrl.current?.abort();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load, offlineKey, path, enabled]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        if (timer.current) clearTimeout(timer.current);
      } else if (nextAt.current && Date.now() >= nextAt.current) load();
      else if (nextAt.current) timer.current = setTimeout(load, nextAt.current - Date.now());
    };
    const onOnline = () => load();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", onOnline);
    };
  }, [load]);

  return { ...state, refresh: load, online };
}
