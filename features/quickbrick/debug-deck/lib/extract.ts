import type { VariableKind } from "../types";

/**
 * Extração de informação a partir do texto das mensagens: componente
 * citado, OpMode e pares nome=valor. Só o que está escrito no registro.
 */

const COMPONENTS: [RegExp, string][] = [
  [/\bcontrol\s*hub\b/i, "Control Hub"],
  [/\bexpansion\s*hub\b/i, "Expansion Hub"],
  [/\bservo\s*hub\b/i, "Servo Hub"],
  [/\bdriver\s*(station|hub)\b/i, "Driver Station"],
  [/\b(lynx\w*|rev\s*hub)\b/i, "REV Hub (Lynx)"],
  [/\b(imu|bno055|bhi260\w*)\b/i, "IMU"],
  [/\b(webcam|camera|uvc|vision\s*portal|apriltag)\b/i, "Câmera"],
  [/\b(gamepad|joystick)\b/i, "Gamepad"],
  [/\b(motor|dcmotor\w*)\b/i, "Motor"],
  [/\bservo\b/i, "Servo"],
  [/\b(i2c|distance\s*sensor|color\s*sensor|touch\s*sensor|rev2mdistance|ultrasonic)\b/i, "Sensor"],
  [/\b(odometry|pinpoint|otos|dead\s*wheel)\b/i, "Odometria"],
  [/\b(battery|voltage|vbat)\b/i, "Bateria"],
  [/\busb\b|\bftdi\b|\bft_device\b/i, "USB"],
  [/\b(wi-?fi|wifi\s*direct|p2p|network|socket|heartbeat)\b/i, "Rede"],
];

export function detectComponent(text: string): string | null {
  for (const [re, name] of COMPONENTS) if (re.test(text)) return name;
  return null;
}

/** Marcadores de início/fim de OpMode do FTC SDK e variações comuns. */
const OPMODE_START = [
  /START\s*-\s*OPMODE\s+\/?([^/*\n]+?)\/?\s*\*{0,}\s*$/i,
  /(?:init|initializing|starting|running)\s+op\s*mode[:\s]+["“]?([\w\s.-]{2,60}?)["”]?\s*$/i,
  /\bop\s*mode\s*(?:=|:)\s*["“]?([\w.-]{2,60})["”]?/i,
];
const OPMODE_STOP = /STOP\s*-\s*OPMODE|op\s*mode\s+(?:stopped|stop requested)/i;

export function opModeTransition(message: string): { start?: string; stop?: boolean } | null {
  if (OPMODE_STOP.test(message)) return { stop: true };
  for (const re of OPMODE_START) {
    const m = re.exec(message);
    if (m) {
      const name = m[1].trim();
      if (name && !/^\$|^stop/i.test(name) && name !== "$Stop$Robot$") return { start: name };
    }
  }
  return null;
}

/** Nomes que são identificadores, não medidas: nunca viram série. */
const NOT_MEASURES = new Set([
  "pid", "tid", "uid", "id", "port", "address", "addr", "serial", "sn", "version", "ver", "build", "code", "index", "idx",
  "size", "len", "length", "hash", "line", "module", "bus", "channel", "seq", "sequence", "msgnum", "number", "ip", "mac", "rssi_id",
]);

const PAIR = /(?:^|[\s,;{(\[|])([A-Za-z][\w.]{0,40})\s*(?:=|:)\s*(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)(?:\s?(%|°C|°|ms|us|µs|s|V|mV|A|mA|W|rpm|RPM|deg|rad|Hz|in|cm|mm|ticks|tps)(?![\w]))?/g;

/** Pares nome=valor / nome: valor com unidade opcional escrita logo após o número. */
export function extractValues(message: string): { values: Record<string, number>; units: Record<string, string> } | null {
  if (message.length > 2000) return null;
  let values: Record<string, number> | null = null;
  let units: Record<string, string> | null = null;
  PAIR.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PAIR.exec(message))) {
    const name = m[1].replace(/\.$/, "");
    if (NOT_MEASURES.has(name.toLowerCase())) continue;
    const v = Number(m[2]);
    if (!Number.isFinite(v)) continue;
    values ??= {};
    values[name] = v;
    if (m[3]) {
      units ??= {};
      units[name] = normalizeUnit(m[3]);
    }
  }
  return values ? { values, units: units ?? {} } : null;
}

export function normalizeUnit(u: string): string {
  const t = u.trim();
  const map: Record<string, string> = { v: "V", mv: "mV", a: "A", ma: "mA", w: "W", rpm: "rpm", "°c": "°C", c: "°C", deg: "°", degrees: "°", "°": "°", hz: "Hz", ms: "ms", us: "µs", µs: "µs", s: "s", sec: "s", rad: "rad", "%": "%" };
  return map[t.toLowerCase()] ?? t;
}

/** Unidade escrita no cabeçalho: "Bateria (V)", "loop_ms", "temp [°C]". */
export function unitFromHeader(header: string): { name: string; unit: string | null } {
  const m = /^(.*?)[\s_]*[([]\s*([^)\]]{1,8})\s*[)\]]\s*$/.exec(header);
  if (m) return { name: m[1].trim() || header, unit: normalizeUnit(m[2]) };
  const suf = /^(.*?)[_\s](ms|us|s|v|mv|a|ma|w|rpm|deg|degc|hz|pct)$/i.exec(header);
  if (suf) {
    const raw = suf[2].toLowerCase();
    const unit = raw === "degc" ? "°C" : raw === "pct" ? "%" : normalizeUnit(raw);
    return { name: suf[1], unit };
  }
  return { name: header, unit: null };
}

const KIND_RULES: [RegExp, VariableKind][] = [
  [/(volt|batt|vbat|tens[aã]o)/i, "battery"],
  [/(current|amps?\b|corrente|_ma\b|^ma$)/i, "current"],
  [/(temp|°c)/i, "temperature"],
  [/(loop|cycle|\bdt\b|period|hz|frame)/i, "loop"],
  [/(imu|heading|yaw|pitch|roll|angle|orient|gyro)/i, "imu"],
  [/(vel|velocity|speed|rpm|tps|ticks?_?per)/i, "velocity"],
  [/(power|pwr|pot[eê]ncia)/i, "power"],
  [/(enc|encoder|ticks|pos(ition)?\b|position)/i, "encoder"],
];

export function classifyVariable(name: string, unit: string | null): VariableKind {
  if (unit === "V" || unit === "mV") return "battery";
  if (unit === "A" || unit === "mA") return "current";
  if (unit === "°C") return "temperature";
  if (unit === "rpm") return "velocity";
  for (const [re, kind] of KIND_RULES) if (re.test(name)) return kind;
  return "custom";
}

export const KIND_LABEL: Record<VariableKind, string> = {
  battery: "Tensão da bateria",
  current: "Corrente elétrica",
  velocity: "Velocidade dos motores",
  power: "Potência dos motores",
  encoder: "Posição dos encoders",
  imu: "Orientação da IMU",
  temperature: "Temperatura",
  loop: "Tempo de execução do loop",
  custom: "Variáveis personalizadas",
};

export const KIND_ORDER: VariableKind[] = ["battery", "current", "velocity", "power", "encoder", "imu", "temperature", "loop", "custom"];
