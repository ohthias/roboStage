import type { SampleStats, SensorConfig } from "../types";
import { clamp, normalize } from "./normalize";

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Média, desvio padrão, mínimo e máximo de uma amostra. */
export function sampleStats(values: number[]): SampleStats | null {
  const xs = values.filter((v) => Number.isFinite(v));
  if (xs.length === 0) return null;
  const n = xs.length;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0;
  return { n, mean, std: Math.sqrt(variance), min: Math.min(...xs), max: Math.max(...xs) };
}

/**
 * Intervalo de referência de uma superfície: a união do que foi observado
 * (mín–máx) com média ± k·desvio. Cobre o ruído que não apareceu na amostra.
 */
export function referenceInterval(s: SampleStats, k = 2): [number, number] {
  return [Math.min(s.min, s.mean - k * s.std), Math.max(s.max, s.mean + k * s.std)];
}

export function intervalsOverlap(a: SampleStats, b: SampleStats, k = 2): boolean {
  const [a0, a1] = referenceInterval(a, k);
  const [b0, b1] = referenceInterval(b, k);
  return a0 <= b1 && b0 <= a1;
}

/** Separação entre duas superfícies em desvios padrão (d′). Acima de ~6 é folgada. */
export function separation(a: SampleStats, b: SampleStats): number {
  const pooled = Math.sqrt((a.std ** 2 + b.std ** 2) / 2);
  const diff = Math.abs(a.mean - b.mean);
  if (pooled === 0) return diff === 0 ? 0 : Infinity;
  return diff / pooled;
}

export type CalibrationQuality = "good" | "weak" | "bad";

export type SensorCalibration = {
  sensorId: string;
  white: SampleStats | null;
  black: SampleStats | null;
  green: SampleStats | null;
  /** Os valores sobem sobre o escuro? null = sem amostras suficientes. */
  increasesOnDark: boolean | null;
  invert: boolean;
  min: number;
  max: number;
  threshold: number;
  band: number;
  overlapWhiteBlack: boolean;
  greenOverlaps: ("white" | "black")[];
  /** Posição do verde na escala normalizada (0–100), se capturado. */
  greenPercent: number | null;
  quality: CalibrationQuality;
  warnings: string[];
};

/**
 * Calcula a calibração de um sensor a partir das amostras de branco e preto
 * (e verde, opcional). Tudo individual: cada sensor tem a própria faixa,
 * inversão e limiar.
 */
export function computeSensorCalibration(
  sensor: SensorConfig,
  white: SampleStats | null,
  black: SampleStats | null,
  green: SampleStats | null = null,
): SensorCalibration {
  const base: SensorCalibration = {
    sensorId: sensor.id,
    white,
    black,
    green,
    increasesOnDark: null,
    invert: sensor.invert,
    min: sensor.min,
    max: sensor.max,
    threshold: sensor.threshold,
    band: sensor.band,
    overlapWhiteBlack: false,
    greenOverlaps: [],
    greenPercent: null,
    quality: "bad",
    warnings: [],
  };
  if (!white || !black) {
    base.warnings.push("Faltam amostras de branco ou de preto.");
    return base;
  }

  const increasesOnDark = black.mean > white.mean;
  const invert = !increasesOnDark;
  const isDigital = sensor.readingType === "digital";
  let min = isDigital ? sensor.min : Math.floor(Math.min(white.min, black.min));
  let max = isDigital ? sensor.max : Math.ceil(Math.max(white.max, black.max));
  if (!(max > min)) {
    min = sensor.min;
    max = sensor.max;
  }
  const scaled = { invert, min, max };
  const pct = (raw: number) => normalize(raw, scaled) ?? 0;

  const [w0, w1] = referenceInterval(white);
  const [b0, b1] = referenceInterval(black);
  const whiteEdge = Math.max(pct(w0), pct(w1));
  const blackEdge = Math.min(pct(b0), pct(b1));
  const overlap = intervalsOverlap(white, black);
  const d = separation(white, black);

  let threshold: number;
  let band: number;
  if (isDigital) {
    threshold = 50;
    band = 0;
  } else if (!overlap && blackEdge > whiteEdge) {
    threshold = (whiteEdge + blackEdge) / 2;
    band = Math.max(1, ((blackEdge - whiteEdge) / 2) * 0.9);
  } else {
    threshold = (pct(white.mean) + pct(black.mean)) / 2;
    band = 4;
  }

  const warnings: string[] = [];
  if (overlap) warnings.push("Branco e preto se sobrepõem: este sensor não diferencia as duas superfícies com confiança. Confira a altura do sensor ao chão e a luz ambiente.");
  else if (d < 6 && !isDigital) warnings.push("Pouca folga entre branco e preto: pequenas mudanças de luz ou de altura podem trocar a leitura.");
  if (Math.abs(white.mean - black.mean) < 1e-9) warnings.push("As leituras não mudaram entre as superfícies. O sensor está ligado na porta certa?");

  const greenOverlaps: ("white" | "black")[] = [];
  let greenPercent: number | null = null;
  if (green) {
    greenPercent = round1(pct(green.mean));
    if (intervalsOverlap(green, white)) greenOverlaps.push("white");
    if (intervalsOverlap(green, black)) greenOverlaps.push("black");
    if (greenOverlaps.length) {
      const names = greenOverlaps.map((g) => (g === "white" ? "branco" : "preto")).join(" e ");
      warnings.push(`O verde se confunde com o ${names} neste sensor: a identificação do verde por refletância não é confiável aqui.`);
    }
  }

  const quality: CalibrationQuality = overlap ? "bad" : d >= 6 || isDigital ? "good" : "weak";

  return {
    ...base,
    increasesOnDark,
    invert,
    min,
    max,
    threshold: round1(clamp(threshold, 1, 99)),
    band: round1(clamp(band, 0, 30)),
    overlapWhiteBlack: overlap,
    greenOverlaps,
    greenPercent,
    quality,
    warnings,
  };
}

/** Aplica a calibração sugerida (com eventuais ajustes manuais) ao sensor. */
export function applyCalibration(sensor: SensorConfig, cal: Pick<SensorCalibration, "invert" | "min" | "max" | "threshold" | "band">): SensorConfig {
  return { ...sensor, invert: cal.invert, min: cal.min, max: cal.max, threshold: cal.threshold, band: cal.band };
}
