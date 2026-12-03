import type { RawValue } from "../types";

/**
 * Protocolo do ReflectLab: JSON delimitado por quebra de linha (NDJSON).
 *
 *   {"sensors":{"A0":820,"A1":180,"A2":430}}
 *   {"sensors":{"A0":[120,200,90]}}            ← sensor RGB
 *   {"sensors":{"D4":"verde"}}                  ← sensor que já identifica a cor
 *   {"hello":"reflectlab","v":1,"board":"uno","interval":20,"ports":["A0","A1"]}
 *
 * Cada pacote é validado antes de chegar à interface.
 */

export const PROTOCOL_VERSION = 1;
export const MAX_LINE_LENGTH = 2048;
const KEY_RE = /^[A-Za-z][A-Za-z0-9_]{0,15}$/;
const MAX_ABS = 1_000_000;

export type ReadingsPacket = { kind: "readings"; values: Record<string, RawValue>; dropped: string[] };
export type HelloPacket = { kind: "hello"; firmware: string; version: number; board?: string; intervalMs?: number; ports?: string[] };
export type Packet = ReadingsPacket | HelloPacket;

export type ParseResult =
  | { ok: true; packet: Packet }
  | { ok: false; reason: "empty" | "not-json" | "invalid" | "too-long"; message: string };

/**
 * Junta pedaços recebidos da serial e devolve só linhas completas. O resto
 * fica guardado até a próxima quebra de linha (pacote incompleto). Linhas
 * gigantes sem quebra são descartadas para não acumular memória.
 */
export class LineBuffer {
  private rest = "";
  overflowed = 0;

  push(chunk: string): string[] {
    this.rest += chunk;
    const parts = this.rest.split(/\r?\n|\r/);
    this.rest = parts.pop() ?? "";
    if (this.rest.length > MAX_LINE_LENGTH) {
      this.rest = "";
      this.overflowed++;
    }
    return parts.filter((p) => p.trim().length > 0);
  }

  /** Descarta o pedaço incompleto (ao reconectar). */
  reset() {
    this.rest = "";
  }

  get pending(): string {
    return this.rest;
  }
}

function validValue(v: unknown): RawValue | null {
  if (typeof v === "number") return Number.isFinite(v) && Math.abs(v) <= MAX_ABS ? v : null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (Array.isArray(v)) {
    if (v.length !== 3 || !v.every((c) => typeof c === "number" && Number.isFinite(c) && c >= 0 && c <= MAX_ABS)) return null;
    return [v[0], v[1], v[2]] as [number, number, number];
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (["r", "g", "b"].every((k) => typeof o[k] === "number")) return validValue([o.r, o.g, o.b]);
    return null;
  }
  if (typeof v === "string") {
    const s = v.trim();
    return s.length > 0 && s.length <= 24 ? s : null;
  }
  return null;
}

export function parseLine(line: string): ParseResult {
  const text = line.trim();
  if (!text) return { ok: false, reason: "empty", message: "Linha vazia." };
  if (text.length > MAX_LINE_LENGTH) return { ok: false, reason: "too-long", message: "Linha longa demais." };
  if (text[0] !== "{") return { ok: false, reason: "not-json", message: "Texto que não é JSON (mensagem de boot ou Serial.print de depuração)." };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not-json", message: "JSON incompleto ou malformado." };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, reason: "invalid", message: "O pacote precisa ser um objeto JSON." };
  const obj = data as Record<string, unknown>;

  if (typeof obj.hello === "string") {
    const ports = Array.isArray(obj.ports) ? obj.ports.filter((p): p is string => typeof p === "string" && KEY_RE.test(p)) : undefined;
    return {
      ok: true,
      packet: {
        kind: "hello",
        firmware: obj.hello.slice(0, 40),
        version: typeof obj.v === "number" ? obj.v : 0,
        board: typeof obj.board === "string" ? obj.board.slice(0, 20) : undefined,
        intervalMs: typeof obj.interval === "number" && obj.interval > 0 ? obj.interval : undefined,
        ports,
      },
    };
  }

  const sensors = obj.sensors;
  if (!sensors || typeof sensors !== "object" || Array.isArray(sensors)) {
    return { ok: false, reason: "invalid", message: 'Faltou o campo "sensors" com as leituras.' };
  }
  const values: Record<string, RawValue> = {};
  const dropped: string[] = [];
  for (const [key, raw] of Object.entries(sensors as Record<string, unknown>)) {
    const v = KEY_RE.test(key) ? validValue(raw) : null;
    if (v == null) dropped.push(key);
    else values[key] = v;
  }
  if (Object.keys(values).length === 0) return { ok: false, reason: "invalid", message: "Nenhuma leitura válida no pacote." };
  return { ok: true, packet: { kind: "readings", values, dropped } };
}

/** Nomes de cor aceitos de sensores que já identificam a cor. */
export const COLOR_NAME_ALIASES: Record<string, "white" | "black" | "green" | "red" | "blue"> = {
  white: "white",
  branco: "white",
  black: "black",
  preto: "black",
  green: "green",
  verde: "green",
  red: "red",
  vermelho: "red",
  blue: "blue",
  azul: "blue",
};
