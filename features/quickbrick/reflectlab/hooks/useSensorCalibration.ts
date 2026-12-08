"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RawValue, ReferenceSurface, SampleStats, SensorConfig } from "../types";
import { applyCalibration, computeSensorCalibration, sampleStats, type SensorCalibration } from "../lib/calibration";
import { numericValue } from "../lib/classify";
import type { ReadingListener } from "./useSensorReadings";

export type CalibrationSurface = "white" | "black" | "green";
export type CalibrationStep = "intro" | CalibrationSurface | "review";

export const CAPTURE_MS = 2000;
export const MIN_SAMPLES = 8;

type Capture = {
  stats: Record<string, SampleStats>;
  rgb: Record<string, [number, number, number]>;
  samples: number;
};

export type CaptureProgress = { surface: CalibrationSurface; progress: number; samples: number } | null;

/** Ajustes manuais feitos na revisão, por sensor. */
export type CalibrationOverride = Partial<Pick<SensorCalibration, "invert" | "min" | "max" | "threshold" | "band">>;

const SURFACE_META: Record<CalibrationSurface, { name: string; swatch: string }> = {
  white: { name: "Branco", swatch: "#f5f5f4" },
  black: { name: "Preto", swatch: "#18181b" },
  green: { name: "Verde", swatch: "#16a34a" },
};

/**
 * Calibração guiada: captura várias leituras sobre branco, preto e (se quiser)
 * verde, calcula médias, variações e limites individuais, sugere a inversão
 * e aplica o resultado, com ajuste manual antes de aplicar.
 */
export function useSensorCalibration({ sensors, subscribe }: { sensors: SensorConfig[]; subscribe: (l: ReadingListener) => () => void }) {
  const [step, setStep] = useState<CalibrationStep>("intro");
  const [captures, setCaptures] = useState<Partial<Record<CalibrationSurface, Capture>>>({});
  const [progress, setProgress] = useState<CaptureProgress>(null);
  const [error, setError] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, CalibrationOverride>>({});
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const capture = useCallback(
    (surface: CalibrationSurface, durationMs = CAPTURE_MS) => {
      stopRef.current?.();
      setError(null);
      const byPort = new Map<string, SensorConfig[]>();
      for (const s of sensors) byPort.set(s.port, [...(byPort.get(s.port) ?? []), s]);
      const values: Record<string, number[]> = {};
      const rgb: Record<string, [number, number, number][]> = {};
      let samples = 0;
      const start = performance.now();

      const onReading = (packet: Record<string, RawValue>) => {
        samples++;
        for (const [port, v] of Object.entries(packet)) {
          for (const s of byPort.get(port) ?? []) {
            if (Array.isArray(v)) (rgb[s.id] ??= []).push(v);
            const n = numericValue(v);
            if (n != null) (values[s.id] ??= []).push(n);
          }
        }
      };
      const unsubscribe = subscribe(onReading);
      setProgress({ surface, progress: 0, samples: 0 });
      const timer = window.setInterval(() => {
        const p = Math.min(1, (performance.now() - start) / durationMs);
        setProgress({ surface, progress: p, samples });
        if (p < 1) return;
        finish();
        const missing = sensors.filter((s) => (values[s.id]?.length ?? 0) < MIN_SAMPLES);
        if (samples < MIN_SAMPLES || missing.length === sensors.length) {
          setError("Chegaram poucas leituras. Confira se o robô está conectado e enviando dados, e tente de novo.");
          return;
        }
        const stats: Record<string, SampleStats> = {};
        for (const s of sensors) {
          const st = sampleStats(values[s.id] ?? []);
          if (st && st.n >= MIN_SAMPLES) stats[s.id] = st;
        }
        const rgbMeans: Record<string, [number, number, number]> = {};
        for (const [id, list] of Object.entries(rgb)) {
          if (!list.length) continue;
          rgbMeans[id] = [0, 1, 2].map((c) => Math.round(list.reduce((a, x) => a + x[c], 0) / list.length)) as [number, number, number];
        }
        setCaptures((prev) => ({ ...prev, [surface]: { stats, rgb: rgbMeans, samples } }));
        if (missing.length) setError(`Sem leituras suficientes de: ${missing.map((s) => s.name).join(", ")}. Esses sensores ficam sem calibração.`);
      }, 100);
      function finish() {
        window.clearInterval(timer);
        unsubscribe();
        stopRef.current = null;
        setProgress(null);
      }
      stopRef.current = finish;
    },
    [sensors, subscribe],
  );

  const cancelCapture = useCallback(() => stopRef.current?.(), []);

  const results = useMemo<SensorCalibration[]>(
    () =>
      sensors
        .filter((s) => s.readingType !== "rgb")
        .map((s) => {
          const base = computeSensorCalibration(s, captures.white?.stats[s.id] ?? null, captures.black?.stats[s.id] ?? null, captures.green?.stats[s.id] ?? null);
          return { ...base, ...overrides[s.id] };
        }),
    [sensors, captures, overrides],
  );

  const setOverride = useCallback((sensorId: string, patch: CalibrationOverride) => {
    setOverrides((prev) => ({ ...prev, [sensorId]: { ...prev[sensorId], ...patch } }));
  }, []);

  const reset = useCallback(() => {
    stopRef.current?.();
    setCaptures({});
    setOverrides({});
    setError(null);
    setStep("intro");
  }, []);

  /**
   * Sensores com a calibração aplicada e superfícies de referência
   * atualizadas (verde para refletância; branco/preto/verde em RGB).
   */
  const buildApplied = useCallback(
    (current: ReferenceSurface[], registerGreen: boolean): { sensors: SensorConfig[]; surfaces: ReferenceSurface[] } => {
      const byId = new Map(results.map((r) => [r.sensorId, r]));
      const next = sensors.map((s) => {
        const r = byId.get(s.id);
        return r && r.white && r.black ? applyCalibration(s, r) : s;
      });
      let surfaces = [...current];
      const upsert = (key: CalibrationSurface, patch: Partial<ReferenceSurface>) => {
        const meta = SURFACE_META[key];
        const i = surfaces.findIndex((x) => x.name.trim().toLowerCase() === meta.name.toLowerCase());
        const prev = i >= 0 ? surfaces[i] : { id: `surf-${key}-${Date.now().toString(36)}`, name: meta.name, swatch: meta.swatch, stats: {}, createdAt: Date.now() };
        const merged: ReferenceSurface = { ...prev, stats: { ...prev.stats, ...patch.stats }, rgb: { ...(prev.rgb ?? {}), ...(patch.rgb ?? {}) } };
        surfaces = i >= 0 ? surfaces.map((x, j) => (j === i ? merged : x)) : [...surfaces, merged];
      };
      if (registerGreen && captures.green) upsert("green", { stats: captures.green.stats, rgb: captures.green.rgb });
      for (const key of ["white", "black"] as const) {
        const c = captures[key];
        if (c && Object.keys(c.rgb).length) upsert(key, { stats: {}, rgb: c.rgb });
      }
      if (!registerGreen) {
        // RGB do verde também é referência de cor, mesmo sem cadastrar a refletância.
        const c = captures.green;
        if (c && Object.keys(c.rgb).length) upsert("green", { stats: {}, rgb: c.rgb });
      }
      return { sensors: next, surfaces };
    },
    [results, sensors, captures],
  );

  return { step, setStep, captures, progress, error, clearError: () => setError(null), capture, cancelCapture, results, overrides, setOverride, reset, buildApplied };
}
