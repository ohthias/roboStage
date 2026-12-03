"use client";

import { useMemo } from "react";
import type { DetectionMode, RawValue, ReferenceSurface, SensorConfig } from "../types";
import { classifyColor, classifyReflectance, describeArray, estimateSurface, type ArrayHint, type ColorResult, type ReflectanceResult, type SurfaceEstimate } from "../lib/classify";
import type { ReadingsSnapshot } from "./useSensorReadings";

export type SensorView = {
  sensor: SensorConfig;
  index: number;
  value: RawValue | null;
  /** Sem leitura recente (dado velho ou porta que não chega no pacote). */
  stale: boolean;
  reflectance: ReflectanceResult;
  color: ColorResult | null;
  estimate: SurfaceEstimate;
  observed: { min: number; max: number } | null;
};

/** Tempo sem dados de uma porta até a leitura ser considerada "sem leitura". */
export function staleAfterMs(intervalMs: number): number {
  return Math.max(1200, intervalMs * 6);
}

/**
 * Junta configuração e leituras: classifica cada sensor (refletância e, no
 * modo cores, cor) e descreve o conjunto, na ordem física configurada.
 */
export function useSurfaceDetection({
  sensors,
  snapshot,
  mode,
  surfaces,
  intervalMs,
}: {
  sensors: SensorConfig[];
  snapshot: ReadingsSnapshot;
  mode: DetectionMode;
  surfaces: ReferenceSurface[];
  intervalMs: number;
}) {
  return useMemo(() => {
    const limit = staleAfterMs(intervalMs);
    const views: SensorView[] = sensors.map((sensor, index) => {
      const r = snapshot.latest[sensor.port];
      const paused = !snapshot.running;
      const stale = !r || (!paused && snapshot.now - r.at > limit);
      const value = r?.value ?? null;
      const reflectance = classifyReflectance(value, sensor, stale);
      const color = mode === "color" ? classifyColor(value, sensor, surfaces, stale) : null;
      const estimate = mode === "reflectance" && !stale && typeof value === "number" ? estimateSurface(value, sensor.id, surfaces) : { matches: [], ambiguous: false };
      return { sensor, index, value, stale, reflectance, color, estimate, observed: snapshot.observed[sensor.port] ?? null };
    });
    const hint: ArrayHint | null = sensors.length >= 2 ? describeArray(views.map((v) => v.reflectance.cls)) : null;
    const missingPorts = snapshot.stats.lastPacketAt != null ? views.filter((v) => v.stale).map((v) => v.sensor.port) : [];
    return { views, hint, missingPorts };
  }, [sensors, snapshot, mode, surfaces, intervalMs]);
}
