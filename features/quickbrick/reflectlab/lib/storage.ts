import type { BoardId, DetectionMode, ReadingType, ReferenceSurface, ReflectLabConfig, SampleStats, SensorConfig } from "../types";
import { BOARDS } from "./boards";
import { clamp } from "./normalize";
import { DEFAULT_LAYOUT, MAX_SENSORS, presetSensors } from "./sensors";

export const STORAGE_KEY = "robostage:reflectlab:config:v1";
export const EXPORT_SCHEMA = "robostage.reflectlab";

export function defaultConfig(): ReflectLabConfig {
  return {
    version: 1,
    board: "uno",
    baudRate: 115200,
    intervalMs: 20,
    mode: "reflectance",
    sensors: presetSensors("uno", 5, DEFAULT_LAYOUT),
    surfaces: [],
    layout: { ...DEFAULT_LAYOUT },
    scanAllPorts: false,
    calibratedAt: null,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const str = (v: unknown, fallback: string, max = 40) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback);

function parseStats(v: unknown): SampleStats | null {
  if (!isObj(v)) return null;
  const s = { n: num(v.n, 0), mean: num(v.mean, NaN), std: num(v.std, 0), min: num(v.min, NaN), max: num(v.max, NaN) };
  return Number.isFinite(s.mean) && Number.isFinite(s.min) && Number.isFinite(s.max) ? s : null;
}

function parseSensor(v: unknown, board: BoardId, i: number): SensorConfig | null {
  if (!isObj(v)) return null;
  const type: ReadingType = v.readingType === "digital" || v.readingType === "rgb" ? v.readingType : "analog";
  const pos = isObj(v.position) ? v.position : {};
  const min = num(v.min, 0);
  const max = num(v.max, type === "digital" ? 1 : type === "rgb" ? 255 : BOARDS[board].adcMax);
  return {
    id: str(v.id, `s-import-${i}`, 60),
    name: str(v.name, `Sensor ${i + 1}`),
    port: str(v.port, "A0", 12),
    readingType: type,
    position: { x: clamp(num(pos.x, 0), -300, 300), y: clamp(num(pos.y, DEFAULT_LAYOUT.forward), -300, 300) },
    invert: v.invert === true,
    min,
    max: max > min ? max : min + 1,
    threshold: clamp(num(v.threshold, 50), 0, 100),
    band: clamp(num(v.band, 8), 0, 50),
  };
}

function parseSurface(v: unknown, i: number): ReferenceSurface | null {
  if (!isObj(v)) return null;
  const stats: Record<string, SampleStats> = {};
  if (isObj(v.stats)) for (const [k, s] of Object.entries(v.stats)) {
    const p = parseStats(s);
    if (p) stats[k] = p;
  }
  let rgb: Record<string, [number, number, number]> | undefined;
  if (isObj(v.rgb)) {
    rgb = {};
    for (const [k, c] of Object.entries(v.rgb)) {
      if (Array.isArray(c) && c.length === 3 && c.every((x) => typeof x === "number" && Number.isFinite(x))) rgb[k] = [c[0], c[1], c[2]];
    }
  }
  const swatch = typeof v.swatch === "string" && /^#[0-9a-f]{6}$/i.test(v.swatch) ? v.swatch : "#16a34a";
  return { id: str(v.id, `surf-${i}`, 60), name: str(v.name, `Superfície ${i + 1}`), swatch, stats, rgb, createdAt: num(v.createdAt, Date.now()) };
}

/** Lê e valida uma configuração (do localStorage ou de um arquivo importado). Lança erro com mensagem amigável. */
export function parseConfig(input: unknown): ReflectLabConfig {
  let data = input;
  if (isObj(data) && data.schema === EXPORT_SCHEMA && isObj(data.config)) data = data.config;
  if (!isObj(data)) throw new Error("O arquivo não é uma configuração do ReflectLab.");
  if (!Array.isArray(data.sensors)) throw new Error("A configuração não tem a lista de sensores.");
  const board: BoardId = typeof data.board === "string" && data.board in BOARDS ? (data.board as BoardId) : "uno";
  const sensors = data.sensors
    .slice(0, MAX_SENSORS)
    .map((s, i) => parseSensor(s, board, i))
    .filter((s): s is SensorConfig => !!s);
  // ids repetidos quebrariam a lista: torna únicos.
  const ids = new Set<string>();
  for (const s of sensors) {
    while (ids.has(s.id)) s.id = `${s.id}-x`;
    ids.add(s.id);
  }
  const layout = isObj(data.layout) ? data.layout : {};
  const mode: DetectionMode = data.mode === "color" ? "color" : "reflectance";
  return {
    version: 1,
    board,
    baudRate: clamp(Math.round(num(data.baudRate, 115200)), 300, 2_000_000),
    intervalMs: clamp(Math.round(num(data.intervalMs, 20)), 5, 1000),
    mode,
    sensors,
    surfaces: Array.isArray(data.surfaces) ? data.surfaces.map(parseSurface).filter((s): s is ReferenceSurface => !!s).slice(0, 24) : [],
    layout: {
      auto: layout.auto !== false,
      spacing: clamp(num(layout.spacing, DEFAULT_LAYOUT.spacing), 4, 80),
      forward: clamp(num(layout.forward, DEFAULT_LAYOUT.forward), 0, 250),
    },
    scanAllPorts: data.scanAllPorts === true,
    calibratedAt: typeof data.calibratedAt === "number" ? data.calibratedAt : null,
  };
}

export function loadConfig(): ReflectLabConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseConfig(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveConfig(config: ReflectLabConfig): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export function exportConfigJson(config: ReflectLabConfig): string {
  return JSON.stringify({ schema: EXPORT_SCHEMA, version: 1, exportedAt: new Date().toISOString(), config }, null, 2);
}

/* ------------------------------------------------------------- CSV */

export type RecordedRow = {
  t: number;
  source: "serial" | "demo";
  cells: Record<string, { raw: string; normalized: number | null; surface: string }>;
};

const csvCell = (v: string) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const decimal = (v: number | null) => (v == null ? "" : v.toFixed(1).replace(".", ","));

/** CSV no padrão brasileiro (separador ";", decimal com vírgula, BOM para o Excel). */
export function rowsToCsv(rows: RecordedRow[], sensors: SensorConfig[]): string {
  const header = ["tempo_ms", "fonte", ...sensors.flatMap((s) => [`${s.name} (${s.port}) bruto`, `${s.name} (${s.port}) normalizado %`, `${s.name} (${s.port}) superfície`])];
  const lines = [header.map(csvCell).join(";")];
  for (const r of rows) {
    const cells = [String(Math.round(r.t)), r.source === "demo" ? "simulado" : "dispositivo"];
    for (const s of sensors) {
      const c = r.cells[s.id];
      cells.push(c?.raw ?? "", decimal(c?.normalized ?? null), c?.surface ?? "");
    }
    lines.push(cells.map(csvCell).join(";"));
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
