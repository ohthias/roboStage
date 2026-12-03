import type { BoardId, LayoutSettings, ReadingType, SensorConfig } from "../types";
import { BOARDS, defaultRange, isPortValid, portsFor } from "./boards";

export const MAX_SENSORS = 16;
export const PRESET_COUNTS = [2, 3, 5, 8] as const;

export const DEFAULT_LAYOUT: LayoutSettings = { auto: true, spacing: 14, forward: 70 };

let seq = 0;
export function newSensorId(): string {
  seq = (seq + 1) % 1e6;
  return `s${Date.now().toString(36)}${seq.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/** Nomes didáticos para matrizes comuns (da esquerda para a direita). */
export function presetNames(count: number): string[] {
  switch (count) {
    case 1:
      return ["Centro"];
    case 2:
      return ["Esquerdo", "Direito"];
    case 3:
      return ["Esquerdo", "Centro", "Direito"];
    case 5:
      return ["Extremo esq.", "Esquerdo", "Centro", "Direito", "Extremo dir."];
    default:
      return Array.from({ length: count }, (_, i) => `Sensor ${i + 1}`);
  }
}

/** Primeira porta livre que aceita o tipo de leitura. */
export function nextFreePort(board: BoardId, type: ReadingType, used: string[]): string {
  const options = portsFor(board, type);
  return (options.find((p) => !used.includes(p.id)) ?? options[0]).id;
}

/** Posições em linha, centradas, na ordem da lista (esquerda → direita). */
export function linePositions(count: number, layout: LayoutSettings): { x: number; y: number }[] {
  const start = -((count - 1) * layout.spacing) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: Math.round((start + i * layout.spacing) * 10) / 10, y: layout.forward }));
}

export function createSensor(board: BoardId, partial: Partial<SensorConfig> & { used?: string[] } = {}): SensorConfig {
  const type = partial.readingType ?? "analog";
  const { used = [], ...rest } = partial;
  const r = defaultRange(board, type);
  return {
    id: newSensorId(),
    name: "Sensor",
    port: nextFreePort(board, type, used),
    readingType: type,
    position: { x: 0, y: DEFAULT_LAYOUT.forward },
    invert: false,
    min: r.min,
    max: r.max,
    threshold: 50,
    band: type === "digital" ? 0 : 8,
    ...rest,
  };
}

/** Conjunto inicial com N sensores analógicos em linha. */
export function presetSensors(board: BoardId, count: number, layout: LayoutSettings = DEFAULT_LAYOUT): SensorConfig[] {
  const names = presetNames(count);
  const positions = linePositions(count, layout);
  const used: string[] = [];
  const analogPorts = portsFor(board, "analog").length;
  return names.map((name, i) => {
    // Placa sem entradas analógicas suficientes (8 sensores no Uno): o excedente vira digital.
    const readingType: ReadingType = i < analogPorts ? "analog" : "digital";
    const s = createSensor(board, { name, position: positions[i], used, readingType });
    used.push(s.port);
    return s;
  });
}

/** Reaplica as posições em linha se o layout automático estiver ligado. */
export function applyLayout(sensors: SensorConfig[], layout: LayoutSettings): SensorConfig[] {
  if (!layout.auto) return sensors;
  const pos = linePositions(sensors.length, layout);
  return sensors.map((s, i) => ({ ...s, position: pos[i] }));
}

export function moveSensor(sensors: SensorConfig[], id: string, dir: -1 | 1): SensorConfig[] {
  const i = sensors.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= sensors.length) return sensors;
  const next = [...sensors];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** Ao trocar de placa: mantém portas válidas, realoca as inválidas e ajusta a faixa padrão. */
export function adaptSensorsToBoard(sensors: SensorConfig[], from: BoardId, to: BoardId): SensorConfig[] {
  const used: string[] = [];
  const oldMax = BOARDS[from].adcMax;
  return sensors.map((s) => {
    let port = s.port;
    if (!isPortValid(to, port, s.readingType) || used.includes(port)) port = nextFreePort(to, s.readingType, used);
    used.push(port);
    let { min, max } = s;
    // Faixa padrão da placa antiga vira a faixa padrão da nova (calibrações personalizadas ficam).
    if (s.readingType === "analog" && min === 0 && max === oldMax) max = BOARDS[to].adcMax;
    return { ...s, port, min, max };
  });
}

/** Ao trocar o tipo de leitura: porta compatível e faixa padrão do tipo. */
export function changeReadingType(sensor: SensorConfig, type: ReadingType, board: BoardId, used: string[]): SensorConfig {
  const r = defaultRange(board, type);
  const port = isPortValid(board, sensor.port, type) ? sensor.port : nextFreePort(board, type, used);
  return { ...sensor, readingType: type, port, min: r.min, max: r.max, threshold: 50, band: type === "digital" ? 0 : 8 };
}

export type ConfigIssue = { sensorId?: string; level: "error" | "warning"; message: string };

/** Problemas de configuração: portas repetidas, inválidas na placa, faixa vazia. */
export function validateSensors(board: BoardId, sensors: SensorConfig[]): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const seen = new Map<string, string>();
  for (const s of sensors) {
    if (!isPortValid(board, s.port, s.readingType)) {
      issues.push({ sensorId: s.id, level: "error", message: `${s.name}: a porta ${s.port} não aceita leitura ${typeLabel(s.readingType).toLowerCase()} no ${BOARDS[board].name}.` });
    }
    const other = seen.get(s.port);
    if (other) issues.push({ sensorId: s.id, level: "error", message: `${s.name} e ${other} usam a mesma porta (${s.port}).` });
    else seen.set(s.port, s.name);
    if (!(s.max > s.min)) issues.push({ sensorId: s.id, level: "error", message: `${s.name}: o valor máximo precisa ser maior que o mínimo.` });
  }
  return issues;
}

export function typeLabel(t: ReadingType): string {
  return t === "analog" ? "Analógica" : t === "digital" ? "Digital" : "RGB";
}
