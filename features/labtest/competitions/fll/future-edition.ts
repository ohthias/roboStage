// ---------------------------------------------------------------------------
// FLL Future Edition — protocolos.
//
// Catálogo e regras próprios: `data/leagues/fll/future-edition.json`
// (missões → objetivos contador/alternância, penalidades), pontuados por
// `scoreObjective` como no pontuador da Future Edition. Nada da Challenge
// (bases, saídas, discos) é presumido aqui. A Future Edition é jogada em
// alianças cooperativas, por isso existe o protocolo de Cooperação.
// ---------------------------------------------------------------------------

import type { FailureTypeDef, ProtocolDefinition } from "@/features/labtest/core/types";
import {
  interventions,
  missionPoints,
  missionYield,
  missionsCompleted,
  missionsSkipped,
  participantMetrics,
  pointsLost,
  successRate,
  valueMetric,
} from "@/features/labtest/protocols/metrics";
import { mechanismProtocol } from "@/features/labtest/protocols/templates";
import { strategyProtocol } from "@/features/labtest/protocols/strategy";

const AREAS: ProtocolDefinition["view"]["areas"] = ["overview", "execute", "history", "analysis", "versions", "evidence", "conclusions"];

const FE_FAILURES: FailureTypeDef[] = [
  { id: "alinhamento", label: "Posição inicial" },
  { id: "trajeto", label: "Saiu do trajeto" },
  { id: "objetivo", label: "Objetivo não reagiu" },
  { id: "programa", label: "Programa/conexão sem fio" },
  { id: "dependencia", label: "Esperou outra ação" },
  { id: "penalidade", label: "Penalidade" },
  { id: "outro", label: "Outro" },
];

export const FLL_FUTURE_EDITION_PROTOCOLS: ProtocolDefinition[] = [
  {
    id: "fll.future-edition.single-mission",
    version: 1,
    name: "Missão individual",
    cta: "Testar uma missão",
    category: "missions",
    description:
      "Repita uma missão da Future Edition e acompanhe os objetivos que pontuam: registro rápido ou com os objetivos do pontuador da modalidade.",
    competition: "fll",
    modality: "future-edition",
    engine: "mission",
    status: "available",
    catalog: "fll-future-edition",
    settings: [
      { key: "missao", label: "Missão", type: "text", required: true },
      { key: "meta_pontos", label: "Meta de pontuação", type: "number", unit: "pts", min: 0, max: 1000 },
      { key: "tempo_esperado", label: "Tempo esperado", type: "number", unit: "s", min: 0, max: 300 },
      { key: "criterio", label: "Critério de sucesso", type: "text" },
    ],
    recordFields: [{ key: "tempo", label: "Tempo", type: "duration", unit: "s" }],
    askOutcome: true,
    failureTypes: FE_FAILURES,
    successCriteria: "Definido pela equipe; na falta dele, a pontuação máxima da missão.",
    structure: { missions: { mode: "single" } },
    metrics: [
      successRate(),
      missionPoints("Pontuação média"),
      missionYield("Aproveitamento da missão"),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
    ],
    features: ["quick-detailed"],
    view: { primaryMetric: "success_rate", areas: AREAS, attemptLabel: "Registrar tentativa" },
  },
  {
    id: "fll.future-edition.sequence",
    version: 1,
    name: "Sequência de missões",
    cta: "Testar uma sequência",
    category: "missions",
    description:
      "Agrupe missões na ordem em que o robô vai fazê-las e veja o desempenho de cada uma, o tempo total e onde a sequência quebra.",
    competition: "fll",
    modality: "future-edition",
    engine: "mission",
    status: "available",
    catalog: "fll-future-edition",
    settings: [
      { key: "missoes", label: "Missões da sequência", type: "text", required: true },
      { key: "dependencias", label: "Dependências", type: "text", description: "Ex.: M04 só depois de M01." },
      { key: "tempo_esperado", label: "Tempo esperado", type: "number", unit: "s", min: 0, max: 300 },
    ],
    recordFields: [{ key: "tempo_total", label: "Tempo total", type: "duration", unit: "s" }],
    askOutcome: true,
    askInterventions: true,
    failureTypes: FE_FAILURES,
    successCriteria: "Todas as missões da sequência concluídas.",
    structure: { missions: { mode: "sequence" } },
    breakdownBy: { label: "Por missão" },
    metrics: [
      successRate("Sequências bem-sucedidas"),
      missionPoints("Pontuação média"),
      missionYield(),
      missionsCompleted(),
      pointsLost(),
      missionsSkipped(),
      valueMetric("tempo_total", "Tempo médio", { unit: "s", direction: "minimize" }),
      interventions(),
    ],
    features: ["quick-detailed", "stopwatch"],
    view: { primaryMetric: "mission_points", areas: AREAS, attemptLabel: "Registrar sequência" },
  },
  {
    id: "fll.future-edition.cooperation",
    version: 1,
    name: "Cooperação",
    cta: "Treinar a aliança",
    category: "matches",
    description:
      "Divida as responsabilidades entre os participantes da aliança e veja o que cada um cumpriu, quanto tempo esperou pelo outro e o resultado coletivo.",
    competition: "fll",
    modality: "future-edition",
    engine: "match",
    status: "available",
    settings: [
      {
        key: "participantes",
        label: "Participantes",
        type: "list",
        itemLabel: "participante",
        required: true,
        minItems: 2,
        maxItems: 6,
        itemFields: [
          { key: "name", label: "Equipe ou robô", type: "text", required: true },
          { key: "papel", label: "Papel", type: "text" },
        ],
        defaults: [{ name: "Nossa equipe" }, { name: "Equipe parceira" }],
      },
      {
        key: "responsabilidades",
        label: "Responsabilidades",
        type: "list",
        itemLabel: "responsabilidade",
        required: true,
        itemFields: [
          { key: "name", label: "Ação ou objetivo", type: "text", required: true },
          { key: "dono", label: "Quem faz", type: "select", optionsFrom: "participantes" },
          { key: "depende", label: "Depende de", type: "text" },
        ],
      },
    ],
    recordFields: [
      { key: "pontos_coletivos", label: "Pontuação da aliança", type: "number", unit: "pts", min: 0, max: 2000 },
      { key: "tempo_total", label: "Tempo total", type: "duration", unit: "s" },
    ],
    askOutcome: false,
    failureTypes: FE_FAILURES,
    successCriteria: "Todas as responsabilidades cumpridas, com pouca espera entre os participantes.",
    structure: { participants: { list: "participantes", duties: "responsabilidades" } },
    breakdownBy: { list: "participantes", label: "Por participante" },
    metrics: [
      ...participantMetrics("responsabilidades"),
      valueMetric("pontos_coletivos", "Pontuação da aliança", { unit: "pts", isScore: true, format: "int" }),
      valueMetric("tempo_total", "Tempo total", { unit: "s", direction: "minimize" }),
    ],
    features: ["stopwatch"],
    view: { primaryMetric: "duties_done", areas: AREAS, attemptLabel: "Registrar partida" },
  },
  strategyProtocol({
    id: "fll.future-edition.strategy",
    competition: "fll",
    modality: "future-edition",
    description:
      "Compare organizações de missões, sequências e divisões de responsabilidade usando os testes já registrados: pontos, tempo, consistência e contribuição coletiva.",
  }),
  {
    id: "fll.future-edition.match",
    version: 1,
    name: "Simulação de partida",
    cta: "Simular uma partida",
    category: "rounds",
    description:
      "Todas as missões e penalidades da Future Edition pontuadas durante a partida cronometrada, com a linha do tempo dos pontos.",
    competition: "fll",
    modality: "future-edition",
    engine: "match",
    status: "available",
    legacy: { kind: "future-edition" },
    settings: [],
    recordFields: [],
    askOutcome: false,
    failureTypes: [],
    successCriteria: "Placar recalculado no servidor a partir dos eventos da partida.",
    metrics: [],
    features: [],
    view: { primaryMetric: "score", areas: ["overview", "execute", "history", "analysis", "versions", "conclusions"] },
  },

  /* ---------------------------------------- descontinuados (histórico) */
  {
    ...mechanismProtocol({ id: "fll.future-edition.mechanism", competition: "fll", modality: "future-edition", name: "Mecanismos" }),
    status: "deprecated",
    deprecated: {
      reason: "Mecanismo isolado é estudo técnico: use o CalibraBot.",
      replacement: "fll.future-edition.single-mission",
      calibrabot: true,
    },
  },
];
