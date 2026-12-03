import type { BoardId, RawValue, SensorConfig } from "../types";
import { defaultRange } from "./boards";
import { clamp } from "./normalize";

/**
 * Modo de demonstração: um chão virtual (retângulos em mm) sob o robô gera
 * leituras parecidas com as de sensores reais, com variação entre sensores,
 * ruído e leitura parcial na borda da linha. Nada disso vem de hardware.
 */

export type DemoSurface = "white" | "black" | "green" | "red" | "blue";
export type DemoPresetId = "white" | "line" | "green" | "curve" | "crossing" | "gap" | "route" | "custom" | "fill";

export type FloorRect = { x: number; y: number; w: number; h: number; surface: DemoSurface };

export type DemoState = {
  preset: DemoPresetId;
  /** Deslocamento lateral da linha em relação ao centro do robô (mm). */
  lineOffset: number;
  /** "up": a leitura sobe no escuro (TCRT5000, QTR-A). "down": desce no escuro. */
  polarity: "up" | "down";
  noise: boolean;
  /** Percurso animado (transição entre superfícies). */
  playing: boolean;
  /** Velocidade do percurso (mm/s). */
  speed: number;
  /** Valores manuais por id de sensor (preset "custom"). */
  manual: Record<string, RawValue>;
  /** Superfície que cobre todo o chão (preset "fill": branco, preto ou verde inteiros). */
  fill: DemoSurface;
};

export const DEFAULT_DEMO: DemoState = {
  preset: "line",
  lineOffset: 0,
  polarity: "up",
  noise: true,
  playing: false,
  speed: 120,
  manual: {},
  fill: "black",
};

export const DEMO_PRESETS: { id: DemoPresetId; label: string; description: string }[] = [
  { id: "white", label: "Superfície branca", description: "Só o fundo branco da pista." },
  { id: "line", label: "Linha preta", description: "Linha de 19 mm; mova o deslocamento para ver os sensores das bordas." },
  { id: "green", label: "Interseção verde", description: "Marcador verde ao lado da linha, antes de um cruzamento." },
  { id: "curve", label: "Curva", description: "A linha vira 90° para a direita sob a barra de sensores." },
  { id: "crossing", label: "Cruzamento", description: "Uma linha transversal cruza a linha principal." },
  { id: "gap", label: "Descontinuidade", description: "A linha some por alguns centímetros (gap)." },
  { id: "route", label: "Percurso", description: "O robô anda por um trecho com verde, cruzamento e gap: transição contínua entre superfícies." },
  { id: "custom", label: "Personalizada", description: "Ajuste à mão o valor de cada sensor." },
];

export const LINE_WIDTH = 19;
const HALF = LINE_WIDTH / 2;
const FAR = 4000;
/** Comprimento do trecho que se repete no percurso (mm). */
export const ROUTE_PERIOD = 640;

/** Nível de "escuridão" de cada superfície para um sensor de refletância (0 branco, 1 preto). */
const LEVEL: Record<DemoSurface, number> = { white: 0, black: 1, green: 0.62, red: 0.3, blue: 0.55 };
const RGB: Record<DemoSurface, [number, number, number]> = {
  white: [232, 232, 226],
  black: [24, 24, 28],
  green: [42, 150, 72],
  red: [196, 42, 40],
  blue: [40, 72, 184],
};

function routeRects(off: number): FloorRect[] {
  const rects: FloorRect[] = [];
  for (let k = -1; k <= 4; k++) {
    const b = k * ROUTE_PERIOD;
    const line = (y0: number, y1: number) => rects.push({ x: off - HALF, y: b + y0, w: LINE_WIDTH, h: y1 - y0, surface: "black" });
    line(0, 400);
    rects.push({ x: off - HALF - 25, y: b + 150, w: 25, h: 25, surface: "green" });
    rects.push({ x: -FAR, y: b + 180, w: FAR * 2, h: LINE_WIDTH, surface: "black" });
    rects.push({ x: -FAR, y: b + 300, w: FAR * 2, h: LINE_WIDTH, surface: "black" });
    line(470, ROUTE_PERIOD);
  }
  return rects;
}

/**
 * Retângulos do chão em coordenadas do mundo (x lateral, y à frente, mm).
 * `focusY` é onde está a barra de sensores, para centrar o detalhe nela.
 */
export function floorRects(preset: DemoPresetId, lineOffset: number, focusY: number, fill: DemoSurface = "black"): FloorRect[] {
  const off = lineOffset;
  const vertical: FloorRect = { x: off - HALF, y: -FAR, w: LINE_WIDTH, h: FAR * 2, surface: "black" };
  switch (preset) {
    case "white":
    case "custom":
      return [];
    case "line":
      return [vertical];
    case "green":
      return [vertical, { x: off - HALF - 25, y: focusY - 12.5, w: 25, h: 25, surface: "green" }, { x: -FAR, y: focusY + 22, w: FAR * 2, h: LINE_WIDTH, surface: "black" }];
    case "curve":
      return [
        { x: off - HALF, y: -FAR, w: LINE_WIDTH, h: FAR + focusY + HALF, surface: "black" },
        { x: off - HALF, y: focusY - HALF, w: FAR, h: LINE_WIDTH, surface: "black" },
      ];
    case "crossing":
      return [vertical, { x: -FAR, y: focusY - HALF, w: FAR * 2, h: LINE_WIDTH, surface: "black" }];
    case "gap":
      return [
        { x: off - HALF, y: -FAR, w: LINE_WIDTH, h: FAR + focusY - 30, surface: "black" },
        { x: off - HALF, y: focusY + 30, w: LINE_WIDTH, h: FAR, surface: "black" },
      ];
    case "route":
      return routeRects(off);
    case "fill":
      return [{ x: -FAR, y: -FAR, w: FAR * 2, h: FAR * 2, surface: fill }];
  }
}

export function surfaceAt(rects: FloorRect[], x: number, y: number): DemoSurface {
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.surface;
  }
  return "white";
}

/** Mistura das superfícies sob o ponto de leitura do sensor (diâmetro ~8 mm). */
export function coverage(rects: FloorRect[], x: number, y: number): Record<DemoSurface, number> {
  const out: Record<DemoSurface, number> = { white: 0, black: 0, green: 0, red: 0, blue: 0 };
  const offsets = [-4, -2, 0, 2, 4];
  let n = 0;
  for (const dx of offsets) {
    for (const dy of [-2, 0, 2]) {
      out[surfaceAt(rects, x + dx, y + dy)]++;
      n++;
    }
  }
  for (const k of Object.keys(out) as DemoSurface[]) out[k] /= n;
  return out;
}

/** Ruído gaussiano simples (Box–Muller). */
function gauss(rand: () => number): number {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Cada sensor simulado tem sua própria faixa (sensores reais nunca são idênticos). */
export function sensorCharacter(index: number): { white: number; black: number } {
  return {
    white: 0.05 + 0.035 * (((index * 7) % 5) / 4),
    black: 0.9 - 0.07 * (((index * 3) % 4) / 3),
  };
}

/** Valor bruto simulado de um sensor sobre uma mistura de superfícies. */
export function simulateValue(
  sensor: SensorConfig,
  index: number,
  mix: Record<DemoSurface, number>,
  board: BoardId,
  state: Pick<DemoState, "polarity" | "noise">,
  rand: () => number = Math.random,
): RawValue {
  const surfaces = Object.keys(mix) as DemoSurface[];
  if (sensor.readingType === "rgb") {
    const rgb = [0, 1, 2].map((c) => surfaces.reduce((acc, s) => acc + RGB[s][c] * mix[s], 0) + (state.noise ? gauss(rand) * 3 : 0));
    return rgb.map((c) => Math.round(clamp(c, 0, 255))) as [number, number, number];
  }
  const level = surfaces.reduce((acc, s) => acc + LEVEL[s] * mix[s], 0);
  if (sensor.readingType === "digital") {
    const dark = level >= 0.5 ? 1 : 0;
    return state.polarity === "up" ? dark : 1 - dark;
  }
  const { min, max } = defaultRange(board, "analog");
  const ch = sensorCharacter(index);
  let v01 = ch.white + level * (ch.black - ch.white);
  if (state.noise) v01 += gauss(rand) * 0.008;
  if (state.polarity === "down") v01 = 1 - v01;
  return Math.round(clamp(min + v01 * (max - min), min, max));
}

/** Valor bruto típico de uma superfície pura (para os atalhos do modo personalizado). */
export function surfaceValue(sensor: SensorConfig, index: number, surface: DemoSurface, board: BoardId, polarity: "up" | "down"): RawValue {
  const mix: Record<DemoSurface, number> = { white: 0, black: 0, green: 0, red: 0, blue: 0 };
  mix[surface] = 1;
  return simulateValue(sensor, index, mix, board, { polarity, noise: false });
}

/** Deslocamento lateral do robô no percurso (balanço suave para a linha cruzar os sensores). */
export function routeSway(t: number): number {
  return 7 * Math.sin(t * 1.4);
}

/**
 * Gera um pacote simulado no mesmo formato do firmware (chave = porta).
 * `travel` é quanto o robô andou (mm), `t` o tempo (s) do percurso.
 */
export function generateDemoPacket(
  state: DemoState,
  sensors: SensorConfig[],
  board: BoardId,
  focusY: number,
  travel = 0,
  t = 0,
  rand: () => number = Math.random,
): Record<string, RawValue> {
  const out: Record<string, RawValue> = {};
  if (state.preset === "custom") {
    sensors.forEach((s, i) => {
      out[s.port] = state.manual[s.id] ?? surfaceValue(s, i, "white", board, state.polarity);
    });
    return out;
  }
  const sway = state.preset === "route" ? routeSway(t) : 0;
  const rects = floorRects(state.preset, state.lineOffset - sway, focusY, state.fill);
  sensors.forEach((s, i) => {
    const mix = coverage(rects, s.position.x, s.position.y + travel);
    out[s.port] = simulateValue(s, i, mix, board, state, rand);
  });
  return out;
}
