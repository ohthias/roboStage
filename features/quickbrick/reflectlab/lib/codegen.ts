import type { BoardId, SensorConfig } from "../types";
import { BOARDS, findPort } from "./boards";

/** Gera o firmware de leitura e as funções de calibração em C++ (Arduino). */

export type FirmwareOptions = {
  board: BoardId;
  baudRate: number;
  intervalMs: number;
  sensors: SensorConfig[];
  /** Envia todas as portas analógicas da placa: trocar a porta de um sensor não exige recarregar. */
  scanAllPorts: boolean;
  generatedAt?: Date;
};

type Channel = { key: string; pin: string; kind: "analog" | "digital" | "rgb"; label: string };

const dateBR = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Texto seguro para comentário C++ (sem quebrar o bloco). */
function c(text: string): string {
  return text.replace(/\*\//g, "* /").replace(/[\r\n]+/g, " ").slice(0, 60);
}

/** Canais que o firmware vai enviar, na ordem física configurada. */
export function firmwareChannels(opts: Pick<FirmwareOptions, "board" | "sensors" | "scanAllPorts">): Channel[] {
  const channels: Channel[] = [];
  const seen = new Set<string>();
  const push = (ch: Channel) => {
    if (seen.has(ch.key)) return;
    seen.add(ch.key);
    channels.push(ch);
  };
  for (const s of opts.sensors) {
    const p = findPort(opts.board, s.port);
    if (!p) continue;
    push({ key: p.id, pin: p.pin, kind: s.readingType, label: s.name });
  }
  if (opts.scanAllPorts) {
    for (const p of BOARDS[opts.board].ports.filter((x) => x.analog)) push({ key: p.id, pin: p.pin, kind: "analog", label: "varredura" });
  }
  return channels;
}

/** Estimativa do tamanho da linha e se cabe no intervalo com o baud rate escolhido. */
export function estimateLink(opts: FirmwareOptions): { lineBytes: number; msPerLine: number; fits: boolean; maxRateHz: number } {
  const channels = firmwareChannels(opts);
  const perChannel = channels.reduce((acc, ch) => acc + ch.key.length + 4 + (ch.kind === "rgb" ? 13 : ch.kind === "digital" ? 1 : String(BOARDS[opts.board].adcMax).length), 0);
  const lineBytes = 14 + perChannel + 2;
  const bytesPerMs = opts.baudRate / 10 / 1000;
  const msPerLine = lineBytes / bytesPerMs;
  return { lineBytes, msPerLine, fits: msPerLine <= opts.intervalMs * 0.8, maxRateHz: Math.floor(1000 / Math.max(opts.intervalMs, msPerLine)) };
}

export function generateFirmware(opts: FirmwareOptions): string {
  const board = BOARDS[opts.board];
  const channels = firmwareChannels(opts);
  const date = dateBR(opts.generatedAt ?? new Date());
  const n = channels.length;
  const list = (f: (ch: Channel) => string) => channels.map(f).join(", ");
  const isEsp = opts.board === "esp32";
  const rgb = channels.map((ch, i) => ({ ch, i })).filter((x) => x.ch.kind === "rgb");
  const hasDigital = channels.some((ch) => ch.kind !== "analog");
  if (n === 0) {
    return [
      "/*",
      " * ReflectLab — nenhum sensor configurado.",
      " * Adicione ao menos um sensor no ReflectLab e gere o código de novo.",
      " */",
      "",
      "void setup() {}",
      "void loop() {}",
      "",
    ].join("\n");
  }

  const names = opts.sensors
    .map((s, i) => ` *   ${String(i + 1).padStart(2, " ")}. ${c(s.name)} → ${s.port} (${s.readingType === "analog" ? "analógica" : s.readingType === "digital" ? "digital" : "RGB"})`)
    .join("\n");

  const lines: string[] = [];
  lines.push(
    "/*",
    " * ReflectLab — firmware de leitura de sensores",
    ` * Gerado pelo RoboStage (QuickBrick Studio) em ${date}`,
    ` * Placa: ${board.name} · Baud rate: ${opts.baudRate} · Intervalo: ${opts.intervalMs} ms`,
    " *",
    " * Sensores (da esquerda para a direita):",
    names || " *   (nenhum sensor configurado)",
    opts.scanAllPorts ? " *\n * Modo varredura: envia também todas as portas analógicas da placa,\n * então trocar a porta de um sensor no ReflectLab não exige recarregar." : " *",
    " *",
    " * Envia uma linha JSON por leitura (NDJSON), por exemplo:",
    ` *   {"sensors":{${channels.slice(0, 3).map((ch) => `"${ch.key}":${ch.kind === "rgb" ? "[120,200,90]" : ch.kind === "digital" ? "1" : "512"}`).join(",")}}}`,
    " *",
    " * Como usar: carregue pela Arduino IDE, FECHE o Monitor Serial e conecte",
    " * no ReflectLab com o mesmo baud rate.",
    " */",
    "",
    `const unsigned long BAUD_RATE = ${opts.baudRate};`,
    `unsigned long intervalMs = ${opts.intervalMs};`,
    "",
    "const uint8_t SENSOR_COUNT = " + n + ";",
  );
  if (n > 0) {
    lines.push(
      `const uint8_t SENSOR_PINS[SENSOR_COUNT] = { ${list((ch) => ch.pin)} };`,
      `const char* const SENSOR_KEYS[SENSOR_COUNT] = { ${list((ch) => `"${ch.key}"`)} };`,
      `// 0 = analógica, 1 = digital, 2 = RGB`,
      `const uint8_t SENSOR_KIND[SENSOR_COUNT] = { ${list((ch) => (ch.kind === "analog" ? "0" : ch.kind === "digital" ? "1" : "2"))} };`,
    );
  }
  lines.push("");

  if (rgb.length) {
    lines.push(
      "/*",
      " * Sensores RGB: cada modelo (TCS34725, TCS3200, APDS-9960…) tem a sua",
      " * biblioteca. Complete a leitura abaixo; os valores vão como [r,g,b].",
      " */",
      "void readColor(uint8_t i, int &r, int &g, int &b) {",
      "  r = 0; g = 0; b = 0;",
      "  switch (i) {",
      ...rgb.map(({ ch, i }) => `    case ${i}: // ${c(ch.label)} (${ch.key})\n      // r = ...; g = ...; b = ...;\n      break;`),
      "  }",
      "}",
      "",
    );
  }

  lines.push(
    "void sendHello() {",
    `  Serial.print(F("{\\"hello\\":\\"reflectlab\\",\\"v\\":1,\\"board\\":\\"${opts.board}\\",\\"interval\\":"));`,
    "  Serial.print(intervalMs);",
    '  Serial.print(F(",\\"ports\\":["));',
    "  for (uint8_t i = 0; i < SENSOR_COUNT; i++) {",
    "    if (i) Serial.print(',');",
    "    Serial.print('\"');",
    "    Serial.print(SENSOR_KEYS[i]);",
    "    Serial.print('\"');",
    "  }",
    '  Serial.println(F("]}"));',
    "}",
    "",
    "// Comandos opcionais enviados pelo ReflectLab: \"PING\" e \"INTERVAL 20\".",
    "void readCommands() {",
    "  static char buf[24];",
    "  static uint8_t len = 0;",
    "  while (Serial.available()) {",
    "    char ch = (char)Serial.read();",
    "    if (ch == '\\n' || ch == '\\r') {",
    "      buf[len] = 0;",
    '      if (strcmp(buf, "PING") == 0) {',
    "        sendHello();",
    '      } else if (strncmp(buf, "INTERVAL ", 9) == 0) {',
    "        long v = atol(buf + 9);",
    "        if (v >= 5 && v <= 1000) intervalMs = (unsigned long)v;",
    "        sendHello();",
    "      }",
    "      len = 0;",
    "    } else if (len < sizeof(buf) - 1) {",
    "      buf[len++] = ch;",
    "    }",
    "  }",
    "}",
    "",
    "void setup() {",
    "  Serial.begin(BAUD_RATE);",
  );
  if (isEsp) lines.push("  analogReadResolution(12);        // 0 a 4095", "  analogSetAttenuation(ADC_11db);   // faixa de 0 a ~3,3 V");
  if (hasDigital) {
    lines.push("  for (uint8_t i = 0; i < SENSOR_COUNT; i++) {", "    if (SENSOR_KIND[i] == 1) pinMode(SENSOR_PINS[i], INPUT);", "  }");
  }
  if (rgb.length) lines.push("  // Inicialize aqui os sensores RGB (ex.: tcs.begin()).");
  lines.push(
    "  delay(50);",
    "  sendHello();",
    "}",
    "",
    "void loop() {",
    "  readCommands();",
    "  static unsigned long last = 0;",
    "  unsigned long now = millis();",
    "  if (now - last < intervalMs) return;",
    "  last = now;",
    "",
    '  Serial.print(F("{\\"sensors\\":{"));',
    "  for (uint8_t i = 0; i < SENSOR_COUNT; i++) {",
    "    if (i) Serial.print(',');",
    "    Serial.print('\"');",
    "    Serial.print(SENSOR_KEYS[i]);",
    '    Serial.print(F("\\":"));',
  );
  if (rgb.length) {
    lines.push(
      "    if (SENSOR_KIND[i] == 2) {",
      "      int r, g, b;",
      "      readColor(i, r, g, b);",
      "      Serial.print('['); Serial.print(r); Serial.print(','); Serial.print(g); Serial.print(','); Serial.print(b); Serial.print(']');",
      "    } else if (SENSOR_KIND[i] == 1) {",
      "      Serial.print(digitalRead(SENSOR_PINS[i]));",
      "    } else {",
      "      Serial.print(analogRead(SENSOR_PINS[i]));",
      "    }",
    );
  } else if (hasDigital) {
    lines.push("    if (SENSOR_KIND[i] == 1) Serial.print(digitalRead(SENSOR_PINS[i]));", "    else Serial.print(analogRead(SENSOR_PINS[i]));");
  } else {
    lines.push("    Serial.print(analogRead(SENSOR_PINS[i]));");
  }
  lines.push("  }", '  Serial.println(F("}}"));', "}", "");
  return lines.join("\n");
}

/** Funções de normalização, inversão e classificação com os valores da calibração. */
export function generateCalibrationCode(opts: { board: BoardId; sensors: SensorConfig[]; calibratedAt: number | null; generatedAt?: Date }): string {
  const sensors = opts.sensors.filter((s) => s.readingType !== "rgb");
  const n = sensors.length;
  const date = dateBR(opts.generatedAt ?? new Date());
  const cal = opts.calibratedAt ? dateBR(new Date(opts.calibratedAt)) : null;
  const arr = (f: (s: SensorConfig) => string | number) => sensors.map(f).join(", ");
  const pins = arr((s) => findPort(opts.board, s.port)?.pin ?? "0");
  const permil = (v: number) => Math.round(v * 10);

  return [
    "/*",
    " * ReflectLab — funções de calibração dos sensores",
    ` * Gerado pelo RoboStage em ${date}${cal ? ` · calibração de ${cal}` : " · ainda sem calibração (valores padrão)"}`,
    ` * Placa: ${BOARDS[opts.board].name}`,
    " *",
    " * Cole este arquivo como uma nova aba do seu programa (mesma pasta do .ino",
    " * principal). Ele não tem setup() nem loop(): só as funções.",
    " *",
    " * Índices (da esquerda para a direita):",
    ...sensors.map((s, i) => ` *   ${i}: ${c(s.name)} (${s.port})${s.invert ? " · leitura invertida" : ""}`),
    " *",
    " * Escala normalizada: 0 = claro (branco), 1000 = escuro (preto).",
    " */",
    "",
    `const uint8_t RL_COUNT = ${n};`,
    n
      ? [
          `const uint8_t RL_PINS[RL_COUNT]      = { ${pins} };`,
          `const bool    RL_DIGITAL[RL_COUNT]   = { ${arr((s) => (s.readingType === "digital" ? "true" : "false"))} };`,
          `const int     RL_MIN[RL_COUNT]       = { ${arr((s) => Math.round(s.min))} };`,
          `const int     RL_MAX[RL_COUNT]       = { ${arr((s) => Math.round(s.max))} };`,
          `const bool    RL_INVERT[RL_COUNT]    = { ${arr((s) => (s.invert ? "true" : "false"))} };`,
          `const int     RL_THRESHOLD[RL_COUNT] = { ${arr((s) => permil(s.threshold))} }; // 0–1000`,
          `const int     RL_BAND[RL_COUNT]      = { ${arr((s) => permil(s.band))} };      // faixa intermediária (±)`,
        ].join("\n")
      : "// Nenhum sensor analógico ou digital configurado.",
    "",
    "enum RlSurface : uint8_t { RL_CLARO = 0, RL_INTERMEDIARIO = 1, RL_ESCURO = 2, RL_DESCONHECIDA = 3 };",
    "",
    "// Leitura bruta do sensor i.",
    "int rlRead(uint8_t i) {",
    "  return RL_DIGITAL[i] ? digitalRead(RL_PINS[i]) : analogRead(RL_PINS[i]);",
    "}",
    "",
    "// Inversão lógica: mínimo + máximo − bruto. Não muda o sinal elétrico.",
    "int rlInterpret(uint8_t i, int raw) {",
    "  return RL_INVERT[i] ? RL_MIN[i] + RL_MAX[i] - raw : raw;",
    "}",
    "",
    "// 0 (claro) a 1000 (escuro).",
    "int rlNormalize(uint8_t i, int raw) {",
    "  long span = (long)RL_MAX[i] - RL_MIN[i];",
    "  if (span <= 0) return 0;",
    "  long v = ((long)rlInterpret(i, raw) - RL_MIN[i]) * 1000L / span;",
    "  return (int)constrain(v, 0L, 1000L);",
    "}",
    "",
    "// Claro, intermediário, escuro ou desconhecida (fora da faixa calibrada).",
    "RlSurface rlClassify(uint8_t i, int raw) {",
    "  long span = (long)RL_MAX[i] - RL_MIN[i];",
    "  long tol = span * 8 / 100;",
    "  if (raw < RL_MIN[i] - tol || raw > RL_MAX[i] + tol) return RL_DESCONHECIDA;",
    "  int n = rlNormalize(i, raw);",
    "  if (RL_BAND[i] <= 0) return n >= RL_THRESHOLD[i] ? RL_ESCURO : RL_CLARO;",
    "  if (n <= RL_THRESHOLD[i] - RL_BAND[i]) return RL_CLARO;",
    "  if (n >= RL_THRESHOLD[i] + RL_BAND[i]) return RL_ESCURO;",
    "  return RL_INTERMEDIARIO;",
    "}",
    "",
    "// Estado lógico: true = sobre a linha (escuro).",
    "bool rlOnLine(uint8_t i) {",
    "  return rlNormalize(i, rlRead(i)) >= RL_THRESHOLD[i];",
    "}",
    "",
    "/* Exemplo de uso no seu loop():",
    " *",
    " *   for (uint8_t i = 0; i < RL_COUNT; i++) {",
    " *     int raw = rlRead(i);",
    " *     if (rlClassify(i, raw) == RL_ESCURO) { ... }",
    " *   }",
    " */",
    "",
  ].join("\n");
}
