import type { ClockKind, LogRecord, ParseResult, Severity } from "../../types";
import { detectComponent, extractValues, opModeTransition } from "../extract";
import { normalizeSeverity } from "../severity";
import { parseTimeText } from "../time";
import { dominantClock, makeRecord, telemetryFromRecords } from "./common";

/**
 * Parser de logs em texto: formatos do Android Logcat (threadtime, time,
 * brief, Android Studio novo e antigo), arquivos do FTC SDK
 * (robotControllerLog.txt, driverStationLog.txt, match logs) e logs
 * genéricos com data e nível. Linhas que não se encaixam viram
 * continuação (stack trace, mensagem multilinha) ou registro bruto —
 * nunca são descartadas.
 */

interface Header {
  format: string;
  timeText: string | null;
  pid: number | null;
  tid: number | null;
  severity: Severity;
  tag: string | null;
  message: string;
}

const T = String.raw`\d{1,2}:\d{2}:\d{2}(?:[.,]\d{1,9})?`;
const LV = "[VDIWEFA]";

type Pattern = { format: string; re: RegExp; map: (m: RegExpExecArray) => Header };

const num = (s: string | undefined) => (s == null || s === "" || !/^\d+$/.test(s) ? null : Number(s));
const tag = (s: string | undefined) => {
  const t = (s ?? "").trim();
  return t ? t : null;
};

const PATTERNS: Pattern[] = [
  {
    // threadtime (padrão do FTC SDK e do adb logcat): 12-04 21:38:01.123  1234  1250 E RobotCore: msg
    format: "logcat-threadtime",
    re: new RegExp(String.raw`^(?:(\d{4})-)?(\d{2}-\d{2})\s+(${T})\s+(?:\S+\s+)??(\d+)\s+(\d+)\s+(${LV})\s+([^:]*?)\s*:\s?(.*)$`),
    map: (m) => ({ format: "logcat-threadtime", timeText: `${m[1] ? `${m[1]}-` : ""}${m[2]} ${m[3]}`, pid: num(m[4]), tid: num(m[5]), severity: normalizeSeverity(m[6]), tag: tag(m[7]), message: m[8] }),
  },
  {
    // Android Studio (Logcat novo): 2026-12-04 21:38:01.123  1234-1250  RobotCore  com.qualcomm.ftcrobotcontroller  E  msg
    format: "android-studio",
    re: new RegExp(String.raw`^(\d{4}-\d{2}-\d{2})\s+(${T})\s+(\d+)-(\d+)\s+(\S+)\s+(\S+)\s+(${LV})\s{1,}(.*)$`),
    map: (m) => ({ format: "android-studio", timeText: `${m[1]} ${m[2]}`, pid: num(m[3]), tid: num(m[4]), severity: normalizeSeverity(m[7]), tag: tag(m[5]), message: m[8] }),
  },
  {
    // Android Studio (antigo): 2026-12-04 21:38:01.123 1234-1250/com.pkg E/RobotCore: msg
    format: "android-studio-legacy",
    re: new RegExp(String.raw`^(\d{4}-\d{2}-\d{2})\s+(${T})\s+(\d+)-(\d+)(?:\/\S*)?\s+(${LV})\/([^:]*?):\s?(.*)$`),
    map: (m) => ({ format: "android-studio-legacy", timeText: `${m[1]} ${m[2]}`, pid: num(m[3]), tid: num(m[4]), severity: normalizeSeverity(m[5]), tag: tag(m[6]), message: m[7] }),
  },
  {
    // logcat -v time: 12-04 21:38:01.123 E/RobotCore( 1234): msg
    format: "logcat-time",
    re: new RegExp(String.raw`^(\d{2}-\d{2})\s+(${T})\s+(${LV})\/([^(]*?)\(\s*(\d+)\):\s?(.*)$`),
    map: (m) => ({ format: "logcat-time", timeText: `${m[1]} ${m[2]}`, pid: num(m[5]), tid: null, severity: normalizeSeverity(m[3]), tag: tag(m[4]), message: m[6] }),
  },
  {
    // logcat -v brief: E/RobotCore( 1234): msg
    format: "logcat-brief",
    re: new RegExp(String.raw`^(${LV})\/([^(]*?)\(\s*(\d+)\):\s?(.*)$`),
    map: (m) => ({ format: "logcat-brief", timeText: null, pid: num(m[3]), tid: null, severity: normalizeSeverity(m[1]), tag: tag(m[2]), message: m[4] }),
  },
  {
    // genérico com data e nível: 2026-12-04 21:38:01,123 [ERROR] Tag - msg | [2026-12-04T21:38:01Z] WARN msg
    format: "generic-level",
    re: new RegExp(
      String.raw`^\[?(\d{4}-\d{2}-\d{2}[T\s]${T}(?:Z|[+-]\d{2}:?\d{2})?|\d{2}-\d{2}\s+${T}|${T})\]?\s*[-|]?\s*\[?(VERBOSE|TRACE|DEBUG|INFO|NOTICE|WARN(?:ING)?|ERROR|SEVERE|FATAL|CRITICAL|ASSERT)\]?\s*(?:\[([\w.$/-]{1,60})\]\s*)?[-:|]?\s*(.*)$`,
      "i",
    ),
    map: (m) => ({ format: "generic-level", timeText: m[1], pid: null, tid: null, severity: normalizeSeverity(m[2]), tag: tag(m[3]), message: m[4] }),
  },
  {
    // nível sem data: [ERROR] msg | WARN: msg
    format: "generic-level-notime",
    re: /^\[?(VERBOSE|TRACE|DEBUG|INFO|WARN(?:ING)?|ERROR|SEVERE|FATAL|CRITICAL)\]?\s*[:|-]\s*(?:\[([\w.$/-]{1,60})\]\s*)?(.*)$/,
    map: (m) => ({ format: "generic-level-notime", timeText: null, pid: null, tid: null, severity: normalizeSeverity(m[1]), tag: tag(m[2]), message: m[3] }),
  },
  {
    // só data: 2026-12-04 21:38:01.123 msg
    format: "generic-time",
    re: new RegExp(String.raw`^\[?(\d{4}-\d{2}-\d{2}[T\s]${T}(?:Z|[+-]\d{2}:?\d{2})?|\d{2}-\d{2}\s+${T})\]?\s+[-|:]?\s*(.+)$`),
    map: (m) => ({ format: "generic-time", timeText: m[1], pid: null, tid: null, severity: "unknown", tag: null, message: m[2] }),
  },
];

const FORMAT_LABEL: Record<string, string> = {
  "logcat-threadtime": "Logcat (threadtime) / FTC SDK",
  "android-studio": "Logcat do Android Studio",
  "android-studio-legacy": "Logcat do Android Studio (antigo)",
  "logcat-time": "Logcat (time)",
  "logcat-brief": "Logcat (brief)",
  "generic-level": "Log com data e nível",
  "generic-level-notime": "Log com nível",
  "generic-time": "Log com data",
};

const STACK_LINE = /^(\s+at\s|\s*at [\w$.<>/]+\(|Caused by:|\s*\.\.\. \d+ more|\s*Suppressed:|\t|\s{2,}\S)/;
const STACK_MSG = /^(\s*at [\w$.<>/]+\(|\s*Caused by:|\s*\.\.\. \d+ more|\s*Suppressed:|\s{2,}at\s|\t)/;

function parseHeader(line: string, preferred: Pattern | null): { header: Header; pattern: Pattern } | null {
  if (preferred) {
    const m = preferred.re.exec(line);
    if (m) return { header: preferred.map(m), pattern: preferred };
  }
  for (const p of PATTERNS) {
    if (p === preferred) continue;
    const m = p.re.exec(line);
    if (m) return { header: p.map(m), pattern: p };
  }
  return null;
}

export function detectOrigin(fileName: string, sample: string, format: string): string | null {
  const n = fileName.toLowerCase();
  if (/matchlog|match[-_ ]?\d/.test(n)) return "Robot Controller (match log)";
  if (/robotcontroller|ftcrobotcontroller/.test(n)) return "Robot Controller";
  if (/driverstation|ftcdriverstation|driverhub/.test(n)) return "Driver Station";
  if (format.startsWith("android-studio")) return "Android Studio (Logcat)";
  if (/\b(FtcRobotControllerActivity|RobotCore|LynxModule|LynxUsb|HardwareMap)\b/.test(sample)) return "Robot Controller (provável)";
  if (/\b(FtcDriverStationActivity|DriverStation)\b/.test(sample)) return "Driver Station (provável)";
  return null;
}

export function parseTextLog(fileName: string, fileSize: number, text: string): ParseResult {
  const lines = text.split(/\r\n|\n|\r/);
  if (lines.length && lines[lines.length - 1] === "") lines.pop();

  const records: LogRecord[] = [];
  const formatCount = new Map<string, number>();
  const clocks = new Map<ClockKind, number>();
  const units = new Map<string, Map<string, number>>();
  let preferred: Pattern | null = null;
  let opMode: string | null = null;
  let rawCount = 0;
  let last: LogRecord | null = null;

  const finish = (r: LogRecord) => {
    const extracted = extractValues(r.message.split("\n", 1)[0]);
    if (extracted) {
      r.values = extracted.values;
      for (const [k, u] of Object.entries(extracted.units)) {
        let m = units.get(k);
        if (!m) units.set(k, (m = new Map()));
        m.set(u, (m.get(u) ?? 0) + 1);
      }
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;
    if (!line.trim()) continue;

    // linhas de separação do logcat ("--------- beginning of main")
    if (/^-{5,}\s*beginning of/i.test(line)) continue;

    const hit = parseHeader(line, preferred);
    if (hit) {
      const h = hit.header;
      preferred = hit.pattern;
      formatCount.set(h.format, (formatCount.get(h.format) ?? 0) + 1);

      // stack trace impresso linha a linha com o mesmo cabeçalho: junta ao anterior
      if (last && last.parsed && STACK_MSG.test(h.message) && last.tag === h.tag && last.pid === h.pid && last.tid === h.tid && last.severity === h.severity) {
        last.message += `\n${h.message}`;
        last.raw += `\n${line}`;
        last.lineEnd = lineNo;
        continue;
      }

      const parsedTime = h.timeText ? parseTimeText(h.timeText) : null;
      if (parsedTime) clocks.set(parsedTime.clock, (clocks.get(parsedTime.clock) ?? 0) + 1);

      const transition = opModeTransition(h.message);
      if (transition?.start) opMode = transition.start;

      const rec = makeRecord({
        id: records.length,
        time: parsedTime?.t ?? null,
        timeText: h.timeText,
        severity: h.severity,
        tag: h.tag,
        message: h.message,
        pid: h.pid,
        tid: h.tid,
        component: detectComponent(`${h.tag ?? ""} ${h.message}`),
        opMode,
        line: lineNo,
        raw: line,
      });
      if (transition?.stop) opMode = null;
      if (last) finish(last);
      records.push(rec);
      last = rec;
      continue;
    }

    // sem cabeçalho: continuação (stack trace/mensagem multilinha) ou registro bruto
    if (last && (STACK_LINE.test(line) || (last.parsed && last.lineEnd === lineNo - 1 && /[:{[(,]\s*$/.test(last.message.split("\n").at(-1) ?? "")))) {
      last.message += `\n${line}`;
      last.raw += `\n${line}`;
      last.lineEnd = lineNo;
      continue;
    }

    rawCount++;
    const rec = makeRecord({
      id: records.length,
      message: line,
      line: lineNo,
      raw: line,
      parsed: false,
      opMode,
      component: detectComponent(line),
    });
    if (last) finish(last);
    records.push(rec);
    last = rec;
  }
  if (last) finish(last);

  let main = "text";
  let best = 0;
  for (const [f, c] of formatCount) if (c > best) (main = f), (best = c);

  const logClock = dominantClock(clocks);
  // registros de outro relógio (raros) ficam sem tempo para não misturar escalas
  if (clocks.size > 1) {
    for (const r of records) {
      if (r.timeText && r.time != null && parseTimeText(r.timeText)?.clock !== logClock) r.time = null;
    }
  }

  const warnings: string[] = [];
  if (!formatCount.size) warnings.push("Nenhuma linha seguiu um formato de log conhecido. Todo o conteúdo foi mantido como registros brutos.");
  else if (rawCount) warnings.push(`${rawCount.toLocaleString("pt-BR")} linha(s) não seguiram o formato reconhecido e foram mantidas como registros brutos.`);
  if (logClock === "month-day") warnings.push("O logcat não grava o ano: as datas aparecem como dia/mês e hora, exatamente como no arquivo.");
  if (main === "logcat-brief") warnings.push("O formato brief não tem horário: a linha do tempo e a correlação com telemetria ficam indisponíveis.");

  const sample = lines.slice(0, 400).join("\n");
  return {
    fileName,
    fileSize,
    format: formatCount.size ? "logcat" : "text",
    formatLabel: FORMAT_LABEL[main] ?? "Texto sem formato reconhecido",
    origin: detectOrigin(fileName, sample, main),
    records,
    logClock,
    logTimeUnit: "ms",
    table: null,
    telemetry: telemetryFromRecords(fileName, records, units, logClock, "ms"),
    lineCount: lines.length,
    warnings,
  };
}
