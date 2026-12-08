/**
 * DebugDeck — tipos compartilhados entre parsers, análise e interface.
 * Tudo aqui é serializável (atravessa o Web Worker com structuredClone).
 */

export type Severity = "verbose" | "debug" | "info" | "warning" | "error" | "fatal" | "unknown";

/**
 * Relógio de uma série de tempos. Só relógios do mesmo tipo podem ser
 * comparados (e "relative" só dentro do mesmo arquivo).
 * - month-day: data sem ano, como no logcat (MM-DD HH:MM:SS.mmm).
 * - wall: data e hora completas sem fuso (ex.: 2026-12-04 21:38:01).
 * - instant: instante absoluto (epoch ou ISO com fuso).
 * - relative: tempo desde o início da gravação.
 * - none: sem tempo; os gráficos usam o número da amostra.
 */
export type ClockKind = "month-day" | "wall" | "instant" | "relative" | "none";

/** Unidade interna do eixo de tempo: "ms" quando conhecida; "raw" = unidade do arquivo, desconhecida. */
export type TimeUnit = "ms" | "raw";

export type FileFormat = "logcat" | "text" | "csv" | "json";

export interface LogRecord {
  /** Posição no arquivo (estável; usada como chave). */
  id: number;
  /** Tempo no relógio do arquivo (ms ou unidade bruta) ou null quando não há. */
  time: number | null;
  /** Texto original do tempo, como aparece no arquivo. */
  timeText: string | null;
  severity: Severity;
  tag: string | null;
  message: string;
  component: string | null;
  opMode: string | null;
  pid: number | null;
  tid: number | null;
  /** Pares nome=valor numéricos encontrados na mensagem. */
  values: Record<string, number> | null;
  /** Linha inicial e final (1-based) no arquivo original. */
  line: number;
  lineEnd: number;
  /** Texto original completo (todas as linhas do registro). */
  raw: string;
  /** false = registro bruto, que nenhum formato conhecido interpretou. */
  parsed: boolean;
  /** Regras do assistente de investigação que reconheceram o registro. */
  rules: string[];
}

export type VariableKind =
  | "battery"
  | "current"
  | "velocity"
  | "power"
  | "encoder"
  | "imu"
  | "temperature"
  | "loop"
  | "custom";

export interface TelemetryPoint {
  t: number;
  v: number;
}

export interface TelemetrySeries {
  id: string;
  name: string;
  /** Unidade escrita no próprio arquivo (cabeçalho ou sufixo); nunca deduzida. */
  unit: string | null;
  kind: VariableKind;
  points: TelemetryPoint[];
}

export interface Telemetry {
  /** Arquivo de onde a telemetria saiu. */
  fileName: string;
  clock: ClockKind;
  timeUnit: TimeUnit;
  /** Rótulo do eixo de tempo (nome da coluna ou "amostra"). */
  timeLabel: string;
  /** Origem das séries: colunas de tabela ou pares nome=valor do log. */
  origin: "table" | "log";
  series: TelemetrySeries[];
}

/** Coluna de tempo candidata numa tabela (CSV/JSON). */
export interface TimeColumn {
  index: number;
  header: string;
  clock: ClockKind;
  timeUnit: TimeUnit;
  values: (number | null)[];
}

/** Tabela importada de CSV ou JSON, para escolher tempo e variáveis. */
export interface TabularData {
  headers: string[];
  rowCount: number;
  /** Valores numéricos por coluna (null quando a célula não é número). */
  numeric: (number | null)[][];
  /** Índices das colunas majoritariamente numéricas. */
  numericColumns: number[];
  timeColumns: TimeColumn[];
  /** Coluna de tempo sugerida (-1 = número da amostra). */
  suggestedTime: number;
}

export interface ParseResult {
  fileName: string;
  fileSize: number;
  format: FileFormat;
  formatLabel: string;
  /** Origem provável (Robot Controller, Driver Station…), só quando identificável. */
  origin: string | null;
  records: LogRecord[];
  logClock: ClockKind;
  logTimeUnit: TimeUnit;
  table: TabularData | null;
  /** Telemetria sugerida (colunas numéricas ou pares nome=valor do log). */
  telemetry: Telemetry | null;
  lineCount: number;
  warnings: string[];
}

export interface MessageGroup {
  key: string;
  signature: string;
  sample: string;
  tag: string | null;
  severity: Severity;
  count: number;
  ids: number[];
  firstTime: string | null;
  lastTime: string | null;
}

export interface Analysis {
  total: number;
  bySeverity: Record<Severity, number>;
  rawCount: number;
  timeRange: { min: number; max: number } | null;
  /** Mensagens agrupadas (erros e avisos primeiro). */
  groups: MessageGroup[];
  topTags: { tag: string; count: number }[];
  topComponents: { name: string; count: number }[];
  opModes: string[];
  ruleHits: { ruleId: string; count: number; ids: number[] }[];
}

export interface Session {
  main: ParseResult;
  analysis: Analysis;
  /** Arquivo de telemetria anexado à parte (opcional). */
  extra: ParseResult | null;
  demo: boolean;
}
