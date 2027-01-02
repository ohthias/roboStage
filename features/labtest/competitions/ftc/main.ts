// ---------------------------------------------------------------------------
// FIRST Tech Challenge — protocolos para a rotina de treino.
//
// Reaproveita a área pública da FTC: relógio e categorias de falha do Cycle
// Test, fases dos Timers e pontuação do Pontuador (via regulamento da
// temporada — hoje BIOBUZZ, amanhã outro arquivo em RULESETS). Nada aqui
// fixa a temporada: fases, durações e elementos vêm do regulamento escolhido.
// ---------------------------------------------------------------------------

import { FAILURE_CATEGORIES } from "@/features/leagues/ftc/cycle-test/lib/presets";
import type { FailureTypeDef, ProtocolDefinition, ProtocolMetricDef } from "@/features/labtest/core/types";
import { asNumber } from "@/features/labtest/core/validation";
import {
  consistency,
  counterPoints,
  countersPerMinute,
  cycleMetrics,
  itemsDone,
  matchMetrics,
  participantMetrics,
  phaseMetric,
  ratio,
  successRate,
  valueMetric,
} from "@/features/labtest/protocols/metrics";
import { COMMON_FAILURES, cycleProtocol, mechanismProtocol } from "@/features/labtest/protocols/templates";
import { strategyProtocol } from "@/features/labtest/protocols/strategy";
import { BIOBUZZ_RULESET } from "./ruleset-biobuzz";

const AREAS: ProtocolDefinition["view"]["areas"] = ["overview", "execute", "history", "analysis", "versions", "evidence", "conclusions"];

export const FTC_RULESETS = [BIOBUZZ_RULESET];

const RULESET_SETTING = {
  key: "ruleset",
  label: "Temporada",
  type: "select" as const,
  options: FTC_RULESETS.map((r) => ({ value: r.id, label: `${r.name} (${r.season})` })),
};

const CYCLE_FAILURES: FailureTypeDef[] = FAILURE_CATEGORIES.map((c) => ({ id: c.id, label: c.label }));

/** Taxa por minuto de um campo (tempo em segundos). */
const perMinute = (key: string, label: string, field: string, direction: ProtocolMetricDef["direction"]): ProtocolMetricDef => ({
  key,
  label,
  unit: "/min",
  direction,
  format: "decimal",
  perAttempt: (r) => {
    const v = asNumber(r.values[field]);
    const t = asNumber(r.values.tempo);
    return v === null || !t ? null : v / (t / 60);
  },
});

const COUNTER_KINDS = [
  { value: "acao", label: "Ação/objetivo" },
  { value: "ciclo", label: "Ciclo" },
  { value: "erro", label: "Erro" },
];

export const FTC_PROTOCOLS: ProtocolDefinition[] = [
  {
    id: "ftc.main.autonomous",
    version: 2,
    name: "Autônomo",
    cta: "Treinar uma rotina autônoma",
    category: "matches",
    description:
      "Rode a mesma rotina várias vezes com o cronômetro do AUTO da temporada, marque os objetivos com um toque e compare rotinas e versões do programa.",
    competition: "ftc",
    modality: "main",
    engine: "mission",
    status: "available",
    settings: [
      { key: "rotina", label: "Nome da rotina", type: "text", required: true },
      RULESET_SETTING,
      { key: "posicao_inicial", label: "Posição inicial", type: "text", description: "Ex.: vermelho, perto da HIVE." },
      { key: "versao_programa", label: "Versão do programa", type: "text" },
      { key: "pontuacao_planejada", label: "Pontuação planejada", type: "number", unit: "pts", min: 0, max: 500 },
      {
        key: "objetivos",
        label: "Objetivos da rotina",
        type: "list",
        itemLabel: "objetivo",
        required: true,
        itemFields: [{ key: "name", label: "Objetivo", type: "text", required: true }],
        defaults: [{ name: "LEAVE" }, { name: "TIP" }, { name: "PARK" }],
      },
    ],
    recordFields: [
      { key: "pontos", label: "Pontuação", type: "number", unit: "pts", min: 0, max: 500 },
      { key: "tempo", label: "Tempo usado", type: "duration", unit: "s" },
      { key: "colisoes", label: "Colisões", type: "counter" },
      { key: "interrupcoes", label: "Interrupções", type: "counter" },
    ],
    askOutcome: true,
    failureTypes: COMMON_FAILURES,
    successCriteria: "Todos os objetivos da rotina concluídos dentro do AUTO.",
    structure: { items: { list: "objetivos", mode: "checklist" } },
    breakdownBy: { list: "objetivos", label: "Por objetivo" },
    metrics: [
      successRate(),
      valueMetric("pontos", "Pontuação média", { unit: "pts", isScore: true }),
      consistency("pontos", "Consistência"),
      itemsDone("Conclusão de objetivos"),
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      valueMetric("colisoes", "Colisões", { direction: "minimize" }),
      {
        key: "planned_gap",
        label: "Diferença para o planejado",
        unit: "pts",
        direction: "maximize",
        format: "int",
        description: "Pontuação observada menos a planejada (negativo = abaixo do plano).",
        perAttempt: (r, ctx) => {
          const got = asNumber(r.values.pontos);
          const plan = asNumber(ctx.settings.pontuacao_planejada);
          return got === null || plan === null ? null : got - plan;
        },
      },
    ],
    features: ["phase-timer"],
    view: { primaryMetric: "success_rate", areas: AREAS, attemptLabel: "Registrar rotina" },
  },
  {
    id: "ftc.main.teleop",
    version: 1,
    name: "TeleOp",
    cta: "Treinar os operadores",
    category: "operation",
    description:
      "Cronômetro regressivo e contadores grandes para o observador marcar ações, ciclos e erros sem parar os operadores. Pontos e objetivos por minuto, sessão a sessão.",
    competition: "ftc",
    modality: "main",
    engine: "mission",
    status: "available",
    settings: [
      RULESET_SETTING,
      { key: "duracao", label: "Duração do treino", type: "number", unit: "s", min: 10, max: 1800, description: "Sem valor: a duração do TELEOP da temporada." },
      { key: "operadores", label: "Operadores", type: "text" },
      { key: "estrategia", label: "Estratégia adotada", type: "text" },
      { key: "meta_produtividade", label: "Meta de produtividade", type: "number", unit: "pts/min", min: 0, max: 1000 },
      {
        key: "contadores",
        label: "O que contar",
        type: "list",
        itemLabel: "contador",
        required: true,
        maxItems: 8,
        itemFields: [
          { key: "name", label: "Ação", type: "text", required: true },
          { key: "kind", label: "Tipo", type: "select", options: COUNTER_KINDS },
          { key: "pontos", label: "Pontos por ação", type: "number", min: -100, max: 100 },
        ],
        defaults: [
          { name: "Elemento coletado", kind: "acao" },
          { name: "Elemento pontuado", kind: "acao" },
          { name: "Ciclo concluído", kind: "ciclo" },
          { name: "Erro operacional", kind: "erro" },
        ],
      },
    ],
    recordFields: [
      { key: "tempo", label: "Tempo do treino", type: "duration", unit: "s", required: true },
      { key: "pontos", label: "Pontuação", type: "number", unit: "pts", min: 0, max: 2000, description: "Sem valor: contadores × pontos por ação." },
      { key: "estrategia", label: "Estratégia desta sessão", type: "text" },
    ],
    askOutcome: false,
    failureTypes: CYCLE_FAILURES,
    successCriteria: "Mais pontos e objetivos por minuto, com menos erros.",
    structure: { counters: { list: "contadores" } },
    breakdownBy: { field: "estrategia", label: "Por estratégia" },
    metrics: [
      {
        key: "points_per_minute",
        label: "Pontos por minuto",
        unit: "pts/min",
        direction: "maximize",
        format: "decimal",
        perAttempt: (r, ctx) => {
          const pts = counterPoints(r, ctx);
          const t = asNumber(r.values.tempo);
          return pts === null || !t ? null : pts / (t / 60);
        },
      },
      countersPerMinute("actions_per_minute", "Objetivos por minuto", "contadores", ["acao"], "tempo"),
      {
        key: "cycles_done",
        label: "Ciclos concluídos",
        direction: "maximize",
        format: "decimal",
        perAttempt: (r, ctx) => {
          const list = (ctx.settings.contadores as { id: string; kind?: unknown }[] | undefined) ?? [];
          const cycles = list.filter((c) => c.kind === "ciclo");
          return cycles.length && r.counters ? cycles.reduce((s, c) => s + (r.counters?.[c.id] ?? 0), 0) : null;
        },
      },
      {
        key: "operational_efficiency",
        label: "Eficiência operacional",
        unit: "%",
        direction: "maximize",
        format: "percent",
        description: "Ações ÷ (ações + erros).",
        perAttempt: (r, ctx) => {
          const list = (ctx.settings.contadores as { id: string; kind?: unknown }[] | undefined) ?? [];
          const sum = (kind: string) => list.filter((c) => (c.kind ?? "acao") === kind).reduce((s, c) => s + (r.counters?.[c.id] ?? 0), 0);
          const ok = sum("acao") + sum("ciclo");
          const bad = sum("erro");
          return ok + bad > 0 ? ok / (ok + bad) : null;
        },
      },
      countersPerMinute("errors_per_minute", "Erros por minuto", "contadores", ["erro"], "tempo", "minimize"),
      {
        key: "teleop_points",
        label: "Pontuação",
        unit: "pts",
        direction: "maximize",
        isScore: true,
        format: "int",
        perAttempt: (r, ctx) => counterPoints(r, ctx),
      },
    ],
    features: ["drill-counters"],
    view: { primaryMetric: "points_per_minute", areas: AREAS, attemptLabel: "Iniciar treino" },
  },
  cycleProtocol({
    id: "ftc.main.cycles",
    competition: "ftc",
    modality: "main",
    cta: "Medir meus ciclos",
    category: "operation",
    description:
      "O relógio do Cycle Test com as etapas do seu ciclo: marque cada etapa, conclua ou registre a falha e siga para o próximo. Tempo por etapa, gargalo e pontos por minuto.",
    stageDefaults: ["Deslocamento para coleta", "Coleta", "Transporte", "Posicionamento", "Pontuação", "Retorno"],
    failureTypes: CYCLE_FAILURES,
    extraSettings: [{ key: "pontos_por_ciclo", label: "Pontos por ciclo concluído", type: "number", unit: "pts", min: 0, max: 200 }],
    extraMetrics: [
      {
        key: "cycle_points_per_minute",
        label: "Pontos por minuto",
        unit: "pts/min",
        direction: "maximize",
        format: "decimal",
        description: "Ciclos bem-sucedidos × pontos por ciclo, pelo tempo total.",
        perAttempt: (r, ctx) => {
          const pts = asNumber(ctx.settings.pontos_por_ciclo);
          const total = (r.cycles ?? []).reduce((s, c) => s + c.durationSec, 0);
          if (pts === null || total <= 0) return null;
          return ((r.cycles ?? []).filter((c) => c.success).length * pts) / (total / 60);
        },
      },
    ],
  }),
  {
    id: "ftc.main.objective-drill",
    version: 1,
    name: "Treino de objetivos",
    cta: "Repetir um objetivo",
    category: "operation",
    description:
      "Repita um objetivo do jogo (coletar, pontuar numa região, estacionar…) com dois botões grandes — deu certo / falhou — e o cronômetro correndo.",
    competition: "ftc",
    modality: "main",
    engine: "cycle",
    status: "available",
    settings: [
      { key: "objetivo", label: "Objetivo", type: "text", required: true, description: "O objetivo competitivo completo, não um componente." },
      RULESET_SETTING,
      { key: "meta_sucessos", label: "Meta de sucessos", type: "number", min: 1, max: 500 },
      { key: "tentativas_planejadas", label: "Tentativas planejadas", type: "number", min: 1, max: 500 },
      { key: "limite_tempo", label: "Limite de tempo", type: "number", unit: "s", min: 10, max: 1800 },
    ],
    recordFields: [],
    askOutcome: false,
    failureTypes: CYCLE_FAILURES,
    successCriteria: "Objetivo concluído como no jogo, sem intervenção.",
    metrics: cycleMetrics()
      .filter((m) => ["cycle_success", "cycle_mean", "cycles_per_minute", "cycle_best"].includes(m.key))
      .map((m) =>
        m.key === "cycle_success"
          ? { ...m, label: "Taxa de sucesso" }
          : m.key === "cycle_mean"
            ? { ...m, label: "Tempo médio por sucesso" }
            : m.key === "cycles_per_minute"
              ? { ...m, label: "Sucessos por minuto" }
              : { ...m, label: "Melhor tempo" },
      ),
    features: ["drill-counters", "cycle-test-import"],
    view: { primaryMetric: "cycle_success", areas: AREAS, attemptLabel: "Iniciar treino" },
  },
  {
    id: "ftc.main.match",
    version: 2,
    name: "Simulação de partida",
    cta: "Simular uma partida",
    category: "matches",
    description:
      "Partida completa no ritmo do cronômetro oficial (AUTO, transição, TELEOP), pontuada pelo Pontuador da temporada, separando o que foi do seu robô e o total da aliança.",
    competition: "ftc",
    modality: "main",
    engine: "match",
    status: "available",
    settings: [
      { ...RULESET_SETTING, required: true },
      { key: "alianca", label: "Parceiro de aliança", type: "text", description: "Opcional, para lembrar o contexto." },
    ],
    recordFields: [
      { key: "pontos_robo", label: "Pontos do nosso robô", type: "number", unit: "pts", min: 0, max: 1000, description: "Parte do placar que foi do seu robô." },
      { key: "ciclos", label: "Ciclos", type: "counter" },
      { key: "interrupcoes", label: "Interrupções", type: "counter" },
    ],
    askOutcome: false,
    failureTypes: COMMON_FAILURES,
    successCriteria: "Pontuação da aliança calculada pelo regulamento da temporada.",
    metrics: [
      ...matchMetrics().map((m) => (m.key === "match_total" ? { ...m, label: "Pontuação da aliança" } : m)),
      phaseMetric("auto", "Pontos no AUTO"),
      phaseMetric("teleop", "Pontos no TELEOP"),
      valueMetric("pontos_robo", "Pontos do nosso robô", { unit: "pts", format: "int" }),
      {
        key: "robot_share",
        label: "Contribuição do robô",
        unit: "%",
        direction: "maximize",
        format: "percent",
        perAttempt: (r) => {
          const mine = asNumber(r.values.pontos_robo);
          const total = r.match?.score?.total ?? null;
          return mine === null || !total ? null : Math.min(1, mine / total);
        },
      },
      {
        key: "ranking_points",
        label: "Ranking Points de bônus",
        unit: "RP",
        direction: "maximize",
        format: "decimal",
        description: "Só os RP de bônus do placar; vitória e empate dependem do adversário.",
        perAttempt: (r) => {
          const v = r.match?.score?.extras?.rpBonus;
          return typeof v === "number" ? v : null;
        },
      },
      consistency("pontos_robo", "Consistência do robô"),
    ],
    features: ["match-ruleset", "phase-timer"],
    view: { primaryMetric: "match_total", areas: AREAS, attemptLabel: "Nova partida" },
  },
  {
    id: "ftc.main.alliance",
    version: 1,
    name: "Treino de aliança",
    cta: "Treinar com a aliança",
    category: "matches",
    description:
      "Partida de treino com o parceiro: o que cada robô cumpriu da divisão de tarefas, interferências, conflitos de trajetória e tempo parado. Pode partir de um plano da Estratégia da Aliança.",
    competition: "ftc",
    modality: "main",
    engine: "match",
    status: "available",
    settings: [
      {
        key: "robos",
        label: "Robôs",
        type: "list",
        itemLabel: "robô",
        required: true,
        minItems: 2,
        maxItems: 4,
        itemFields: [
          { key: "name", label: "Robô", type: "text", required: true },
          { key: "equipe", label: "Equipe", type: "text" },
        ],
        defaults: [{ name: "Nosso robô" }, { name: "Robô parceiro" }],
      },
      {
        key: "funcoes",
        label: "Divisão de responsabilidades",
        type: "list",
        itemLabel: "função",
        required: true,
        itemFields: [
          { key: "name", label: "Responsabilidade", type: "text", required: true },
          { key: "dono", label: "Robô", type: "select", optionsFrom: "robos" },
          { key: "regiao", label: "Região de atuação", type: "text" },
        ],
      },
    ],
    recordFields: [
      { key: "pontos_alianca", label: "Pontuação da aliança", type: "number", unit: "pts", min: 0, max: 2000 },
      { key: "interferencias", label: "Interferências", type: "counter" },
      { key: "conflitos", label: "Conflitos de trajetória", type: "counter" },
    ],
    askOutcome: false,
    failureTypes: [
      { id: "coordenacao", label: "Falha de coordenação" },
      { id: "comunicacao", label: "Comunicação entre drivers" },
      { id: "regiao", label: "Invadiu a região do parceiro" },
      { id: "esperou", label: "Esperou o parceiro" },
      ...COMMON_FAILURES.filter((f) => f.id === "mecanica" || f.id === "programacao"),
    ],
    successCriteria: "Todas as responsabilidades cumpridas, sem interferência nem conflito.",
    structure: { participants: { list: "robos", duties: "funcoes" } },
    breakdownBy: { list: "robos", label: "Por robô" },
    metrics: [
      valueMetric("pontos_alianca", "Pontuação da aliança", { unit: "pts", isScore: true, format: "int" }),
      ...participantMetrics("funcoes").map((m) => (m.key === "idle_time" ? { ...m, label: "Tempo ocioso" } : m)),
      valueMetric("interferencias", "Interferências", { direction: "minimize" }),
      valueMetric("conflitos", "Conflitos de trajetória", { direction: "minimize" }),
    ],
    features: ["alliance-import", "phase-timer"],
    view: { primaryMetric: "pontos_alianca", areas: AREAS, attemptLabel: "Registrar partida" },
  },
  strategyProtocol({
    id: "ftc.main.strategy",
    competition: "ftc",
    modality: "main",
    description:
      "Junte testes de autônomo, TeleOp, ciclos, objetivos, partidas e aliança em grupos (estratégia, versão do robô, operadores, período) e veja qual rende mais e com mais consistência.",
  }),

  /* ---------------------------------------- descontinuados (histórico) */
  {
    id: "ftc.main.driver-practice",
    version: 1,
    name: "Pilotagem (formato anterior)",
    description: "Sessões de treino dos pilotos: eficiência de pontuação, erros e evolução de cada piloto.",
    competition: "ftc",
    modality: "main",
    engine: "mission",
    status: "deprecated",
    category: "legacy",
    deprecated: { reason: "Substituído pelo TeleOp, com cronômetro e contadores durante o treino.", replacement: "ftc.main.teleop" },
    settings: [
      { key: "estrategia", label: "Estratégia treinada", type: "text" },
      { key: "duracao", label: "Duração alvo da sessão", type: "number", unit: "s", min: 0, max: 3600 },
    ],
    recordFields: [
      { key: "piloto", label: "Piloto", type: "text", required: true },
      { key: "operador", label: "Operador", type: "text" },
      { key: "tempo", label: "Tempo", type: "duration", unit: "s", required: true },
      { key: "coletados", label: "Elementos coletados", type: "counter" },
      { key: "pontuados", label: "Elementos pontuados", type: "counter" },
      { key: "erros", label: "Erros operacionais", type: "counter" },
    ],
    askOutcome: false,
    failureTypes: CYCLE_FAILURES,
    successCriteria: "Mais elementos pontuados por minuto, com menos erros.",
    breakdownBy: { field: "piloto", label: "Por piloto" },
    metrics: [
      ratio("eficiencia", "Eficiência de pontuação", "pontuados", "coletados"),
      perMinute("produtividade", "Produtividade", "pontuados", "maximize"),
      perMinute("erros_min", "Erros por minuto", "erros", "minimize"),
      valueMetric("pontuados", "Elementos pontuados", {}),
    ],
    features: ["group-by"],
    view: { primaryMetric: "produtividade", areas: AREAS, attemptLabel: "Registrar sessão" },
  },
  {
    ...mechanismProtocol(
      { id: "ftc.main.mechanism", competition: "ftc", modality: "main" },
      { mechanismDefaults: ["Intake", "Elevador", "Braço", "Sistema de pontuação"] },
    ),
    status: "deprecated",
    category: "legacy",
    deprecated: {
      reason: "Mecanismo isolado é estudo técnico: use o CalibraBot. No Competitivo, use Treino de objetivos.",
      replacement: "ftc.main.objective-drill",
      calibrabot: true,
    },
  },
];

export const ftcPhaseSeconds = (rulesetId: string | null | undefined, phase: string) =>
  FTC_RULESETS.find((r) => r.id === rulesetId)?.phases.find((p) => p.id === phase)?.durationSec ??
  BIOBUZZ_RULESET.phases.find((p) => p.id === phase)?.durationSec ??
  null;
