// ---------------------------------------------------------------------------
// LabTest Core — contratos compartilhados por motores, protocolos,
// competições e análises.
//
// O núcleo não conhece nenhuma competição: ele só descreve campos, registros,
// métricas e metas. Competições e protocolos são dados que implementam estes
// contratos (ver `features/labtest/competitions/registry.ts`).
// ---------------------------------------------------------------------------

/** Motores de execução. Os não implementados ficam fora da união até existirem. */
export type EngineId =
  | "mission"
  | "navigation"
  | "mechanism"
  | "cycle"
  | "performance"
  | "rubric"
  | "match";

/** Tipos de campo de um registro (uma tentativa). */
export type RecordFieldType = "number" | "duration" | "counter" | "boolean" | "select" | "text";

export interface FieldOptionDef {
  value: string;
  label: string;
}

export interface RecordFieldDef {
  key: string;
  label: string;
  type: RecordFieldType;
  unit?: string;
  description?: string;
  min?: number;
  max?: number;
  required?: boolean;
  /** Opções fixas (select). */
  options?: FieldOptionDef[];
  /** Opções vindas de uma lista da configuração do teste (select). */
  optionsFrom?: string;
}

/** Campo de configuração do teste (definido na criação, nunca retroativo). */
export type SettingFieldDef =
  | (Omit<RecordFieldDef, "type" | "optionsFrom"> & { type: "number" | "text" | "select" | "boolean" | "textarea" })
  | {
      key: string;
      label: string;
      type: "list";
      description?: string;
      /** Campos de cada item. O id do item é gerado automaticamente. */
      itemFields: RecordFieldDef[];
      /** Rótulo singular do item (ex.: "cena"). */
      itemLabel: string;
      minItems?: number;
      maxItems?: number;
      /** Itens sugeridos ao criar o teste. */
      defaults?: Record<string, string | number | boolean>[];
      required?: boolean;
    };

export type SettingValue = string | number | boolean | null | SettingListItem[];
export interface SettingListItem {
  id: string;
  [key: string]: string | number | boolean | null;
}
export type ProtocolSettings = Record<string, SettingValue>;

export type ScalarValue = number | boolean | string | null;

/** Resultado de uma tentativa. "partial" = executou com ressalvas. */
export type Outcome = "success" | "partial" | "failure";

export interface CycleItem {
  durationSec: number;
  success: boolean;
  failure?: string | null;
  /** Tempo de cada etapa configurada (segundos). */
  stages?: Record<string, number | null>;
}

export interface SceneResult {
  sceneId: string;
  actualSec: number | null;
  actionsDone: number | null;
  completed: boolean;
  failures: number;
  interventions: number;
}

/** Como o acontecimento saiu no ensaio (marcação rápida, sem relógio). */
export type EventStatus = "ok" | "early" | "late" | "missed" | "wrong";

export interface EventResult {
  eventId: string;
  /** Instante real (segundos desde o início). null = sem instante registrado. */
  actualSec: number | null;
  /** Marcação rápida. Sem ela, o status sai do instante e da tolerância. */
  status?: EventStatus | null;
}

export interface ItemResult {
  itemId: string;
  done: boolean;
  /** Erro medido (ex.: posicionamento em cm). */
  error?: number | null;
  /** Atraso da resposta (s). */
  delaySec?: number | null;
  failure?: boolean;
}

/** Resposta de uma missão FLL Challenge (mesmo formato do pontuador). */
export interface FllMissionAnswer {
  value: number;
  subAnswers: Record<string, number>;
}

/** Resultado de uma missão dentro da tentativa (saída, missão individual…). */
export interface MissionResult {
  missionId: string;
  /** Registro rápido: como a missão saiu (sem critérios de pontuação). */
  status: "success" | "partial" | "failure" | "skipped" | null;
  /** Registro detalhado (FLL Challenge): critérios do pontuador. */
  answer?: FllMissionAnswer | null;
  /** Registro detalhado (Future Edition): valores dos objetivos. */
  objectives?: Record<string, number | boolean | string> | null;
  /** Calculado no servidor pelo pontuador oficial a partir do snapshot. */
  points?: number | null;
  /** Motivo da falha (tipo de falha do protocolo). */
  failure?: string | null;
}

/** Participação de um robô/equipe numa tentativa cooperativa. */
export interface ParticipantResult {
  participantId: string;
  /** Responsabilidades cumpridas (ids de itens da configuração). */
  done: string[];
  /** Tempo parado esperando outro participante (s). */
  waitSec: number | null;
  /** Pontos atribuídos a este participante, quando a equipe registra. */
  points: number | null;
  failure?: boolean;
}

export interface MatchRecord {
  ruleset: string;
  elements: Record<string, number | boolean>;
  /** Calculado no servidor a partir de `elements`. */
  score?: MatchScore;
}

export interface MatchScore {
  total: number;
  byPhase: Record<string, number>;
  penalties: number;
  extras: Record<string, number | boolean>;
}

/**
 * Registro de uma tentativa de um protocolo. Fica em
 * `test_executions.results.protocol` (JSONB) e é validado no servidor antes
 * de ser gravado.
 */
export interface ProtocolRecord {
  protocolId: string;
  protocolVersion: number;
  /** Tentativa válida para as estatísticas (false = descartada, mas guardada). */
  valid: boolean;
  outcome?: Outcome | null;
  values: Record<string, ScalarValue>;
  failures: string[];
  interventions?: number | null;
  cycles?: CycleItem[];
  scenes?: SceneResult[];
  events?: EventResult[];
  items?: ItemResult[];
  scores?: Record<string, number | null>;
  match?: MatchRecord;
  missions?: MissionResult[];
  participants?: ParticipantResult[];
  /** Contadores livres do treino (ações, ciclos, erros…), por id da configuração. */
  counters?: Record<string, number>;
  /** "quick" = registro rápido; "detailed" = critérios completos. */
  detail?: "quick" | "detailed";
  /** Temporada e hash das regras usadas para pontuar (cópia do snapshot). */
  rules?: { season: string; hash: string } | null;
  /** Chave gerada no aparelho: impede gravar a mesma tentativa duas vezes. */
  clientKey?: string;
  source?: "manual" | "cycle-test" | "timer";
}

export type MetricDirection = "maximize" | "minimize" | "target";

/** Contexto que as métricas recebem (configuração congelada do teste). */
export interface MetricContext {
  settings: ProtocolSettings;
  /** Missões copiadas do catálogo oficial na criação (snapshot). */
  catalog?: import("@/features/labtest/competitions/fll/catalog").CatalogSnapshot | null;
}

export interface ProtocolMetricDef {
  key: string;
  label: string;
  unit?: string;
  description?: string;
  direction: MetricDirection;
  /** Valor da tentativa (null = sem dado, diferente de zero). */
  perAttempt: (record: ProtocolRecord, ctx: MetricContext) => number | null;
  /**
   * Como resumir as tentativas: média, mediana, taxa (média de 0/1 em %),
   * soma, melhor/pior. Padrão: média.
   */
  aggregate?: "mean" | "median" | "rate" | "sum" | "max" | "min" | "stdDev" | "cv" | "reliability";
  /** É uma pontuação (entra no placar do feed e do resumo). */
  isScore?: boolean;
  /**
   * Tentativas com valor necessárias para mostrar o agregado (padrão: 1;
   * dispersões e confiabilidade: 3). Abaixo disso o indicador fica "—".
   */
  minSample?: number;
  /** Qualitativo (avaliação da equipe), mostrado separado dos quantitativos. */
  qualitative?: boolean;
  /** Formato: inteiro, decimal ou percentual. */
  format?: "int" | "decimal" | "percent" | "seconds";
}

export interface FailureTypeDef {
  id: string;
  label: string;
}

/** Áreas da página interna do teste. */
export type TestArea =
  | "overview"
  | "execute"
  | "history"
  | "analysis"
  | "versions"
  | "evidence"
  | "conclusions";

/** Criação/execução feita por um fluxo que já existia antes do registry. */
export interface LegacyFlow {
  kind: "fll-runs" | "future-edition" | "obr-round";
  /** `config.runMode` usado pelo fluxo FLL. */
  runMode?: string;
}

/** Grupos da interface (no lugar de expor "motor" ao usuário). */
export type ProtocolCategory = "missions" | "rounds" | "operation" | "rehearsal" | "matches" | "strategy" | "legacy";

export interface ProtocolDefinition {
  /** Identificador estável: `<competição>.<modalidade>.<protocolo>`. Nunca muda. */
  id: string;
  version: number;
  name: string;
  description: string;
  competition: string;
  modality: string;
  engine: EngineId;
  /**
   * "deprecated": não aparece na criação, mas testes antigos continuam
   * abrindo, executando e sendo analisados com esta definição.
   */
  status: "available" | "later" | "deprecated";
  deprecated?: { reason: string; replacement?: string; calibrabot?: boolean };
  /** Chamada de treino (ex.: "Testar uma missão"). */
  cta?: string;
  category?: ProtocolCategory;
  /** Catálogo oficial copiado para o teste na criação (snapshot). */
  catalog?: "fll-challenge" | "fll-future-edition";
  /** Compara testes já existentes em vez de registrar tentativas. */
  compares?: boolean;
  legacy?: LegacyFlow;
  settings: SettingFieldDef[];
  recordFields: RecordFieldDef[];
  /** Pede sucesso/parcial/falha em cada tentativa. */
  askOutcome: boolean;
  /** Pede o número de intervenções humanas. */
  askInterventions?: boolean;
  failureTypes: FailureTypeDef[];
  successCriteria: string;
  metrics: ProtocolMetricDef[];
  /** Recursos extras da tela (linha do tempo, importação do Cycle Test…). */
  features: ProtocolFeature[];
  view: {
    primaryMetric: string;
    areas: TestArea[];
    /** Rótulo do botão de nova tentativa. */
    attemptLabel?: string;
  };
  /** Aviso fixo mostrado na criação e na análise. */
  notice?: string;
  /** Lista (de `settings`) ou campo do registro usado na análise por grupo. */
  breakdownBy?: { list?: string; field?: string; label: string };
  /**
   * Partes estruturadas do registro e a lista da configuração que define cada
   * uma (ex.: `scenes: "cenas"` = uma linha por cena configurada).
   */
  structure?: {
    items?: { list: string; mode: "checklist" | "movement" | "interaction" };
    scenes?: { list: string; mode: "single" | "all" };
    events?: { list: string; toleranceKey?: string; statuses?: boolean };
    stages?: { list: string };
    criteria?: { list: string; optional?: boolean };
    /** Missões do catálogo copiadas na criação (`settings.catalog`). */
    missions?: { mode: "single" | "sequence" };
    participants?: { list: string; duties: string };
    counters?: { list: string };
  };
}

export type ProtocolFeature =
  | "timeline"
  | "cycle-test-import"
  | "stopwatch"
  | "group-by"
  | "match-ruleset"
  /** Registro rápido × detalhado na mesma tela. */
  | "quick-detailed"
  /** Cronômetro geral com avanço de cena a cena (sem formulário no meio). */
  | "scene-runner"
  /** Cronômetro regressivo + contadores grandes (treino de operadores). */
  | "drill-counters"
  /** Fases da partida pelo cronômetro do regulamento. */
  | "phase-timer"
  /** Importa apresentação do Criador de cenas. */
  | "show-import"
  /** Importa palco do Design de palcos. */
  | "stage-import"
  /** Importa plano da Estratégia da Aliança. */
  | "alliance-import"
  /** Marca etapas do ciclo no cronômetro. */
  | "stage-laps";

/**
 * Regulamento de partida de uma temporada (fases, elementos, pontuação).
 * Versionado à parte do protocolo: trocar de temporada não muda o protocolo.
 */
export interface RulesetDefinition {
  id: string;
  competition: string;
  name: string;
  season: string;
  version: number;
  phases: { id: string; label: string; durationSec: number }[];
  elements: {
    key: string;
    label: string;
    phase: string;
    type: "counter" | "boolean";
    max: number;
    description?: string;
    /** Penalidade (pontos concedidos ao adversário). */
    penalty?: boolean;
  }[];
  /** Fonte oficial das regras. */
  reference?: string;
  score: (elements: Record<string, number | boolean>) => MatchScore;
}

/** Meta definida na criação do teste. */
export interface ProtocolGoal {
  metric: string;
  target: number;
  direction: MetricDirection;
}

/** Forma gravada em `tests.config` para os testes de protocolo. */
export interface ProtocolTestConfig {
  protocol: { id: string; version: number };
  competition: { id: string; modality: string };
  /** Temporada/regulamento (independente da versão do protocolo). */
  ruleset?: string | null;
  settings: ProtocolSettings;
  goals: ProtocolGoal[];
  objective?: string | null;
  conditions?: string | null;
  /** Snapshot do catálogo oficial (missões FLL/FE) com hash das regras. */
  catalog?: import("@/features/labtest/competitions/fll/catalog").CatalogSnapshot | null;
  /** Referências a projetos de outras ferramentas, com snapshot do essencial. */
  sources?: SourceRef[];
  /** Testes comparados (protocolos de estratégia). */
  compare?: { groups: { id: string; name: string; testIds: string[]; plannedScore: number | null }[] } | null;
}

/** Projeto de outra ferramenta usado como referência (sempre opcional). */
export interface SourceRef {
  tool: "stage-motion" | "stage-design" | "alliance-strategy" | "arena-builder" | "cycle-test";
  /** Id no aparelho de origem (as ferramentas guardam localmente). */
  id: string;
  name: string;
  /** Data da versão copiada. */
  updatedAt: string | null;
  /** Resumo copiado (nº de cenas, dimensões do palco…). */
  summary?: string | null;
}
