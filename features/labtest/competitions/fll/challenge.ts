// ---------------------------------------------------------------------------
// FLL Challenge — protocolos.
//
// Missões vêm do catálogo oficial da temporada (`data/leagues/fll/seasons`),
// copiadas para o teste na criação, e são pontuadas pelo pontuador oficial.
// "Round completo" e "Round 2:30" são os fluxos existentes (pontuador e
// cronômetro da FLL). Protocolos antigos continuam definidos como
// "deprecated": os testes criados com eles seguem abrindo e analisáveis.
// ---------------------------------------------------------------------------

import type { FailureTypeDef, ProtocolDefinition } from "@/features/labtest/core/types";
import { CHALLENGE_SEASONS } from "./catalog";
import {
  consistency,
  interventions,
  missionPoints,
  missionYield,
  missionsCompleted,
  missionsSkipped,
  pointsLost,
  pointsPerSecond,
  successRate,
  valueMetric,
} from "@/features/labtest/protocols/metrics";
import { cycleProtocol, mechanismProtocol, singleMissionProtocol } from "@/features/labtest/protocols/templates";
import { strategyProtocol } from "@/features/labtest/protocols/strategy";

const AREAS: ProtocolDefinition["view"]["areas"] = ["overview", "execute", "history", "analysis", "versions", "evidence", "conclusions"];

/** Motivos de falha de missão na mesa (o robô, não o componente isolado). */
export const FLL_MISSION_FAILURES: FailureTypeDef[] = [
  { id: "alinhamento", label: "Alinhamento na base" },
  { id: "trajeto", label: "Robô saiu do trajeto" },
  { id: "garra", label: "Garra/acessório não funcionou" },
  { id: "modelo", label: "Modelo da missão não reagiu" },
  { id: "programa", label: "Programa errado ou travou" },
  { id: "colisao", label: "Bateu em outro modelo" },
  { id: "tempo", label: "Acabou o tempo" },
  { id: "outro", label: "Outro" },
];

const seasonSetting = {
  key: "temporada",
  label: "Temporada",
  type: "select" as const,
  required: true,
  options: CHALLENGE_SEASONS,
};

const legacy = (
  p: Pick<ProtocolDefinition, "id" | "name" | "description" | "successCriteria" | "cta" | "category"> & {
    runMode: string;
    engine: ProtocolDefinition["engine"];
    status?: ProtocolDefinition["status"];
    deprecated?: ProtocolDefinition["deprecated"];
  },
): ProtocolDefinition => ({
  version: 1,
  competition: "fll",
  modality: "challenge",
  status: p.status ?? "available",
  deprecated: p.deprecated,
  legacy: { kind: "fll-runs", runMode: p.runMode },
  settings: [],
  recordFields: [],
  askOutcome: false,
  failureTypes: [],
  metrics: [],
  features: [],
  view: { primaryMetric: "score", areas: ["overview", "execute", "history", "analysis", "versions", "conclusions"] },
  id: p.id,
  name: p.name,
  description: p.description,
  successCriteria: p.successCriteria,
  engine: p.engine,
  cta: p.cta,
  category: p.category,
});

export const FLL_CHALLENGE_PROTOCOLS: ProtocolDefinition[] = [
  {
    id: "fll.challenge.single-mission",
    version: 1,
    name: "Missão individual",
    cta: "Testar uma missão",
    category: "missions",
    description:
      "Repita uma missão da temporada e veja se o robô acerta sempre. Registro rápido (deu certo, parcial, falhou) ou detalhado com os critérios do pontuador.",
    competition: "fll",
    modality: "challenge",
    engine: "mission",
    status: "available",
    catalog: "fll-challenge",
    settings: [
      seasonSetting,
      { key: "missao", label: "Missão", type: "text", required: true },
      { key: "meta_pontos", label: "Meta de pontuação", type: "number", unit: "pts", min: 0, max: 1000 },
      { key: "tempo_esperado", label: "Tempo esperado", type: "number", unit: "s", min: 0, max: 150 },
      { key: "garra", label: "Garra ou acessório", type: "text" },
      { key: "programa", label: "Programa", type: "text", description: "Nome ou versão do programa." },
      { key: "criterio", label: "Critério de sucesso", type: "text", description: "Ex.: modelo totalmente levantado." },
    ],
    recordFields: [{ key: "tempo", label: "Tempo", type: "duration", unit: "s" }],
    askOutcome: true,
    failureTypes: FLL_MISSION_FAILURES,
    successCriteria: "Definido pela equipe na criação; na falta dele, a missão com pontuação máxima.",
    structure: { missions: { mode: "single" } },
    metrics: [
      successRate(),
      missionPoints("Pontuação média"),
      missionYield("Aproveitamento da missão"),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      consistency("tempo", "Variação do tempo"),
      {
        key: "points_cv",
        label: "Variação da pontuação",
        unit: "%",
        direction: "minimize",
        aggregate: "cv",
        format: "percent",
        description: "Desvio-padrão ÷ média dos pontos. Quanto menor, mais consistente.",
        perAttempt: (r) => {
          const list = (r.missions ?? []).filter((m) => typeof m.points === "number");
          return list.length ? list.reduce((s, m) => s + (m.points ?? 0), 0) : null;
        },
      },
    ],
    features: ["quick-detailed"],
    view: { primaryMetric: "success_rate", areas: AREAS, attemptLabel: "Registrar tentativa" },
  },
  {
    id: "fll.challenge.run",
    version: 1,
    name: "Saída",
    cta: "Testar uma saída",
    category: "missions",
    description:
      "Monte a saída com as missões da temporada, na ordem planejada, e veja quanto ela rende de verdade: pontos, tempo, pontos por segundo e quais missões falham.",
    competition: "fll",
    modality: "challenge",
    engine: "mission",
    status: "available",
    catalog: "fll-challenge",
    settings: [
      seasonSetting,
      { key: "missoes", label: "Missões da saída", type: "text", required: true },
      {
        key: "base",
        label: "Área de lançamento",
        type: "select",
        options: [
          { value: "esquerda", label: "Esquerda" },
          { value: "direita", label: "Direita" },
        ],
      },
      { key: "acessorio", label: "Garra ou acessório", type: "text" },
      { key: "pontos_esperados", label: "Pontuação esperada", type: "number", unit: "pts", min: 0, max: 1000 },
      { key: "tempo_esperado", label: "Tempo esperado", type: "number", unit: "s", min: 0, max: 150 },
    ],
    recordFields: [
      { key: "tempo_total", label: "Tempo total", type: "duration", unit: "s" },
      { key: "retorno_base", label: "Voltou para a base", type: "boolean" },
    ],
    askOutcome: true,
    askInterventions: true,
    failureTypes: FLL_MISSION_FAILURES,
    successCriteria: "Todas as missões da saída concluídas e o robô de volta à base.",
    structure: { missions: { mode: "sequence" } },
    breakdownBy: { label: "Por missão" },
    metrics: [
      successRate("Saídas bem-sucedidas"),
      missionPoints("Pontuação média"),
      missionYield(),
      pointsPerSecond("tempo_total"),
      valueMetric("tempo_total", "Tempo médio", { unit: "s", direction: "minimize" }),
      missionsCompleted(),
      pointsLost(),
      missionsSkipped(),
      {
        key: "return_rate",
        label: "Retorno à base",
        unit: "%",
        direction: "maximize",
        aggregate: "rate",
        format: "percent",
        perAttempt: (r) => (typeof r.values.retorno_base === "boolean" ? (r.values.retorno_base ? 1 : 0) : null),
      },
      interventions(),
      {
        key: "run_points_cv",
        label: "Consistência da sequência",
        unit: "%",
        direction: "minimize",
        aggregate: "cv",
        format: "percent",
        description: "Variação da pontuação da saída entre as tentativas.",
        perAttempt: (r) => {
          const list = (r.missions ?? []).filter((m) => typeof m.points === "number");
          return list.length ? list.reduce((s, m) => s + (m.points ?? 0), 0) : null;
        },
      },
    ],
    features: ["quick-detailed", "stopwatch"],
    view: { primaryMetric: "mission_points", areas: AREAS, attemptLabel: "Registrar saída" },
  },
  legacy({
    id: "fll.challenge.full-round",
    runMode: "run-completa",
    engine: "match",
    name: "Round completo",
    cta: "Simular um round",
    category: "rounds",
    description:
      "Todas as missões da temporada no placar, com inspeção e discos de precisão, usando o pontuador da FLL. Média, melhor e pior round e evolução.",
    successCriteria: "Placar total do round, com inspeção e discos de precisão.",
  }),
  legacy({
    id: "fll.challenge.round-230",
    runMode: "round",
    engine: "match",
    name: "Round 2:30",
    cta: "Cronometrar um round",
    category: "rounds",
    description:
      "Round cronometrado de 2:30 com as missões da estratégia, pontuado ao vivo como no torneio. Mostra quando cada missão pontuou.",
    successCriteria: "Placar e tempo do round cronometrado.",
  }),
  cycleProtocol({
    id: "fll.challenge.transition",
    competition: "fll",
    modality: "challenge",
    name: "Transições entre saídas",
    cta: "Cronometrar as trocas na base",
    description:
      "Quanto tempo a equipe perde na base entre uma saída e outra: marque cada etapa no cronômetro e descubra o gargalo.",
    stageDefaults: ["Retorno do robô", "Retirada de acessórios", "Instalação de acessórios", "Seleção do programa", "Alinhamento", "Lançamento"],
    failureTypes: [
      { id: "acessorio-errado", label: "Acessório errado ou mal encaixado" },
      { id: "programa-errado", label: "Programa errado" },
      { id: "desalinhado", label: "Alinhamento refeito" },
      { id: "peca-caiu", label: "Peça caiu" },
      { id: "fora-da-base", label: "Robô tocado fora da base" },
      { id: "outro", label: "Outro" },
    ],
    successCriteria: "Robô lançado na próxima saída sem erro operacional.",
    extraMetrics: [
      {
        key: "transitions_total",
        label: "Tempo total em transições",
        unit: "s",
        direction: "minimize",
        format: "seconds",
        description: "Soma das transições de cada tentativa: o tempo improdutivo do round.",
        perAttempt: (r) => ((r.cycles ?? []).length ? (r.cycles ?? []).reduce((s, c) => s + c.durationSec, 0) : null),
      },
    ],
    category: "operation",
  }),
  strategyProtocol({
    id: "fll.challenge.strategy",
    competition: "fll",
    modality: "challenge",
    description:
      "Compare estratégias com os testes de missões, saídas e rounds que vocês já registraram: pontuação observada × planejada, tempo, consistência e falhas.",
  }),

  /* ---------------------------------------- descontinuados (histórico) */
  {
    ...singleMissionProtocol({ id: "fll.challenge.mission", competition: "fll", modality: "challenge" }),
    status: "deprecated",
    deprecated: {
      reason: "A missão era digitada à mão. A nova Missão individual usa o catálogo e o pontuador oficiais.",
      replacement: "fll.challenge.single-mission",
    },
  },
  legacy({
    id: "fll.challenge.sortie",
    runMode: "missoes",
    engine: "mission",
    name: "Saídas (formato anterior)",
    category: "legacy",
    description: "Conjunto de missões executadas numa mesma saída, no formato anterior do LabTest.",
    successCriteria: "Missões da saída pontuadas conforme o regulamento da temporada.",
    status: "deprecated",
    deprecated: {
      reason: "Substituído pela nova Saída, com base, acessório, tempo, retorno e pontos por segundo.",
      replacement: "fll.challenge.run",
    },
  }),
  {
    ...mechanismProtocol(
      {
        id: "fll.challenge.mechanism",
        competition: "fll",
        modality: "challenge",
        name: "Acessórios e mecanismos",
        description: "Confiabilidade de garras e acessórios isolados.",
      },
      { mechanismDefaults: ["Garra"] },
    ),
    status: "deprecated",
    deprecated: {
      reason: "Estudar um mecanismo isolado é experimentação técnica: use o CalibraBot. Para ver a garra na missão, use Missão individual.",
      replacement: "fll.challenge.single-mission",
      calibrabot: true,
    },
  },
];
