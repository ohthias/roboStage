// ---------------------------------------------------------------------------
// OBR Resgate — o "Percurso completo" é a rodada que já existia (pontuação do
// Pontuador, presets, arena e mapa de falhas). Os experimentos específicos
// usam os motores de navegação e missão, sem duplicar regra de pontuação.
// ---------------------------------------------------------------------------

import type {
  FailureTypeDef,
  MetricContext,
  ProtocolDefinition,
  ProtocolMetricDef,
  ProtocolRecord,
} from "@/features/labtest/core/types";
import { asNumber } from "@/features/labtest/core/validation";
import {
  consistency,
  failuresPerAttempt,
  interventions,
  itemsDone,
  successRate,
  valueMetric,
} from "@/features/labtest/protocols/metrics";

const AREAS: ProtocolDefinition["view"]["areas"] = [
  "overview",
  "execute",
  "history",
  "analysis",
  "versions",
  "evidence",
  "conclusions",
];

const F: Record<string, FailureTypeDef> = {
  saidaLinha: { id: "saida-linha", label: "Saiu da linha" },
  perdeuLinha: { id: "perdeu-linha", label: "Perdeu a linha (gap)" },
  colisao: { id: "colisao", label: "Colisão" },
  travou: { id: "travou", label: "Robô travou" },
  cor: { id: "leitura-cor", label: "Leitura de cor errada" },
  vitima: { id: "vitima-derrubada", label: "Vítima derrubada" },
  rampa: { id: "nao-subiu", label: "Não subiu a rampa" },
  decisao: { id: "decisao-errada", label: "Decisão errada" },
  mecanica: { id: "mecanica", label: "Falha mecânica" },
  programacao: { id: "programacao", label: "Falha de programação" },
};

const nav = (
  p: Omit<ProtocolDefinition, "version" | "competition" | "modality" | "status" | "features" | "view" | "askOutcome"> &
    Partial<Pick<ProtocolDefinition, "askOutcome" | "features" | "breakdownBy">>,
): ProtocolDefinition => ({
  version: 1,
  competition: "obr",
  modality: "rescue",
  status: "available",
  askOutcome: true,
  features: [],
  ...p,
  view: { primaryMetric: "success_rate", areas: AREAS, attemptLabel: "Registrar tentativa" },
});

/** Razão entre um campo do registro e um total da configuração. */
const ofSetting = (key: string, label: string, field: string, total: string): ProtocolMetricDef => ({
  key,
  label,
  unit: "%",
  direction: "maximize",
  format: "percent",
  perAttempt: (r: ProtocolRecord, ctx: MetricContext) => {
    const a = asNumber(r.values[field]);
    const b = asNumber(ctx.settings[total]);
    return a === null || !b ? null : Math.min(1, a / b);
  },
});

/**
 * Experimentos por elemento da pista (versão anterior). Ficaram como
 * "deprecated": cada desafio agora é registrado como acontecimento dentro do
 * Percurso completo, e os estudos isolados (PID, sensores…) vão para o
 * CalibraBot. Os testes já criados continuam abrindo e analisáveis.
 */
const FULL_COURSE_ID = "obr.rescue.full-course";

const ELEMENT_PROTOCOLS: ProtocolDefinition[] = [
  {
    id: FULL_COURSE_ID,
    version: 1,
    name: "Percurso completo",
    description:
      "Simula uma rodada competitiva: cronômetro, perigos, checkpoints, falhas no mapa da arena e sala de resgate, com a pontuação do Pontuador.",
    competition: "obr",
    modality: "rescue",
    engine: "navigation",
    status: "available",
    legacy: { kind: "obr-round" },
    settings: [],
    recordFields: [],
    askOutcome: false,
    failureTypes: [],
    successCriteria: "Placar da rodada recalculado no servidor pelas regras da OBR.",
    metrics: [],
    features: [],
    view: { primaryMetric: "score", areas: ["overview", "execute", "history", "analysis", "versions", "conclusions"] },
  },
  nav({
    id: "obr.rescue.line-follower",
    name: "Seguidor de linha",
    description: "Estabilidade e precisão do seguidor num trecho definido: tempo, saídas da linha e intervenções.",
    engine: "navigation",
    settings: [
      { key: "trecho", label: "Trecho avaliado", type: "text", description: "Ex.: curvas fechadas + gap." },
      { key: "comprimento", label: "Comprimento do trecho", type: "number", unit: "cm", min: 0, max: 10000 },
    ],
    recordFields: [
      { key: "tempo", label: "Tempo no trecho", type: "duration", unit: "s" },
      { key: "saidas_linha", label: "Saídas da linha", type: "counter" },
      { key: "distancia", label: "Distância percorrida", type: "number", unit: "cm", min: 0, max: 10000 },
    ],
    askInterventions: true,
    failureTypes: [F.saidaLinha, F.perdeuLinha, F.cor, F.travou, F.programacao, F.mecanica],
    successCriteria: "O robô percorre o trecho inteiro sem intervenção.",
    metrics: [
      successRate("Trecho concluído"),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      valueMetric("saidas_linha", "Saídas da linha", { direction: "minimize" }),
      consistency("tempo", "Consistência do tempo"),
      interventions(),
    ],
  }),
  nav({
    id: "obr.rescue.obstacles",
    name: "Obstáculos",
    description: "Valida estratégias de desvio: obstáculos superados, colisões e tempo.",
    engine: "navigation",
    settings: [
      { key: "obstaculos", label: "Obstáculos no percurso", type: "number", min: 1, max: 50, required: true },
      { key: "estrategia", label: "Estratégia de desvio", type: "text" },
    ],
    recordFields: [
      { key: "superados", label: "Obstáculos superados", type: "counter", required: true },
      { key: "colisoes", label: "Colisões", type: "counter" },
      { key: "tempo", label: "Tempo", type: "duration", unit: "s" },
    ],
    askInterventions: true,
    failureTypes: [F.colisao, F.perdeuLinha, F.travou, F.programacao, F.mecanica],
    successCriteria: "Todos os obstáculos superados voltando para a linha.",
    metrics: [
      successRate(),
      ofSetting("obstaculos_rate", "Obstáculos superados", "superados", "obstaculos"),
      valueMetric("colisoes", "Colisões", { direction: "minimize" }),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      interventions(),
    ],
  }),
  nav({
    id: "obr.rescue.ramps",
    name: "Rampas",
    description: "Estabilidade e capacidade de subida: conclusão, escorregões e tempo.",
    engine: "navigation",
    settings: [{ key: "inclinacao", label: "Inclinação", type: "number", unit: "°", min: 0, max: 60 }],
    recordFields: [
      { key: "tempo", label: "Tempo de subida", type: "duration", unit: "s" },
      { key: "escorregoes", label: "Escorregões", type: "counter" },
    ],
    askInterventions: true,
    failureTypes: [F.rampa, F.saidaLinha, F.travou, F.mecanica],
    successCriteria: "O robô sobe a rampa sem escorregar nem perder a linha.",
    metrics: [
      successRate("Subidas concluídas"),
      valueMetric("tempo", "Tempo médio de subida", { unit: "s", direction: "minimize" }),
      valueMetric("escorregoes", "Escorregões", { direction: "minimize" }),
      interventions(),
    ],
  }),
  nav({
    id: "obr.rescue.intersections",
    name: "Interseções",
    description: "Valida as decisões do robô nas interseções e marcações verdes.",
    engine: "navigation",
    settings: [{ key: "intersecoes", label: "Interseções no trecho", type: "number", min: 1, max: 50, required: true }],
    recordFields: [
      { key: "corretas", label: "Decisões corretas", type: "counter", required: true },
      { key: "tempo", label: "Tempo", type: "duration", unit: "s" },
    ],
    failureTypes: [F.decisao, F.cor, F.saidaLinha, F.programacao],
    successCriteria: "Todas as decisões tomadas corretamente.",
    metrics: [
      successRate(),
      ofSetting("decisoes_rate", "Decisões corretas", "corretas", "intersecoes"),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      failuresPerAttempt(),
    ],
  }),
  nav({
    id: "obr.rescue.victims",
    name: "Resgate de vítimas",
    description: "Identificação, coleta e transporte das vítimas até a área de resgate.",
    engine: "mission",
    settings: [{ key: "vitimas", label: "Vítimas no cenário", type: "number", min: 1, max: 10, required: true }],
    recordFields: [
      { key: "identificadas", label: "Identificadas", type: "counter" },
      { key: "coletadas", label: "Coletadas", type: "counter" },
      { key: "entregues", label: "Entregues", type: "counter", required: true },
      { key: "tempo", label: "Tempo", type: "duration", unit: "s" },
    ],
    askInterventions: true,
    failureTypes: [F.vitima, F.cor, F.colisao, F.mecanica, F.programacao],
    successCriteria: "Todas as vítimas entregues no triângulo correto.",
    metrics: [
      successRate(),
      valueMetric("entregues", "Vítimas resgatadas", { direction: "maximize" }),
      ofSetting("identificacao", "Identificação", "identificadas", "vitimas"),
      ofSetting("coleta", "Coleta", "coletadas", "vitimas"),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      interventions(),
    ],
  }),
  nav({
    id: "obr.rescue.rescue-area",
    name: "Área de resgate",
    description: "Navegação e execução das tarefas dentro da sala de resgate.",
    engine: "navigation",
    settings: [
      {
        key: "tarefas",
        label: "Tarefas na área",
        type: "list",
        itemLabel: "tarefa",
        required: true,
        itemFields: [{ key: "name", label: "Tarefa", type: "text", required: true }],
        defaults: [{ name: "Entrar na sala" }, { name: "Localizar o triângulo" }, { name: "Varredura completa" }, { name: "Encontrar a saída" }],
      },
    ],
    recordFields: [{ key: "tempo", label: "Tempo na área", type: "duration", unit: "s" }],
    askInterventions: true,
    failureTypes: [F.colisao, F.travou, F.vitima, F.programacao, F.mecanica],
    successCriteria: "Todas as tarefas da área concluídas.",
    structure: { items: { list: "tarefas", mode: "checklist" } },
    metrics: [
      successRate(),
      itemsDone("Tarefas concluídas"),
      valueMetric("tempo", "Tempo médio na área", { unit: "s", direction: "minimize" }),
      interventions(),
    ],
  }),
  nav({
    id: "obr.rescue.recovery",
    name: "Recuperação",
    description: "Testa estratégias de recuperação de falhas: o robô volta sozinho para a pista?",
    engine: "navigation",
    settings: [
      {
        key: "situacoes",
        label: "Situações provocadas",
        type: "list",
        itemLabel: "situação",
        required: true,
        itemFields: [{ key: "name", label: "Situação", type: "text", required: true }],
        defaults: [{ name: "Perda da linha no gap" }, { name: "Robô preso no obstáculo" }],
      },
    ],
    recordFields: [
      { key: "situacao", label: "Situação", type: "select", optionsFrom: "situacoes", required: true },
      { key: "tempo_recuperacao", label: "Tempo até recuperar", type: "duration", unit: "s" },
    ],
    askInterventions: true,
    failureTypes: [F.travou, F.perdeuLinha, F.programacao, F.mecanica],
    successCriteria: "O robô se recupera sozinho e retoma o percurso.",
    breakdownBy: { field: "situacao", label: "Por situação" },
    features: ["group-by"],
    metrics: [
      successRate("Recuperações"),
      valueMetric("tempo_recuperacao", "Tempo médio de recuperação", { unit: "s", direction: "minimize" }),
      interventions(),
    ],
  }),
];

const FULL_COURSE = ELEMENT_PROTOCOLS.find((p) => p.id === FULL_COURSE_ID)!;

/** Estudos técnicos (vão para o CalibraBot) × desafios da mesa (viram acontecimentos). */
const TECHNICAL = new Set(["obr.rescue.line-follower", "obr.rescue.recovery"]);

export const OBR_RESCUE_PROTOCOLS: ProtocolDefinition[] = [
  {
    ...FULL_COURSE,
    name: "Percurso completo",
    cta: "Testar uma rodada na mesa",
    category: "rounds",
    description:
      "A rodada inteira com o pontuador da OBR: perigos, checkpoints, sala de resgate, falhas no mapa da arena e em qual elemento da pista o robô parou.",
  },
  ...ELEMENT_PROTOCOLS.filter((p) => p.id !== FULL_COURSE_ID).map(
    (p): ProtocolDefinition => ({
      ...p,
      status: "deprecated",
      category: "legacy",
      deprecated: TECHNICAL.has(p.id)
        ? {
            reason: "Ajustar o seguidor ou a recuperação isoladamente é estudo técnico: use o CalibraBot e valide no Percurso completo.",
            replacement: FULL_COURSE_ID,
            calibrabot: true,
          }
        : {
            reason: "Os desafios da pista agora são registrados como acontecimentos dentro do Percurso completo.",
            replacement: FULL_COURSE_ID,
          },
    }),
  ),
];
