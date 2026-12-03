/* ReflectLab — tipos compartilhados da ferramenta. */

export type BoardId = "uno" | "nano" | "mega" | "esp32";

/** Como o sensor é lido pelo firmware. */
export type ReadingType = "analog" | "digital" | "rgb";

/** Modo de interpretação da tela. */
export type DetectionMode = "reflectance" | "color";

/** De onde vêm os dados mostrados. */
export type DataSource = "serial" | "demo";

/** Posição relativa no robô, em mm: x lateral (− esquerda, + direita), y à frente do eixo. */
export type SensorPosition = { x: number; y: number };

export type SensorConfig = {
  /** Identificador estável (não muda ao renomear ou reordenar). */
  id: string;
  name: string;
  /** Porta física: "A0", "D7", "GPIO34"… */
  port: string;
  readingType: ReadingType;
  position: SensorPosition;
  /** Inverte só a interpretação lógica (min + max − bruto). Nunca altera o valor bruto. */
  invert: boolean;
  /** Faixa bruta usada para normalizar. */
  min: number;
  max: number;
  /** Limiar de detecção, em % normalizado (0 = claro, 100 = escuro). */
  threshold: number;
  /** Meia largura da faixa "intermediário" em torno do limiar, em pontos percentuais. */
  band: number;
};

/** Estatística de uma amostra de leituras (valor bruto). */
export type SampleStats = {
  n: number;
  mean: number;
  std: number;
  min: number;
  max: number;
};

/** Superfície de referência cadastrada (ex.: "Verde da arena"), por sensor. */
export type ReferenceSurface = {
  id: string;
  name: string;
  /** Cor de exibição (hex). */
  swatch: string;
  /** Estatística bruta por id de sensor (modo refletância). */
  stats: Record<string, SampleStats>;
  /** Média RGB por id de sensor (modo cores). */
  rgb?: Record<string, [number, number, number]>;
  createdAt: number;
};

/** Valor recebido de um sensor: número (analógico/digital), [r,g,b] ou nome de cor. */
export type RawValue = number | [number, number, number] | string;

export type ReflectanceClass = "light" | "dark" | "intermediate" | "unknown" | "none";

export type ColorClass = "white" | "black" | "green" | "red" | "blue" | "custom" | "unknown" | "none";

export type LayoutSettings = {
  /** Distribui os sensores em linha, na ordem da lista. */
  auto: boolean;
  /** Espaçamento entre sensores (mm). */
  spacing: number;
  /** Distância da barra de sensores à frente do eixo (mm). */
  forward: number;
};

export type ReflectLabConfig = {
  version: 1;
  board: BoardId;
  baudRate: number;
  /** Intervalo de amostragem do firmware (ms). */
  intervalMs: number;
  mode: DetectionMode;
  sensors: SensorConfig[];
  surfaces: ReferenceSurface[];
  layout: LayoutSettings;
  /** Firmware envia todas as portas analógicas (trocar portas não exige recarregar). */
  scanAllPorts: boolean;
  /** Data da última calibração aplicada. */
  calibratedAt: number | null;
};
