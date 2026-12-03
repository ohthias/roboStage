"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardId, LayoutSettings, ReflectLabConfig, SensorConfig } from "../types";
import { adaptSensorsToBoard, applyLayout } from "../lib/sensors";
import { defaultConfig, loadConfig, saveConfig } from "../lib/storage";

/**
 * Configuração do ReflectLab salva no navegador (localStorage). Carrega
 * depois da hidratação e grava com um pequeno atraso a cada mudança.
 */
export function useReflectLabConfig() {
  const [config, setConfig] = useState<ReflectLabConfig | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o storage só no cliente, depois da hidratação
    setConfig(loadConfig() ?? defaultConfig());
  }, []);

  useEffect(() => {
    if (!config) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaveFailed(!saveConfig(config)), 300);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [config]);

  const update = useCallback((patch: Partial<ReflectLabConfig> | ((c: ReflectLabConfig) => Partial<ReflectLabConfig>)) => {
    setConfig((c) => (c ? { ...c, ...(typeof patch === "function" ? patch(c) : patch) } : c));
  }, []);

  /** Troca a lista de sensores reaplicando o layout automático. */
  const setSensors = useCallback((next: SensorConfig[] | ((s: SensorConfig[]) => SensorConfig[])) => {
    setConfig((c) => {
      if (!c) return c;
      const list = typeof next === "function" ? next(c.sensors) : next;
      return { ...c, sensors: applyLayout(list, c.layout) };
    });
  }, []);

  const updateSensor = useCallback((id: string, patch: Partial<SensorConfig>) => {
    setConfig((c) => (c ? { ...c, sensors: c.sensors.map((s) => (s.id === id ? { ...s, ...patch } : s)) } : c));
  }, []);

  const setBoard = useCallback((board: BoardId) => {
    setConfig((c) => (c && c.board !== board ? { ...c, board, sensors: adaptSensorsToBoard(c.sensors, c.board, board) } : c));
  }, []);

  const setLayout = useCallback((patch: Partial<LayoutSettings>) => {
    setConfig((c) => {
      if (!c) return c;
      const layout = { ...c.layout, ...patch };
      return { ...c, layout, sensors: applyLayout(c.sensors, layout) };
    });
  }, []);

  const replace = useCallback((next: ReflectLabConfig) => setConfig(next), []);

  return { config, update, setSensors, updateSensor, setBoard, setLayout, replace, saveFailed };
}
