"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ACCEPTED_EXTENSIONS, DEBUG_DECK_CONFIG, maxFileBytes } from "../lib/config";
import { processText, type EngineOutput } from "../lib/engine";

type Pending = { resolve: (o: EngineOutput) => void };

/**
 * Processa arquivos no navegador. Acima de `workerThresholdBytes`, o
 * trabalho vai para um Web Worker (a interface continua respondendo); se o
 * navegador não oferecer workers, cai para a thread principal.
 */
export function useLogProcessor() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const seq = useRef(0);
  const [busy, setBusy] = useState<string | null>(null);

  const terminate = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    for (const p of pending.current.values()) p.resolve({ ok: false, error: "Processamento cancelado." });
    pending.current.clear();
  }, []);

  useEffect(() => terminate, [terminate]);

  const getWorker = useCallback((): Worker | null => {
    if (workerRef.current) return workerRef.current;
    if (typeof Worker === "undefined") return null;
    try {
      const w = new Worker(new URL("../lib/parse.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<{ id: number; output: EngineOutput }>) => {
        const p = pending.current.get(e.data.id);
        pending.current.delete(e.data.id);
        p?.resolve(e.data.output);
      };
      w.onerror = () => {
        for (const p of pending.current.values()) p.resolve({ ok: false, error: "O processamento em segundo plano falhou. Tente de novo." });
        pending.current.clear();
        w.terminate();
        workerRef.current = null;
      };
      workerRef.current = w;
      return w;
    } catch {
      return null;
    }
  }, []);

  const run = useCallback(
    async (name: string, size: number, source: { file?: File; text?: string }): Promise<EngineOutput> => {
      setBusy(size > DEBUG_DECK_CONFIG.workerThresholdBytes ? "Interpretando um arquivo grande…" : "Interpretando registros…");
      try {
        const worker = size > DEBUG_DECK_CONFIG.workerThresholdBytes ? getWorker() : null;
        if (worker) {
          const id = ++seq.current;
          return await new Promise<EngineOutput>((resolve) => {
            pending.current.set(id, { resolve });
            worker.postMessage({ id, name, size, ...source });
          });
        }
        const text = source.text ?? (source.file ? await source.file.text() : "");
        // deixa a animação de processamento aparecer antes do trabalho síncrono
        await new Promise((r) => setTimeout(r, 30));
        return processText(name, size, text);
      } finally {
        setBusy(null);
      }
    },
    [getWorker],
  );

  const processFile = useCallback(
    (file: File): Promise<EngineOutput> => {
      const ext = `.${file.name.toLowerCase().split(".").pop() ?? ""}`;
      if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(ext)) {
        return Promise.resolve({ ok: false, error: `Formato ${ext} não aceito. Use ${ACCEPTED_EXTENSIONS.join(", ")}.` });
      }
      if (file.size > maxFileBytes()) {
        return Promise.resolve({ ok: false, error: `O arquivo tem ${(file.size / 1024 / 1024).toFixed(1)} MB; o limite é ${DEBUG_DECK_CONFIG.maxFileMB} MB. Recorte o trecho da partida ou use um match log.` });
      }
      if (file.size === 0) return Promise.resolve({ ok: false, error: "O arquivo está vazio." });
      return run(file.name, file.size, { file });
    },
    [run],
  );

  const processPasted = useCallback(
    (name: string, text: string): Promise<EngineOutput> => {
      const size = new Blob([text]).size;
      if (size > maxFileBytes()) return Promise.resolve({ ok: false, error: `O conteúdo colado passa de ${DEBUG_DECK_CONFIG.maxFileMB} MB.` });
      if (!text.trim()) return Promise.resolve({ ok: false, error: "Cole o conteúdo do log antes de analisar." });
      return run(name, size, { text });
    },
    [run],
  );

  return { busy, processFile, processPasted, terminate };
}
