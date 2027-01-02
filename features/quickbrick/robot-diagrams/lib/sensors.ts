/** Calibração dos Sensores de linha: leituras anotadas na arena viram limiar e aviso. A conta é a do ReflectLab. */
import { computeSensorCalibration, sampleStats, type SensorCalibration } from "@/features/quickbrick/reflectlab/lib/calibration";
import { thresholdToRaw } from "@/features/quickbrick/reflectlab/lib/normalize";
import { fmt, num, obj, plural, rows, text, type Issue } from "./shared";
import { identifier } from "./wiring";

export const SURFACES = [
  { id: "white", label: "Branco" },
  { id: "black", label: "Preto" },
  { id: "green", label: "Verde" },
] as const;
export type Surface = (typeof SURFACES)[number]["id"];
export type LineSensor = { id: string; name: string; port: string } & Record<Surface, number[]>;
export type SensorSheet = { place: string; height: number; sensors: LineSensor[]; notes: string };
export const MAX_SENSORS = 16;
export const MAX_READINGS = 30;

/** "612 598; 605" → [612, 598, 605]. Vírgula entre algarismos separa: leitura bruta é número inteiro. */
export const parseReadings = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).filter((v) => v <= 65_535).slice(0, MAX_READINGS);
const readings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 65_535).slice(0, MAX_READINGS) : []);

export function sanitizeSensors(raw: unknown): SensorSheet {
  const d = obj(raw);
  return {
    place: text(d.place, 80),
    height: num(d.height, 0, 100),
    sensors: rows(d.sensors, MAX_SENSORS, (r, id) => ({ id, name: text(r.name, 40), port: text(r.port, 12), white: readings(r.white), black: readings(r.black), green: readings(r.green) })),
    notes: text(d.notes, 1000),
  };
}
export type SensorResult = SensorCalibration & { raw: number | null };
export function calibrate(s: LineSensor): SensorResult {
  const cal = computeSensorCalibration({ id: s.id, name: s.name, port: s.port, readingType: "analog", position: { x: 0, y: 0 }, invert: false, min: 0, max: 1023, threshold: 50, band: 5 }, sampleStats(s.white), sampleStats(s.black), sampleStats(s.green));
  return { ...cal, raw: cal.white && cal.black ? Math.round(thresholdToRaw(cal)) : null };
}
export const sensorName = (s: LineSensor, i: number) => s.name.trim() || `Sensor ${i + 1}`;
export const QUALITY = { good: "Separa bem", weak: "Pouca folga", bad: "Não separa" } as const;

export function sensorIssues(sheet: SensorSheet): Issue[] {
  return sheet.sensors.flatMap((s, i): Issue[] => {
    const name = sensorName(s, i);
    const few = [s.white, s.black].some((l) => l.length > 0 && l.length < 5);
    const c = calibrate(s);
    return [
      ...c.warnings.map((w, k): Issue => ({ id: `${s.id}-${k}`, level: c.raw !== null && c.quality === "bad" ? "error" : "warning", text: `${name}: ${w.charAt(0).toLowerCase()}${w.slice(1)}` })),
      ...(few ? [{ id: `${s.id}-n`, level: "warning" as const, text: `${name}: faça pelo menos 5 leituras em cada cor, em pontos diferentes da arena.` }] : []),
    ];
  });
}
export function sensorCode(sheet: SensorSheet): string {
  const used = new Map<string, number>();
  const lines = sheet.sensors.flatMap((s, i) => {
    const c = calibrate(s);
    if (c.raw === null) return [];
    const base = identifier(sensorName(s, i)).toUpperCase();
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return [`const int LIMIAR_${base}${n > 1 ? `_${n}` : ""} = ${c.raw};  // preto quando a leitura for ${c.increasesOnDark ? "maior" : "menor"}`];
  });
  return lines.join("\n");
}
export function summarizeSensors(raw: unknown): string {
  const s = sanitizeSensors(raw);
  const done = s.sensors.map(calibrate).filter((c) => c.raw !== null);
  if (!done.length) return "Nenhuma leitura ainda";
  return `${plural(done.length, "sensor calibrado", "sensores calibrados")}, ${done.filter((c) => c.quality === "good").length} com folga${s.place ? `, em ${s.place}` : ""}`;
}
export const readingText = (l: number[]) => l.map((v) => fmt(v).replace(/\./g, "")).join(" ");
