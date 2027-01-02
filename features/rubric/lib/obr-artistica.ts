/**
 * Rubrica de preparação para a Entrevista da OBR — Robótica Artística.
 *
 * NÃO é a Folha de Pontuação oficial (essa está na Central da Artística, em
 * features/leagues/obr/artistica/lib/sheets.ts, com os máximos e pesos de 2026).
 * Os critérios daqui foram organizados pelo RoboStage a partir do "Manual de Regras e Instruções — Etapa Nacional —
 * Robótica Artística" (v1.1, set/2026), para que as equipes ensaiem a
 * entrevista. O manual não traz perguntas padronizadas.
 */
import type { LevelKey, RubricCategory, RubricCriterion } from "./fll";

export type { LevelKey, RubricCategory } from "./fll";

export const MANUAL_REF = "Manual de Regras · Etapa Nacional · Robótica Artística · v1.1 (set/2026)";

/** Fatos da entrevista segundo o manual. */
export const INTERVIEW_FACTS = {
  /** Estadual; na Nacional são 25. */
  minutes: 10,
  /** Ficha de 2026: até 100 pontos, com peso de 30% na Nacional. */
  maxPoints: 100,
  weightPct: 30,
  judges: "2+",
  features: 4,
} as const;

export const LEVEL_LABELS: Record<LevelKey, string> = {
  1: "Iniciando",
  2: "Em desenvolvimento",
  3: "Preparado",
  4: "Destaque",
};

export const LEVEL_FOUR_TEXT = "Vai além do esperado — anote a evidência que vão mostrar.";
export const LEVEL_FOUR_PLACEHOLDER = "Qual evidência vamos mostrar aos juízes? (200 caracteres)";

/* --------------------------------------------------------------- recursos */

export type FeatureId =
  | "locomocao"
  | "obstaculos"
  | "interacao"
  | "manipulacao"
  | "reconhecimento"
  | "localizacao"
  | "cooperacao"
  | "outro";

export interface Feature {
  id: FeatureId;
  name: string;
  short: string;
  /** Pergunta-guia mostrada no critério. */
  question: string;
  /** Lembrete tirado das regras do manual. */
  ruleNote?: string;
}

/**
 * Recurso é uma ação do robô que dá para ver, não um sensor (Estadual p. 22 e
 * 23; Nacional p. 23). O manual dá exemplos e não limita: por isso o "outro".
 */
export const FEATURES: Feature[] = [
  {
    id: "locomocao",
    name: "Mover-se com precisão",
    short: "LOC",
    question:
      "Como o robô se desloca pelo palco e mantém a trajetória mesmo com juntas e irregularidades no piso?",
  },
  {
    id: "obstaculos",
    name: "Evitar colisões",
    short: "OBS",
    question: "Quais sensores percebem os obstáculos e como o programa decide desviar, parar ou reagir?",
  },
  {
    id: "interacao",
    name: "Seguir gestos ou movimentos",
    short: "INT",
    question:
      "Como o robô percebe pessoas ou o cenário (gestos, som, proximidade, sensores) e muda o próprio comportamento?",
    ruleNote:
      "Pelo manual, acionar a continuidade da apresentação tocando em sensores não é recompensado; cenário estático não conta como interativo.",
  },
  {
    id: "manipulacao",
    name: "Pegar e mover objetos",
    short: "MAN",
    question: "Que mecanismo pega ou agarra os objetos e como vocês controlam força, posição e precisão?",
  },
  {
    id: "reconhecimento",
    name: "Reconhecer imagens ou voz",
    short: "REC",
    question:
      "Como o robô reconhece imagem ou som e como vocês calibram para a iluminação e o ruído do local?",
  },
  {
    id: "localizacao",
    name: "Saber onde está no palco",
    short: "LMA",
    question: "Como o robô sabe onde está no palco e como lida com erros acumulados ou leituras ruins?",
    ruleNote:
      "Marcadores de posição precisam ficar dentro do palco, e estruturas metálicas do local podem afetar os sensores.",
  },
  {
    id: "cooperacao",
    name: "Agir em conjunto com outro robô",
    short: "COO",
    question: "Como os robôs se avisam e se ajudam em cena, e o que acontece se a comunicação falhar?",
  },
  {
    id: "outro",
    name: "Outro, criado pela equipe",
    short: "OUT",
    question: "Que ação do robô o público vê, e o que torna isso possível?",
  },
];

export const FEATURE_COUNT = 4;

/** Critério de um recurso escolhido: o mesmo trio de indicadores para todos. */
export function featureCriterion(feature: Feature): RubricCriterion {
  const id = `rc-${feature.id}`;
  return {
    id,
    code: feature.name,
    title: feature.name,
    question: feature.question,
    indicators: [
      {
        id: `${id}-funcionamento`,
        gear: false,
        descriptions: [
          "Descrevem o recurso de forma genérica, sem dizer quais sensores, mecanismos ou algoritmos usam.",
          "Explicam as peças principais, mas deixam lacunas sobre como o programa decide o que fazer.",
          "Explicam sensores, mecanismos e a lógica do programa, mostrando no robô e no código.",
        ],
      },
      {
        id: `${id}-justificativa`,
        gear: false,
        descriptions: [
          "Não sabem dizer por que escolheram este recurso.",
          "Justificam a escolha, mas o recurso pouco muda a apresentação.",
          "Mostram por que o escolheram e o valor que ele agrega à apresentação no palco.",
        ],
      },
      {
        id: `${id}-integracao`,
        gear: false,
        descriptions: [
          "O recurso aparece isolado do resto da apresentação.",
          "Ligam o recurso a uma cena, mas não aos outros recursos.",
          "Mostram como o recurso se integra aos outros e contribui para a apresentação.",
        ],
      },
    ],
  };
}

export const FEATURE_INDICATOR_LABELS = ["Funcionamento", "Justificativa", "Integração"] as const;

export const FEATURES_CATEGORY = {
  id: "recursos",
  code: "RC",
  name: "Recursos escolhidos",
  instructions:
    "O manual pede que os quatro recursos sejam destacados aos juízes na entrevista e diz que é muito importante mostrar a integração deles e como contribuem para a apresentação no palco. Cada recurso tem três linhas: funcionamento, justificativa e integração.",
} as const;

export function buildFeaturesCategory(selected: FeatureId[]): RubricCategory {
  return {
    ...FEATURES_CATEGORY,
    criteria: FEATURES.filter((f) => selected.includes(f.id)).map(featureCriterion),
  };
}

/* ------------------------------------------------------ categorias fixas */

export const FIXED_CATEGORIES: RubricCategory[] = [
  {
    id: "sistemas",
    code: "ST",
    name: "Sistemas e construção",
    instructions:
      "Na entrevista, todos os robôs e programações são julgados. Tenham os robôs físicos, as estruturas do palco e os programas à mão para mostrar enquanto explicam.",
    criteria: [
      {
        id: "st-construcao",
        code: "Construção",
        title: "Construção e design",
        question:
          "Os robôs foram projetados pela equipe (não montados a partir de instruções de kit comercial) e a equipe explica as escolhas mecânicas?",
        indicators: [
          {
            id: "st-construcao-1",
            gear: false,
            descriptions: [
              "Robô próximo de um modelo de kit, sem explicação das escolhas.",
              "Partes próprias, mas explicam só algumas escolhas de estrutura.",
              "Projeto próprio; explicam estrutura, tamanho, peso e como o robô é carregado e montado no palco.",
            ],
          },
        ],
      },
      {
        id: "st-programacao",
        code: "Programação e autonomia",
        title: "Programação e autonomia",
        question:
          "Os robôs atuam de forma autônoma e usam interação inteligente para mudar o comportamento durante a apresentação?",
        indicators: [
          {
            id: "st-programacao-autonomia",
            gear: false,
            descriptions: [
              "Dependem de acionamento humano durante a apresentação.",
              "Autônomos, mas seguem uma sequência fixa (por tempo).",
              "Autônomos e usam sensores para alterar o comportamento conforme o ambiente.",
            ],
          },
          {
            id: "st-programacao-codigo",
            gear: false,
            descriptions: [
              "Código difícil de abrir ou explicar.",
              "Mostram o código, mas explicam só algumas partes.",
              "Navegam no código e explicam a lógica, a organização e as decisões tomadas.",
            ],
          },
        ],
      },
      {
        id: "st-comunicacao",
        code: "Comunicação",
        title: "Comunicação entre robôs",
        question:
          "Como os robôs se comunicam ou se sincronizam, e o que acontece se a comunicação falhar no palco?",
        indicators: [
          {
            id: "st-comunicacao-1",
            gear: false,
            descriptions: [
              "Não sabem explicar como os robôs se sincronizam.",
              "Usam comunicação ou sincronização, mas a explicação é parcial.",
              "Explicam o protocolo (IR, Bluetooth, ZigBee…), por que não usam Wi-Fi e o plano para falhas.",
            ],
          },
        ],
      },
      {
        id: "st-seguranca",
        code: "Segurança e energia",
        title: "Segurança e energia",
        question: "Que cuidados a equipe tomou com baterias, cabos, parada de emergência e riscos mecânicos?",
        indicators: [
          {
            id: "st-seguranca-1",
            gear: false,
            descriptions: [
              "Não pensaram nos riscos de energia e mecânicos.",
              "Citam alguns cuidados, sem detalhar.",
              "Explicam baterias (sem chumbo-ácido), transporte seguro, cabeamento, parada de emergência e pontos de esmagamento ou bordas.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "desenvolvimento",
    code: "DI",
    name: "Desenvolvimento e inovação",
    instructions:
      "O manual diz que a inovação aparece com evidências claras de testes, pesquisa e desenvolvimento, e pede que componentes de competições anteriores sejam informados aos juízes com documentação das mudanças.",
    criteria: [
      {
        id: "di-testes",
        code: "Pesquisa e testes",
        title: "Pesquisa e testes",
        question: "A equipe tem evidências de pesquisa, testes e versões do projeto?",
        indicators: [
          {
            id: "di-testes-1",
            gear: false,
            descriptions: [
              "Poucas evidências de testes ou pesquisa.",
              "Fizeram testes, mas sem registro organizado.",
              "Mostram registros de testes, pesquisas e versões (fotos, tabelas, gráficos, histórico).",
            ],
          },
        ],
      },
      {
        id: "di-problemas",
        code: "Resolução de problemas",
        title: "Resolução de problemas",
        question: "A equipe conta os problemas que enfrentou e como chegou às soluções?",
        indicators: [
          {
            id: "di-problemas-1",
            gear: false,
            descriptions: [
              "Não citam problemas enfrentados.",
              "Citam problemas, mas explicam pouco a solução.",
              "Contam problemas reais, como investigaram as causas e por que a solução funcionou.",
            ],
          },
        ],
      },
      {
        id: "di-inovacao",
        code: "Inovação e originalidade",
        title: "Inovação e originalidade",
        question:
          "O projeto usa tecnologia inovadora, ou tecnologia conhecida de um jeito diferente, para agregar valor à apresentação?",
        indicators: [
          {
            id: "di-inovacao-1",
            gear: false,
            descriptions: [
              "Tecnologia e uso comuns, sem diferencial.",
              "Algum elemento novo, pouco explorado.",
              "Uso inovador com evidências, que poderia inspirar outras equipes.",
            ],
          },
        ],
      },
      {
        id: "di-evolucao",
        code: "Evolução",
        title: "Evolução de edições anteriores",
        question:
          "Se algum componente já foi apresentado em competições anteriores, a equipe informa e mostra o que mudou? (Se tudo é novo, sabem dizer isso com clareza?)",
        indicators: [
          {
            id: "di-evolucao-1",
            gear: false,
            descriptions: [
              "Não informam o que foi reaproveitado.",
              "Informam o reaproveitamento, sem detalhar as mudanças.",
              "Informam o que veio de antes e mostram mudanças substanciais com documentação.",
            ],
          },
        ],
      },
      {
        id: "di-documentacao",
        code: "Documentação",
        title: "Documentação",
        question:
          "Programas, projetos CAD/CAM, projetos de PCB, pôster e diagramas estão em um formato fácil de mostrar?",
        indicators: [
          {
            id: "di-documentacao-1",
            gear: false,
            descriptions: [
              "Material espalhado ou ausente.",
              "Parte do material pronta para mostrar.",
              "Tudo organizado e acessível em segundos (notebook, impresso ou QR code).",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "equipe",
    code: "EQ",
    name: "Equipe e comunicação",
    instructions:
      "Pelo manual, cada membro deve estar preparado para responder sobre a própria participação no projeto, na construção e na programação. Adultos não podem programar nem construir os robôs.",
    criteria: [
      {
        id: "eq-participacao",
        code: "Participação",
        title: "Participação de todos",
        question: "Cada membro responde com segurança sobre a parte técnica em que trabalhou?",
        indicators: [
          {
            id: "eq-participacao-1",
            gear: false,
            descriptions: [
              "Um membro responde quase tudo.",
              "Parte da equipe responde.",
              "Cada membro explica a própria parte e completa a fala dos colegas.",
            ],
          },
        ],
      },
      {
        id: "eq-autoria",
        code: "Autoria",
        title: "Autoria dos estudantes",
        question: "Fica claro que robôs e programas foram feitos pelos estudantes?",
        indicators: [
          {
            id: "eq-autoria-1",
            gear: false,
            descriptions: [
              "Têm dificuldade de explicar partes do próprio trabalho.",
              "Explicam a maior parte, com algumas dúvidas.",
              "Explicam tudo e contam como chegaram à ideia e às decisões.",
            ],
          },
        ],
      },
      {
        id: "eq-palco",
        code: "Ligação com o palco",
        title: "Ligação com o palco",
        question: "A equipe liga cada sistema técnico ao que o público verá na apresentação?",
        indicators: [
          {
            id: "eq-palco-1",
            gear: false,
            descriptions: [
              "Falam da técnica sem ligar à apresentação.",
              "Ligam alguns sistemas às cenas.",
              "Explicam como cada sistema aparece no palco e por que importa para a história.",
            ],
          },
        ],
      },
      {
        id: "eq-tempo",
        code: "Clareza e tempo",
        title: "Clareza e tempo",
        question: "A explicação é objetiva e cabe no tempo da entrevista, deixando espaço para perguntas?",
        indicators: [
          {
            id: "eq-tempo-1",
            gear: false,
            descriptions: [
              "Explicação desorganizada, estoura o tempo.",
              "Organizada, mas longa; sobra pouco tempo para perguntas.",
              "Objetiva, com roteiro, e deixa tempo para as perguntas dos juízes.",
            ],
          },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------- classificação */

export const READINESS_THRESHOLDS: {
  min: number;
  label: string;
  hint: string;
  tone: "error" | "warning" | "info" | "success";
}[] = [
  { min: 0, label: "Iniciando", hint: "Priorizem explicar os quatro recursos e organizar o material para mostrar.", tone: "error" },
  { min: 1.75, label: "Em desenvolvimento", hint: "A base está lá; ensaiem as respostas e juntem evidências de testes.", tone: "warning" },
  { min: 2.5, label: "Preparado", hint: "Boa preparação. Ensaiem com o tempo correndo e perguntas de surpresa.", tone: "info" },
  { min: 3.25, label: "Destaque", hint: "Equipe pronta para conversar com os juízes com segurança e evidências.", tone: "success" },
];

/* ---------------------------------------------------------- preparação */

export interface ChecklistItem {
  id: string;
  label: string;
  hint?: string;
}

/** O que o manual pede para levar à entrevista. */
export const BRING_LIST: ChecklistItem[] = [
  { id: "robos", label: "Todos os robôs físicos", hint: "Os robôs que vão ao palco, sem exceção." },
  { id: "estruturas", label: "Estruturas usadas no palco", hint: "Cenário interativo, marcadores, suportes." },
  { id: "programas", label: "Programas", hint: "Código aberto e pronto para navegar." },
  { id: "cad", label: "Projetos CAD/CAM", hint: "Se houver." },
  { id: "pcb", label: "Projetos de PCB", hint: "Se houver." },
  { id: "poster", label: "Pôster de Descrição Técnica", hint: "Impresso, 120 × 90 cm em retrato, ou digital." },
  { id: "diagramas", label: "Diagramas dos sistemas", hint: "Ligações, fluxos, comunicação." },
  { id: "evidencias", label: "Evidências de testes e de mudanças", hint: "Inclui o que mudou em componentes de edições anteriores." },
];

export interface PracticeQuestion {
  id: string;
  text: string;
}

/** Perguntas de ensaio (exemplos — no dia, os juízes perguntam livremente). */
export const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  { id: "q-recursos", text: "Por que vocês escolheram esses quatro recursos?" },
  { id: "q-codigo", text: "Mostrem no código onde o robô decide o que fazer a partir de um sensor." },
  { id: "q-falha", text: "O que acontece se a comunicação entre os robôs falhar no palco?" },
  { id: "q-problema", text: "Qual foi o maior problema técnico e como vocês resolveram?" },
  { id: "q-calibracao", text: "Como vocês calibram os sensores para a iluminação e o piso do local?" },
  { id: "q-novo", text: "O que é novo neste projeto? Algo veio de uma competição anterior?" },
  { id: "q-quem", text: "Quem fez cada parte? Cada um pode explicar a sua?" },
  { id: "q-seguranca", text: "Como vocês garantem a segurança com baterias, cabos e partes móveis?" },
];
