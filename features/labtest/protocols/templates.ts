// ---------------------------------------------------------------------------
// Modelos de protocolo reaproveitados por mais de uma competição. Cada
// competição instancia o modelo com o próprio id estável, nome e tipos de
// falha — o motor, os campos e as métricas são os mesmos.
// ---------------------------------------------------------------------------

import type { FailureTypeDef, ProtocolDefinition, ProtocolMetricDef } from "@/features/labtest/core/types";
import {
  consistency,
  cycleMetrics,
  failuresOfType,
  failuresPerAttempt,
  reliability,
  repeatability,
  successRate,
  valueMetric,
} from "./metrics";

type Base = Pick<ProtocolDefinition, "id" | "competition" | "modality"> &
  Partial<Pick<ProtocolDefinition, "name" | "description" | "version">>;

export const MECHANICAL_FAILURE = "mecanica";
export const PROGRAMMING_FAILURE = "programacao";

export const COMMON_FAILURES: FailureTypeDef[] = [
  { id: MECHANICAL_FAILURE, label: "Falha mecânica" },
  { id: PROGRAMMING_FAILURE, label: "Falha de programação" },
  { id: "sensor", label: "Leitura de sensor" },
  { id: "operacao", label: "Erro de operação" },
  { id: "posicionamento", label: "Posicionamento inicial" },
  { id: "outro", label: "Outro" },
];

/** Avaliação da confiabilidade de mecanismos e subsistemas. */
export function mechanismProtocol(base: Base, extra: { mechanismDefaults?: string[] } = {}): ProtocolDefinition {
  return {
    version: 1,
    name: "Mecanismos",
    description:
      "Avalia a confiabilidade de garras, braços, elevadores e outros subsistemas: acionamento, repetibilidade e tipo de falha.",
    ...base,
    engine: "mechanism",
    status: "available",
    settings: [
      {
        key: "mecanismos",
        label: "Mecanismos avaliados",
        type: "list",
        itemLabel: "mecanismo",
        required: true,
        description: "Os tipos são livres: intake, elevador, garra, braço, lançador…",
        itemFields: [{ key: "name", label: "Nome", type: "text", required: true }],
        defaults: (extra.mechanismDefaults ?? ["Garra"]).map((name) => ({ name })),
      },
    ],
    recordFields: [
      { key: "mecanismo", label: "Mecanismo", type: "select", optionsFrom: "mecanismos", required: true },
      { key: "tempo_acionamento", label: "Tempo de acionamento", type: "duration", unit: "s" },
    ],
    askOutcome: true,
    failureTypes: COMMON_FAILURES,
    successCriteria: "O mecanismo completa o movimento esperado sem intervenção.",
    metrics: [
      successRate(),
      valueMetric("tempo_acionamento", "Tempo de acionamento", { unit: "s", direction: "minimize" }),
      repeatability("tempo_acionamento", "Repetibilidade do acionamento", "s"),
      failuresOfType("falhas_mecanicas", "Falhas mecânicas", [MECHANICAL_FAILURE]),
      failuresOfType("falhas_programacao", "Falhas de programação", [PROGRAMMING_FAILURE]),
      reliability(),
    ],
    features: ["group-by"],
    breakdownBy: { field: "mecanismo", label: "Por mecanismo" },
    view: {
      primaryMetric: "success_rate",
      areas: ["overview", "execute", "history", "analysis", "versions", "evidence", "conclusions"],
      attemptLabel: "Registrar acionamento",
    },
  };
}

/** Missão ou tarefa isolada: resultado, tempo, pontos e falhas. */
export function singleMissionProtocol(base: Base): ProtocolDefinition {
  return {
    version: 1,
    name: "Missão individual",
    description: "Avaliação isolada de uma missão: taxa de sucesso, tempo, pontuação e consistência.",
    ...base,
    engine: "mission",
    status: "available",
    settings: [
      { key: "missao", label: "Missão", type: "text", required: true, description: "Código ou nome (ex.: M03)." },
      { key: "pontos_max", label: "Pontuação máxima", type: "number", min: 0, max: 1000 },
    ],
    recordFields: [
      { key: "pontos", label: "Pontos", type: "number", unit: "pts", min: 0, max: 1000 },
      { key: "tempo", label: "Tempo", type: "duration", unit: "s" },
    ],
    askOutcome: true,
    failureTypes: COMMON_FAILURES,
    successCriteria: "A missão é cumprida como previsto na estratégia.",
    metrics: [
      successRate(),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      valueMetric("pontos", "Pontuação média", { unit: "pts", isScore: true }),
      failuresPerAttempt(),
      consistency("pontos", "Consistência da pontuação"),
    ],
    features: [],
    view: {
      primaryMetric: "success_rate",
      areas: ["overview", "execute", "history", "analysis", "versions", "evidence", "conclusions"],
      attemptLabel: "Registrar tentativa",
    },
  };
}

/** Ciclos cronometrados com etapas configuráveis. */
export function cycleProtocol(
  base: Base & {
    stageDefaults: string[];
    failureTypes?: FailureTypeDef[];
    successCriteria?: string;
    extraMetrics?: ProtocolMetricDef[];
    extraSettings?: ProtocolDefinition["settings"];
    cta?: string;
    category?: ProtocolDefinition["category"];
  },
): ProtocolDefinition {
  const { stageDefaults, extraMetrics = [], extraSettings = [], ...rest } = base;
  return {
    version: 1,
    name: "Desempenho de ciclos",
    description: "Vários ciclos numa mesma tentativa, com tempo por etapa, gargalos e ciclos por minuto.",
    ...rest,
    engine: "cycle",
    status: "available",
    settings: [
      {
        key: "etapas",
        label: "Etapas do ciclo",
        type: "list",
        itemLabel: "etapa",
        description: "Opcional: com etapas, a análise aponta o gargalo.",
        itemFields: [{ key: "name", label: "Nome", type: "text", required: true }],
        defaults: stageDefaults.map((name) => ({ name })),
        maxItems: 8,
      },
      { key: "meta_ciclo", label: "Meta por ciclo", type: "number", unit: "s", min: 0, max: 600 },
      ...extraSettings,
    ],
    recordFields: [{ key: "interrupcoes", label: "Interrupções", type: "counter" }],
    askOutcome: false,
    failureTypes: base.failureTypes ?? COMMON_FAILURES,
    successCriteria: base.successCriteria ?? "O ciclo termina com o elemento pontuado e o robô pronto para o próximo.",
    metrics: [...cycleMetrics(), ...extraMetrics],
    features: ["stopwatch", "cycle-test-import", "stage-laps"],
    structure: { stages: { list: "etapas" } },
    view: {
      primaryMetric: "cycle_mean",
      areas: ["overview", "execute", "history", "analysis", "versions", "evidence", "conclusions"],
      attemptLabel: "Nova sessão de ciclos",
    },
  };
}
