// ---------------------------------------------------------------------------
// OBR Artística — análise técnica de apresentações robóticas. Não é uma
// adaptação do Resgate: usa o motor de apresentação (cenas, sincronização,
// movimentos e interações) e o de avaliação qualitativa.
//
// A faixa válida de duração vem dos Timers da Artística (mesma fonte do
// cronômetro de palco), não é repetida aqui.
// ---------------------------------------------------------------------------

import { ART_SHOW_MAX_MS, ART_SHOW_MIN_MS } from "@/features/timers/lib/artistica";
import { mean, stdDev } from "@/features/labtest/core/statistics";
import { asNumber, settingList } from "@/features/labtest/core/validation";
import type { FailureTypeDef, ProtocolDefinition, ProtocolMetricDef } from "@/features/labtest/core/types";
import {
  consistency,
  eventStatusMetrics,
  interventions,
  itemsDone,
  repeatability,
  rubricMetric,
  sceneMetrics,
  syncMetrics,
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

const FAILURES: FailureTypeDef[] = [
  { id: "mecanica", label: "Falha mecânica" },
  { id: "programacao", label: "Falha de programação" },
  { id: "sincronia", label: "Fora de sincronia" },
  { id: "audio", label: "Áudio" },
  { id: "iluminacao", label: "Iluminação" },
  { id: "comunicacao", label: "Comunicação entre robôs" },
  { id: "posicao", label: "Posição no palco" },
  { id: "participante", label: "Participante" },
  { id: "interacao", label: "Problema de interação" },
  { id: "cenario", label: "Elemento do cenário" },
];

const SCENE_FIELDS = [
  { key: "name", label: "Cena", type: "text" as const, required: true },
  { key: "expectedSec", label: "Duração prevista", type: "duration" as const, unit: "s", required: true },
  { key: "robots", label: "Robôs envolvidos", type: "text" as const },
  { key: "plannedActions", label: "Ações previstas", type: "counter" as const },
  { key: "personagens", label: "Personagens", type: "text" as const },
  { key: "recursos", label: "Recursos audiovisuais e cenário", type: "text" as const },
];

/** Acontecimentos planejados de cada cena (cues e ações do Criador de cenas). */
const SCENE_EVENTS_SETTING = {
  key: "acontecimentos",
  label: "Acontecimentos",
  type: "list" as const,
  itemLabel: "acontecimento",
  description: "O que precisa acontecer em cada cena. Importados do Criador de cenas quando houver apresentação.",
  maxItems: 40,
  itemFields: [
    { key: "name", label: "Acontecimento", type: "text" as const, required: true },
    { key: "cena", label: "Cena", type: "select" as const, optionsFrom: "cenas" },
    { key: "expectedSec", label: "Instante na apresentação", type: "duration" as const, unit: "s" },
  ],
};

const SCENE_DEFAULTS = [
  { name: "Abertura", expectedSec: 30 },
  { name: "Desenvolvimento", expectedSec: 90 },
  { name: "Encerramento", expectedSec: 30 },
];

const EVENT_FIELDS = [
  { key: "name", label: "Evento", type: "text" as const, required: true },
  { key: "expectedSec", label: "Instante previsto", type: "duration" as const, unit: "s", required: true },
  {
    key: "kind",
    label: "Tipo",
    type: "select" as const,
    options: [
      { value: "robo", label: "Robô" },
      { value: "movimento", label: "Movimento robótico" },
      { value: "audio", label: "Música / áudio" },
      { value: "luz", label: "Iluminação" },
      { value: "interacao", label: "Interação entre robôs" },
      { value: "participante", label: "Participação humana" },
      { value: "cenario", label: "Elemento do cenário" },
    ],
  },
];

const actionsRate: ProtocolMetricDef = {
  key: "actions_rate",
  label: "Ações realizadas",
  unit: "%",
  description: "Ações realizadas sobre as previstas em cada cena.",
  direction: "maximize",
  format: "percent",
  perAttempt: (r, ctx) => {
    const scenes = settingList(ctx.settings, "cenas");
    return mean(
      (r.scenes ?? []).map((s) => {
        const planned = asNumber(scenes.find((x) => x.id === s.sceneId)?.plannedActions);
        return planned && s.actionsDone !== null ? Math.min(1, s.actionsDone / planned) : null;
      }),
    );
  },
};

export const OBR_ARTISTIC_PROTOCOLS: ProtocolDefinition[] = [
  {
    id: "obr.artistic.scene",
    version: 2,
    name: "Ensaio de cena",
    cta: "Ensaiar uma cena",
    category: "rehearsal",
    description:
      "Escolha uma cena da apresentação (importada do Criador de cenas ou cadastrada aqui) e veja se ela sai como planejado: duração, acontecimentos, falhas e interrupções.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "available",
    settings: [
      {
        key: "cenas",
        label: "Cenas",
        type: "list",
        itemLabel: "cena",
        required: true,
        itemFields: SCENE_FIELDS,
        defaults: SCENE_DEFAULTS,
      },
      SCENE_EVENTS_SETTING,
    ],
    recordFields: [],
    askOutcome: false,
    failureTypes: FAILURES,
    successCriteria: "Cena concluída, sem falhas, perto da duração prevista.",
    structure: { scenes: { list: "cenas", mode: "single" }, events: { list: "acontecimentos", statuses: true } },
    breakdownBy: { list: "cenas", label: "Por cena" },
    metrics: [
      ...sceneMetrics("cenas").filter((m) => m.key !== "scene_interventions"),
      actionsRate,
      ...eventStatusMetrics("acontecimentos").filter((m) => m.key === "events_ok" || m.key === "events_missed"),
    ],
    features: ["stopwatch", "show-import"],
    view: { primaryMetric: "scene_correct", areas: AREAS, attemptLabel: "Ensaiar cena" },
  },
  {
    id: "obr.artistic.sync",
    version: 2,
    name: "Coreografia e sincronização",
    cta: "Ensaiar a coreografia",
    category: "rehearsal",
    description:
      "Marque cada acontecimento planejado como executado, antecipado, atrasado, não executado ou errado, com ou sem relógio, e veja na linha do tempo onde a sincronia escapa.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "available",
    settings: [
      {
        key: "eventos",
        label: "Eventos da apresentação",
        type: "list",
        itemLabel: "evento",
        required: true,
        itemFields: EVENT_FIELDS,
        defaults: [
          { name: "Início da trilha", expectedSec: 0, kind: "audio" },
          { name: "Robô entra em cena", expectedSec: 5, kind: "robo" },
          { name: "Troca de luz", expectedSec: 20, kind: "luz" },
        ],
      },
      { key: "tolerancia", label: "Tolerância", type: "number", unit: "s", min: 0, max: 10, description: "Erro aceito para contar como evento correto (padrão 0,5 s)." },
    ],
    recordFields: [],
    askOutcome: false,
    failureTypes: FAILURES,
    successCriteria: "Todos os eventos dentro da tolerância configurada.",
    structure: { events: { list: "eventos", toleranceKey: "tolerancia", statuses: true } },
    breakdownBy: { list: "eventos", label: "Por acontecimento" },
    metrics: [...eventStatusMetrics("eventos", "tolerancia"), ...syncMetrics("eventos", "tolerancia")],
    features: ["timeline", "stopwatch", "show-import"],
    view: { primaryMetric: "events_ok", areas: AREAS, attemptLabel: "Registrar ensaio" },
  },
  {
    id: "obr.artistic.choreography",
    version: 1,
    category: "legacy",
    deprecated: { reason: "Coreografia e movimentos agora são acontecimentos da Coreografia e sincronização.", replacement: "obr.artistic.sync" },
    name: "Coreografia e movimentos",
    description: "Movimentos e sequências dos robôs: concluídos, erro de posicionamento, falhas, tempo e repetibilidade.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "deprecated",
    settings: [
      {
        key: "movimentos",
        label: "Movimentos da sequência",
        type: "list",
        itemLabel: "movimento",
        required: true,
        itemFields: [
          { key: "name", label: "Movimento", type: "text", required: true },
          { key: "robot", label: "Robô", type: "text" },
        ],
        defaults: [{ name: "Giro 360°" }, { name: "Deslocamento até a marca" }],
      },
    ],
    recordFields: [{ key: "tempo", label: "Tempo da sequência", type: "duration", unit: "s" }],
    askOutcome: false,
    failureTypes: FAILURES,
    successCriteria: "Todos os movimentos concluídos na posição marcada.",
    structure: { items: { list: "movimentos", mode: "movement" } },
    breakdownBy: { list: "movimentos", label: "Por movimento" },
    metrics: [
      itemsDone("Movimentos concluídos"),
      {
        key: "position_error",
        label: "Erro de posicionamento",
        unit: "cm",
        direction: "minimize",
        format: "decimal",
        perAttempt: (r) => mean((r.items ?? []).map((i) => i.error ?? null)),
      },
      {
        key: "movement_failures",
        label: "Falhas de execução",
        direction: "minimize",
        format: "decimal",
        perAttempt: (r) => (r.items?.length ? r.items.filter((i) => i.failure).length : null),
      },
      valueMetric("tempo", "Tempo da sequência", { unit: "s", direction: "target" }),
      repeatability("tempo", "Repetibilidade do tempo", "s"),
    ],
    features: [],
    view: { primaryMetric: "items_done", areas: AREAS, attemptLabel: "Registrar sequência" },
  },
  {
    id: "obr.artistic.interaction",
    version: 1,
    category: "legacy",
    deprecated: { reason: "Interações planejadas agora são acontecimentos (tipo \"Participação humana\") da Coreografia e sincronização.", replacement: "obr.artistic.sync" },
    name: "Interação humano-robô",
    description: "Interações planejadas: resposta esperada × realizada, atrasos e falhas.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "deprecated",
    settings: [
      {
        key: "interacoes",
        label: "Interações planejadas",
        type: "list",
        itemLabel: "interação",
        required: true,
        itemFields: [
          { key: "name", label: "Gatilho", type: "text", required: true },
          { key: "expected", label: "Resposta esperada", type: "text" },
          { key: "maxDelaySec", label: "Atraso aceito", type: "duration", unit: "s" },
        ],
        defaults: [{ name: "Participante acena", expected: "Robô acende os LEDs", maxDelaySec: 1 }],
      },
    ],
    recordFields: [],
    askOutcome: false,
    failureTypes: FAILURES,
    successCriteria: "Resposta correta dentro do atraso aceito.",
    structure: { items: { list: "interacoes", mode: "interaction" } },
    breakdownBy: { list: "interacoes", label: "Por interação" },
    metrics: [
      itemsDone("Respostas corretas"),
      {
        key: "response_delay",
        label: "Atraso médio",
        unit: "s",
        direction: "minimize",
        format: "seconds",
        perAttempt: (r) => mean((r.items ?? []).map((i) => i.delaySec ?? null)),
      },
      {
        key: "within_delay",
        label: "Dentro do atraso aceito",
        unit: "%",
        direction: "maximize",
        format: "percent",
        perAttempt: (r, ctx) => {
          const list = settingList(ctx.settings, "interacoes");
          const rated = (r.items ?? []).flatMap((i) => {
            const max = asNumber(list.find((x) => x.id === i.itemId)?.maxDelaySec);
            return max === null || i.delaySec === null || i.delaySec === undefined ? [] : [i.done && i.delaySec <= max ? 1 : 0];
          });
          return mean(rated);
        },
      },
      {
        key: "interaction_failures",
        label: "Falhas",
        direction: "minimize",
        format: "decimal",
        perAttempt: (r) => (r.items?.length ? r.items.filter((i) => i.failure).length : null),
      },
    ],
    features: [],
    view: { primaryMetric: "items_done", areas: AREAS, attemptLabel: "Registrar ensaio" },
  },
  {
    id: "obr.artistic.full-rehearsal",
    version: 2,
    name: "Simulação de apresentação",
    cta: "Simular a apresentação",
    category: "rehearsal",
    description:
      "A apresentação inteira nas condições da competição: cronômetro geral, avanço cena a cena com um toque, falhas e intervenções sem parar o ensaio, e relatório no fim.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "available",
    settings: [
      {
        key: "cenas",
        label: "Cenas",
        type: "list",
        itemLabel: "cena",
        required: true,
        itemFields: SCENE_FIELDS,
        defaults: SCENE_DEFAULTS,
      },
      {
        key: "eventos",
        label: "Eventos de sincronização",
        type: "list",
        itemLabel: "evento",
        description: "Opcional: os mesmos marcos do protocolo de Sincronização.",
        itemFields: EVENT_FIELDS,
      },
      { key: "tolerancia", label: "Tolerância de sincronização", type: "number", unit: "s", min: 0, max: 10 },
      {
        key: "criterios",
        label: "Avaliação qualitativa (opcional)",
        type: "list",
        itemLabel: "critério",
        description: "Notas da própria equipe ao fim do ensaio. Não são a rubrica oficial da OBR.",
        maxItems: 10,
        itemFields: [
          { key: "name", label: "Critério", type: "text", required: true },
          { key: "weight", label: "Peso", type: "number", min: 0, max: 10 },
          { key: "max", label: "Nota máxima", type: "number", min: 1, max: 100 },
        ],
      },
    ],
    recordFields: [
      { key: "duracao_total", label: "Duração total", type: "duration", unit: "s", required: true },
      { key: "transicoes_falhas", label: "Transições com problema", type: "counter" },
      { key: "reinicios", label: "Reinícios", type: "counter" },
    ],
    askOutcome: false,
    askInterventions: true,
    failureTypes: FAILURES,
    successCriteria: `Todas as cenas concluídas e duração entre ${ART_SHOW_MIN_MS / 1000} s e ${ART_SHOW_MAX_MS / 1000} s.`,
    structure: {
      scenes: { list: "cenas", mode: "all" },
      events: { list: "eventos", toleranceKey: "tolerancia", statuses: true },
      criteria: { list: "criterios", optional: true },
    },
    breakdownBy: { list: "cenas", label: "Por cena" },
    metrics: [
      valueMetric("duracao_total", "Duração total", { unit: "s", direction: "target" }),
      {
        key: "within_range",
        label: "Dentro da faixa válida",
        unit: "%",
        description: `Ensaios com duração entre ${ART_SHOW_MIN_MS / 1000} s e ${ART_SHOW_MAX_MS / 1000} s (mesma faixa do Timer de palco).`,
        direction: "maximize",
        aggregate: "rate",
        format: "percent",
        perAttempt: (r) => {
          const d = asNumber(r.values.duracao_total);
          return d === null ? null : d * 1000 >= ART_SHOW_MIN_MS && d * 1000 <= ART_SHOW_MAX_MS ? 1 : 0;
        },
      },
      {
        key: "scenes_completed",
        label: "Cenas concluídas",
        unit: "%",
        direction: "maximize",
        format: "percent",
        perAttempt: (r) => (r.scenes?.length ? r.scenes.filter((s) => s.completed).length / r.scenes.length : null),
      },
      {
        key: "technical_failures",
        label: "Falhas técnicas",
        direction: "minimize",
        format: "decimal",
        perAttempt: (r) => (r.scenes?.length ? r.scenes.reduce((a, s) => a + s.failures, 0) : null),
      },
      {
        key: "interventions",
        label: "Intervenções",
        direction: "minimize",
        format: "decimal",
        perAttempt: (r) => {
          const fromScenes = (r.scenes ?? []).reduce((a, s) => a + s.interventions, 0);
          const extra = asNumber(r.interventions);
          return r.scenes?.length || extra !== null ? fromScenes + (extra ?? 0) : null;
        },
      },
      valueMetric("transicoes_falhas", "Transições com problema", { direction: "minimize" }),
      ...syncMetrics("eventos", "tolerancia").filter((m) => m.key === "sync_on_time" || m.key === "sync_abs_error"),
      ...eventStatusMetrics("eventos", "tolerancia").filter((m) => m.key === "events_ok"),
      {
        key: "duration_sd",
        label: "Estabilidade da duração",
        unit: "s",
        direction: "minimize",
        aggregate: "stdDev",
        format: "seconds",
        description: "Desvio-padrão da duração total entre os ensaios.",
        perAttempt: (r) => asNumber(r.values.duracao_total),
      },
      { ...rubricMetric("criterios"), label: "Avaliação da equipe", qualitative: true },
    ],
    features: ["timeline", "scene-runner", "show-import", "stage-import"],
    view: { primaryMetric: "scenes_completed", areas: AREAS, attemptLabel: "Iniciar simulação" },
  },
  {
    id: "obr.artistic.mock-evaluation",
    version: 1,
    category: "legacy",
    deprecated: { reason: "A avaliação qualitativa faz parte da Simulação de apresentação (e a rubrica da entrevista está na Rubrica da Artística).", replacement: "obr.artistic.full-rehearsal" },
    name: "Avaliação simulada",
    description: "Avaliação qualitativa com critérios e pesos configuráveis, para treinar o olhar da equipe.",
    competition: "obr",
    modality: "artistic",
    engine: "rubric",
    status: "deprecated",
    notice:
      "Instrumento interno de treinamento: os critérios não são a rubrica oficial da OBR. Para o ensaio da entrevista, use a Rubrica da Artística.",
    settings: [
      {
        key: "criterios",
        label: "Critérios",
        type: "list",
        itemLabel: "critério",
        required: true,
        itemFields: [
          { key: "name", label: "Critério", type: "text", required: true },
          { key: "weight", label: "Peso", type: "number", min: 0, max: 10 },
          { key: "max", label: "Nota máxima", type: "number", min: 1, max: 100 },
        ],
        defaults: [
          "Criatividade",
          "Integração tecnológica",
          "Sincronização",
          "Expressividade",
          "Autonomia",
          "Interação",
          "Confiabilidade",
        ].map((name) => ({ name, weight: 1, max: 5 })),
      },
      { key: "avaliador", label: "Quem avalia", type: "text" },
    ],
    recordFields: [{ key: "avaliador", label: "Avaliador", type: "text" }],
    askOutcome: false,
    failureTypes: [],
    successCriteria: "Evolução da nota ponderada entre ensaios.",
    structure: { criteria: { list: "criterios" } },
    breakdownBy: { list: "criterios", label: "Por critério" },
    metrics: [
      rubricMetric("criterios"),
      {
        key: "rubric_spread",
        label: "Dispersão entre critérios",
        unit: "%",
        description: "Desvio-padrão das notas normalizadas: alto = desempenho desigual entre critérios.",
        direction: "minimize",
        format: "percent",
        perAttempt: (r, ctx) =>
          stdDev(
            settingList(ctx.settings, "criterios").map((c) => {
              const v = r.scores?.[c.id];
              return v === null || v === undefined ? null : v / (asNumber(c.max) ?? 5);
            }),
          ),
      },
    ],
    features: [],
    view: { primaryMetric: "rubric_score", areas: AREAS, attemptLabel: "Nova avaliação" },
  },

  {
    id: "obr.artistic.transition",
    version: 1,
    name: "Ensaio de transição",
    cta: "Ensaiar uma transição",
    category: "rehearsal",
    description:
      "A troca entre duas cenas: quanto tempo leva, se robôs e cenário ficam no lugar certo e se a apresentação segue sem quebra.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "available",
    settings: [
      { key: "cena_origem", label: "Cena de origem", type: "text", required: true },
      { key: "cena_destino", label: "Cena de destino", type: "text", required: true },
      { key: "tempo_alvo", label: "Tempo alvo", type: "number", unit: "s", min: 0, max: 120 },
      {
        key: "tarefas",
        label: "O que muda na transição",
        type: "list",
        itemLabel: "tarefa",
        required: true,
        itemFields: [{ key: "name", label: "Tarefa", type: "text", required: true }],
        defaults: [
          { name: "Reposicionar os robôs" },
          { name: "Mover elementos do cenário" },
          { name: "Trocar luz / áudio" },
        ],
      },
    ],
    recordFields: [
      { key: "tempo", label: "Tempo da transição", type: "duration", unit: "s", required: true },
      { key: "continuidade", label: "A apresentação seguiu sem quebra", type: "boolean" },
    ],
    askOutcome: false,
    askInterventions: true,
    failureTypes: FAILURES,
    successCriteria: "Todas as tarefas feitas dentro do tempo alvo, sem quebrar a continuidade.",
    structure: { items: { list: "tarefas", mode: "checklist" } },
    breakdownBy: { list: "tarefas", label: "Por tarefa" },
    metrics: [
      valueMetric("tempo", "Tempo médio", { unit: "s", direction: "minimize" }),
      consistency("tempo", "Variação do tempo"),
      itemsDone("Tarefas concluídas"),
      {
        key: "continuity",
        label: "Continuidade",
        unit: "%",
        direction: "maximize",
        aggregate: "rate",
        format: "percent",
        perAttempt: (r) => (typeof r.values.continuidade === "boolean" ? (r.values.continuidade ? 1 : 0) : null),
      },
      interventions(),
    ],
    features: ["stopwatch", "show-import", "stage-import"],
    view: { primaryMetric: "tempo", areas: AREAS, attemptLabel: "Registrar transição" },
  },
  {
    id: "obr.artistic.stage-validation",
    version: 1,
    name: "Validação de palco",
    cta: "Validar o palco",
    category: "rehearsal",
    description:
      "A apresentação no espaço planejado no Design de palcos (ou numa imagem de referência): posições, colisões, deslocamento e visibilidade.",
    competition: "obr",
    modality: "artistic",
    engine: "performance",
    status: "available",
    settings: [
      { key: "referencia", label: "Imagem de referência", type: "text", description: "Link de uma foto ou planta, se não houver projeto do Design de palcos." },
      {
        key: "verificacoes",
        label: "O que verificar",
        type: "list",
        itemLabel: "verificação",
        required: true,
        itemFields: [{ key: "name", label: "Verificação", type: "text", required: true }],
        defaults: [
          { name: "Robôs nas posições marcadas" },
          { name: "Ocupação do espaço" },
          { name: "Sem interferência com o cenário" },
          { name: "Deslocamentos sem dificuldade" },
          { name: "Elementos visíveis para a banca" },
        ],
      },
    ],
    recordFields: [{ key: "colisoes", label: "Colisões", type: "counter" }],
    askOutcome: false,
    askInterventions: true,
    failureTypes: FAILURES,
    successCriteria: "Todas as verificações ok, sem colisões nem intervenções.",
    structure: { items: { list: "verificacoes", mode: "checklist" } },
    breakdownBy: { list: "verificacoes", label: "Por verificação" },
    metrics: [
      itemsDone("Verificações ok"),
      valueMetric("colisoes", "Colisões por ensaio", { direction: "minimize" }),
      interventions(),
    ],
    features: ["stage-import"],
    view: { primaryMetric: "items_done", areas: AREAS, attemptLabel: "Registrar validação" },
  },
];
