"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DataSource, DetectionMode, RawValue, ReferenceSurface, SensorConfig } from "../types";
import { classifyColor, classifyReflectance, numericValue, REFLECTANCE_LABEL } from "../lib/classify";
import { parseLine, type HelloPacket } from "../lib/protocol";
import type { RecordedRow } from "../lib/storage";

/** Pontos guardados no histórico do gráfico (memória limitada). */
export const HISTORY_LIMIT = 600;
/** Linhas guardadas na gravação para CSV. */
export const RECORD_LIMIT = 50_000;
const LOG_LIMIT = 30;
const FLUSH_MS = 66;

export type LatestReading = { value: RawValue; at: number };
export type HistorySample = { t: number; values: Record<string, number | null> };

export type ReadingsStats = {
  packets: number;
  invalid: number;
  /** Pacotes por segundo (média do último segundo). */
  rateHz: number;
  lastPacketAt: number | null;
  lastInvalid: string | null;
  /** Chaves recebidas que não estão em nenhum sensor configurado. */
  unknownKeys: string[];
  /** Chaves descartadas na validação do último pacote. */
  dropped: string[];
};

export type ReadingsSnapshot = {
  now: number;
  source: DataSource | null;
  latest: Record<string, LatestReading>;
  /** Mínimo e máximo observados por porta desde o último reinício. */
  observed: Record<string, { min: number; max: number }>;
  history: HistorySample[];
  stats: ReadingsStats;
  hello: HelloPacket | null;
  /** Últimas linhas cruas recebidas (para depurar o firmware). */
  log: string[];
  running: boolean;
  recording: boolean;
  recordedRows: number;
};

export type ReadingListener = (values: Record<string, RawValue>, source: DataSource, at: number) => void;

const emptyStats = (): ReadingsStats => ({ packets: 0, invalid: 0, rateHz: 0, lastPacketAt: null, lastInvalid: null, unknownKeys: [], dropped: [] });

type Options = {
  sensors: SensorConfig[];
  mode: DetectionMode;
  surfaces: ReferenceSurface[];
};

/**
 * Guarda as leituras de qualquer fonte (serial ou demonstração): último
 * valor por porta, mínimo/máximo observados, histórico para o gráfico,
 * gravação para CSV e estatísticas da comunicação. Os dados chegam em refs
 * e vão para a tela no máximo ~15 vezes por segundo.
 */
export function useSensorReadings({ sensors, mode, surfaces }: Options) {
  const latest = useRef<Record<string, LatestReading>>({});
  const observed = useRef<Record<string, { min: number; max: number }>>({});
  const history = useRef<HistorySample[]>([]);
  const stats = useRef<ReadingsStats>(emptyStats());
  const hello = useRef<HelloPacket | null>(null);
  const log = useRef<string[]>([]);
  const source = useRef<DataSource | null>(null);
  const arrivals = useRef<number[]>([]);
  const running = useRef(true);
  const recording = useRef(false);
  const rows = useRef<RecordedRow[]>([]);
  const recordStart = useRef(0);
  const dirty = useRef(true);
  const historyDirty = useRef(true);
  const listeners = useRef(new Set<ReadingListener>());
  const cfg = useRef({ sensors, mode, surfaces });
  useEffect(() => {
    cfg.current = { sensors, mode, surfaces };
    dirty.current = true;
  }, [sensors, mode, surfaces]);

  const [snapshot, setSnapshot] = useState<ReadingsSnapshot>(() => ({
    now: 0,
    source: null,
    latest: {},
    observed: {},
    history: [],
    stats: emptyStats(),
    hello: null,
    log: [],
    running: true,
    recording: false,
    recordedRows: 0,
  }));

  const pushLog = (line: string) => {
    log.current.push(line.length > 160 ? `${line.slice(0, 160)}…` : line);
    if (log.current.length > LOG_LIMIT) log.current.splice(0, log.current.length - LOG_LIMIT);
  };

  /** Entrada única de leituras já validadas. */
  const ingest = useCallback((values: Record<string, RawValue>, src: DataSource, dropped: string[] = []) => {
    const at = performance.now();
    source.current = src;
    const s = stats.current;
    s.packets++;
    s.lastPacketAt = at;
    s.dropped = dropped;
    arrivals.current.push(at);
    const { sensors: conf, mode: m, surfaces: surf } = cfg.current;
    const ports = new Set(conf.map((x) => x.port));
    s.unknownKeys = Object.keys(values).filter((k) => !ports.has(k));

    for (const l of listeners.current) l(values, src, at);
    dirty.current = true;
    if (!running.current) return;

    for (const [port, value] of Object.entries(values)) {
      latest.current[port] = { value, at };
      const n = numericValue(value);
      if (n != null) {
        const o = observed.current[port];
        if (!o) observed.current[port] = { min: n, max: n };
        else {
          if (n < o.min) o.min = n;
          if (n > o.max) o.max = n;
        }
      }
    }
    const sample: HistorySample = { t: at, values: {} };
    for (const [port, value] of Object.entries(values)) sample.values[port] = numericValue(value);
    history.current.push(sample);
    if (history.current.length > HISTORY_LIMIT) history.current.splice(0, history.current.length - HISTORY_LIMIT);
    historyDirty.current = true;

    if (recording.current && rows.current.length < RECORD_LIMIT) {
      const cells: RecordedRow["cells"] = {};
      for (const sensor of conf) {
        const v = values[sensor.port];
        if (v === undefined) continue;
        const refl = classifyReflectance(v, sensor);
        const surface = m === "color" ? classifyColor(v, sensor, surf).label : REFLECTANCE_LABEL[refl.cls];
        cells[sensor.id] = { raw: Array.isArray(v) ? v.join("/") : String(v), normalized: refl.normalized, surface };
      }
      rows.current.push({ t: at - recordStart.current, source: src, cells });
      if (rows.current.length >= RECORD_LIMIT) recording.current = false;
    }
  }, []);

  /** Uma linha recebida pela serial: valida e repassa. */
  const ingestLine = useCallback(
    (line: string) => {
      pushLog(line);
      const r = parseLine(line);
      if (!r.ok) {
        if (r.reason !== "empty") {
          stats.current.invalid++;
          stats.current.lastInvalid = r.message;
          dirty.current = true;
        }
        return;
      }
      if (r.packet.kind === "hello") {
        hello.current = r.packet;
        dirty.current = true;
        return;
      }
      ingest(r.packet.values, "serial", r.packet.dropped);
    },
    [ingest],
  );

  // Laço de atualização da tela.
  useEffect(() => {
    let lastCommit = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      const cutoff = now - 1000;
      while (arrivals.current.length && arrivals.current[0] < cutoff) arrivals.current.shift();
      stats.current.rateHz = arrivals.current.length;
      if (!dirty.current && now - lastCommit < 500) return;
      dirty.current = false;
      lastCommit = now;
      const hist = historyDirty.current ? history.current.slice() : null;
      historyDirty.current = false;
      setSnapshot((prev) => ({
        now,
        source: source.current,
        latest: { ...latest.current },
        observed: Object.fromEntries(Object.entries(observed.current).map(([k, v]) => [k, { ...v }])),
        history: hist ?? prev.history,
        stats: { ...stats.current },
        hello: hello.current,
        log: log.current.slice(),
        running: running.current,
        recording: recording.current,
        recordedRows: rows.current.length,
      }));
    }, FLUSH_MS);
    return () => window.clearInterval(id);
  }, []);

  const setRunning = useCallback((on: boolean) => {
    running.current = on;
    dirty.current = true;
  }, []);

  /** Reinicia o teste: zera valores, mínimos/máximos, histórico e contadores. */
  const reset = useCallback(() => {
    latest.current = {};
    observed.current = {};
    history.current = [];
    historyDirty.current = true;
    stats.current = emptyStats();
    arrivals.current = [];
    log.current = [];
    dirty.current = true;
  }, []);

  /** Troca de fonte (serial ↔ demonstração): nada da fonte anterior fica na tela. */
  const switchSource = useCallback(
    (src: DataSource | null) => {
      reset();
      hello.current = null;
      source.current = src;
    },
    [reset],
  );

  const clearHistory = useCallback(() => {
    history.current = [];
    historyDirty.current = true;
    dirty.current = true;
  }, []);

  const startRecording = useCallback(() => {
    rows.current = [];
    recordStart.current = performance.now();
    recording.current = true;
    dirty.current = true;
  }, []);
  const stopRecording = useCallback(() => {
    recording.current = false;
    dirty.current = true;
  }, []);
  const getRecordedRows = useCallback(() => rows.current, []);

  const subscribe = useCallback((l: ReadingListener) => {
    listeners.current.add(l);
    return () => {
      listeners.current.delete(l);
    };
  }, []);

  return { snapshot, ingest, ingestLine, setRunning, reset, switchSource, clearHistory, startRecording, stopRecording, getRecordedRows, subscribe };
}

export type SensorReadings = ReturnType<typeof useSensorReadings>;

