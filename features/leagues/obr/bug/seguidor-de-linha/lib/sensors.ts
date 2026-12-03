/**
 * .BUG — calibração e leitura de sensores de refletância (modelo didático).
 * Os valores de leitura são fictícios, na escala 0–1023 do analogRead() de um Uno.
 */
import { clamp } from "@/features/leagues/obr/bug/shared/lib/math";

export const ADC_MAX = 1023;

/* ================================================================ CALIBRAÇÃO */

export type Calibration = { white: number; black: number };

/** Abaixo disso, a classificação fica instável (aviso de contraste baixo). */
export const LOW_CONTRAST = 100;

export type CalibrationStatus = "ok" | "low-contrast" | "invalid";

export function calibrationStatus({ white, black }: Calibration): CalibrationStatus {
  if (white === black) return "invalid";
  return Math.abs(black - white) < LOW_CONTRAST ? "low-contrast" : "ok";
}

/** Limiar médio entre as referências (estratégia inicial, não garantia). */
export function threshold({ white, black }: Calibration) {
  return (white + black) / 2;
}

/**
 * Normaliza a leitura: 0 = branco, 1 = preto.
 * O denominador negativo (preto lê menos que branco) é válido; referências
 * iguais devolvem null em vez de dividir por zero.
 */
export function blackness(raw: number, cal: Calibration): number | null {
  const span = cal.black - cal.white;
  if (span === 0) return null;
  return clamp((raw - cal.white) / span, 0, 1);
}

export type Classification = "white" | "black" | "threshold" | "invalid";

/** Classifica pela referência mais próxima (funciona com polaridade invertida). */
export function classify(raw: number, cal: Calibration): Classification {
  if (cal.white === cal.black) return "invalid";
  const dw = Math.abs(raw - cal.white);
  const db = Math.abs(raw - cal.black);
  if (dw === db) return "threshold";
  return dw < db ? "white" : "black";
}

export const CLASSIFICATION_FEEDBACK: Record<Classification, string> = {
  white: "A leitura está mais próxima do branco.",
  black: "A leitura está mais próxima do preto.",
  threshold: "A leitura está exatamente no limiar.",
  invalid: "As referências são iguais. Calibre novamente.",
};

export const LOW_CONTRAST_FEEDBACK = "As referências estão muito próximas. A classificação pode ser instável.";

/* ============================================================= ARRAY DE SENSORES */

/**
 * Quanto do campo de leitura do sensor cobre a linha (0…1), pela distância
 * do centro do sensor ao eixo da linha. `footprint` = raio do campo de leitura.
 */
export function lineCoverage(distance: number, lineWidth: number, footprint: number) {
  if (footprint <= 0) return distance <= lineWidth / 2 ? 1 : 0;
  return clamp((lineWidth / 2 + footprint - distance) / (2 * footprint), 0, 1);
}

/** Leitura bruta simulada a partir da cobertura (com ruído opcional já sorteado). */
export function rawFromCoverage(coverage: number, cal: Calibration, noise = 0) {
  return clamp(Math.round(cal.white + coverage * (cal.black - cal.white) + noise), 0, ADC_MAX);
}

export type LineEstimate =
  | { state: "lost"; position: null; sum: number }
  | { state: "ok"; position: number; sum: number };

/** Soma mínima de "preto" para confiar na posição estimada. */
export const MIN_LINE_SIGNAL = 0.35;

/**
 * Posição lateral da linha pela média ponderada (positiva = linha à direita).
 * Sem sinal suficiente devolve `lost` — nunca fabrica posição zero.
 */
export function estimatePosition(values: number[], positions: number[], minSignal = MIN_LINE_SIGNAL): LineEstimate {
  let sum = 0;
  let weighted = 0;
  for (let i = 0; i < values.length; i++) {
    const v = Number.isFinite(values[i]) ? clamp(values[i], 0, 1) : 0;
    sum += v;
    weighted += v * (positions[i] ?? 0);
  }
  if (sum < minSignal) return { state: "lost", position: null, sum };
  return { state: "ok", position: weighted / sum, sum };
}

/* ============================================ BANCADA "ONDE ESTÁ A LINHA?" (1D) */

export type SensorCount = 1 | 2 | 3 | 5;

/** Posições laterais (cm, positiva = direita) de cada configuração. */
export const ARRAY_LAYOUTS: Record<SensorCount, number[]> = {
  // um sensor posicionado sobre a borda esquerda da linha
  1: [-0.9],
  // dois sensores fora da linha: ambos leem branco com o robô centralizado
  2: [-1.6, 1.6],
  3: [-1.5, 0, 1.5],
  5: [-3, -1.5, 0, 1.5, 3],
};

export const BENCH_LINE_WIDTH = 1.8;
export const BENCH_FOOTPRINT = 0.35;
/** Acima disso o sensor "vê preto" (leitura digital). */
export const DIGITAL_THRESHOLD = 0.5;

export type BenchStatus = "detected" | "ambiguous" | "lost";

export type BenchResult = {
  values: number[];
  digital: boolean[];
  status: BenchStatus;
  /** Estimativa em cm, quando faz sentido para a configuração. */
  position: number | null;
  correction: string;
  note?: string;
};

export const BENCH_STATUS_LABEL: Record<BenchStatus, string> = {
  detected: "Linha detectada",
  ambiguous: "Leitura ambígua",
  lost: "Linha perdida",
};

/**
 * Lê a bancada: linha na posição `line` (cm, relativa ao centro do robô).
 * `crossing` = há uma linha perpendicular sob os sensores (cruzamento).
 */
export function readBench(count: SensorCount, line: number, crossing = false): BenchResult {
  const positions = ARRAY_LAYOUTS[count];
  const values = positions.map((p) => (crossing ? 1 : lineCoverage(Math.abs(p - line), BENCH_LINE_WIDTH, BENCH_FOOTPRINT)));
  const digital = values.map((v) => v >= DIGITAL_THRESHOLD);

  if (count === 1) {
    if (digital[0]) {
      return { values, digital, status: "detected", position: null, correction: "Corrigir para a esquerda", note: "O sensor vê preto: a linha passou para o lado do sensor." };
    }
    return {
      values,
      digital,
      status: "ambiguous",
      position: null,
      correction: "Corrigir para a direita",
      note: "Branco pode significar linha à direita ou linha perdida: um sensor não distingue os dois casos.",
    };
  }

  if (count === 2) {
    const [l, r] = digital;
    if (l && r) return { values, digital, status: "ambiguous", position: null, correction: "Investigar: região escura ou cruzamento", note: "Preto nos dois lados." };
    if (l) return { values, digital, status: "detected", position: null, correction: "Corrigir à esquerda" };
    if (r) return { values, digital, status: "detected", position: null, correction: "Corrigir à direita" };
    return {
      values,
      digital,
      status: "ambiguous",
      position: null,
      correction: "Avançar se a linha estiver entre os sensores",
      note: "Branco nos dois: o robô pode estar centralizado ou ter perdido a linha.",
    };
  }

  const blackCount = digital.filter(Boolean).length;
  if (crossing || blackCount === count) {
    return { values, digital, status: "ambiguous", position: null, correction: "Investigar: possível cruzamento", note: "Todos os sensores veem preto." };
  }
  const est = estimatePosition(values, positions);
  if (est.state === "lost") {
    return { values, digital, status: "lost", position: null, correction: "Recuperar a linha (não tratar como centro)" };
  }
  const p = est.position;
  const correction = Math.abs(p) < 0.25 ? "Seguir em frente" : p > 0 ? "Corrigir à direita" : "Corrigir à esquerda";
  return { values, digital, status: "detected", position: p, correction };
}
