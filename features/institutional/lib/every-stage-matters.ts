/**
 * Every Stage Matters — conteúdo da página /every-stage-matters.
 *
 * Só dados: manifesto, princípios, as oito etapas da metodologia e as
 * vertentes do ecossistema. A apresentação fica em
 * `features/institutional/components/every-stage-matters/`.
 *
 * Links: só rotas que existem no app (ver `features/leagues/shared/lib/routes.ts`)
 * ou endereços externos já usados no rodapé. O teste de rotas acusa `href`
 * interno que não leva a uma página.
 */
import {
  BookOpen,
  Compass,
  FlaskConical,
  HeartHandshake,
  Lightbulb,
  LineChart,
  ListChecks,
  RotateCcw,
  Route,
  Share2,
  Sparkles,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/components/stage";

/* ============================================================ MANIFESTO */

export const HERO_TEXT =
  "Cada ideia, cada tentativa, cada erro, cada descoberta. Porque a robótica não acontece apenas no momento em que o robô entra na arena. Ela acontece em cada etapa do caminho até lá.";

/**
 * Parágrafos do manifesto. Trechos entre `**` recebem destaque visual
 * (o leitor de tela lê o texto corrido, sem marcação extra).
 */
export const MANIFESTO: string[] = [
  "Acreditamos que a robótica **não começa na arena** e **não termina na premiação**.",
  "Ela acontece quando alguém **faz uma pergunta**, quando uma ideia **ganha forma**, quando um teste **dá errado**, quando uma equipe **compartilha conhecimento** e quando alguém **decide tentar novamente**.",
  "Acreditamos na tecnologia que **aproxima**, no conhecimento que **circula** e na inovação que **nasce da colaboração**.",
  "Criamos o RoboStage para que **todas essas etapas** tenham seu próprio espaço. Independentemente da modalidade, da experiência ou dos recursos de uma equipe.",
  "Porque **nenhuma conquista acontece sozinha**.",
];

export const MANIFESTO_SIGNATURE = "Cada etapa importa.";

/* =========================================================== PRINCÍPIOS */

export type Belief = {
  number: string;
  title: string;
  text: string;
  icon: LucideIcon;
  colorToken: Tone;
};

export const BELIEFS: Belief[] = [
  {
    number: "01",
    title: "Processo antes do resultado.",
    text: "O troféu dura uma noite. O que a equipe aprende no caminho segue com ela para as próximas temporadas.",
    icon: Route,
    colorToken: "primary",
  },
  {
    number: "02",
    title: "Errar também é evoluir.",
    text: "Um teste que falha é um dado novo. Cada erro registrado deixa o próximo acerto mais perto.",
    icon: RotateCcw,
    colorToken: "secondary",
  },
  {
    number: "03",
    title: "Ninguém evolui sozinho.",
    text: "Estudantes, técnicos, voluntários, juízes e famílias. A robótica é feita de muitas mãos.",
    icon: Users,
    colorToken: "accent",
  },
  {
    number: "04",
    title: "Conhecimento sem barreiras.",
    text: "Gratuito, aberto e em português. Aprender robótica não deveria depender dos recursos de quem aprende.",
    icon: BookOpen,
    colorToken: "primary",
  },
  {
    number: "05",
    title: "Autonomia para criar.",
    text: "As ferramentas apoiam as decisões da equipe, sem tomar o lugar dela. Quem cria são vocês.",
    icon: Lightbulb,
    colorToken: "secondary",
  },
  {
    number: "06",
    title: "Da comunidade, para a comunidade.",
    text: "O RoboStage nasceu dentro de uma equipe e cresce ouvindo quem compete, ensina e organiza.",
    icon: HeartHandshake,
    colorToken: "accent",
  },
];

/* ========================================================== METODOLOGIA */

export type StageId =
  | "discover"
  | "frame"
  | "build"
  | "experiment"
  | "understand"
  | "prepare"
  | "shine"
  | "share";

export type StageTool = {
  name: string;
  href: string;
  /** Para que serve nesta etapa (uma linha). */
  note: string;
};

export type MethodologyStage = {
  id: StageId;
  number: string;
  /** Nome oficial, em inglês. */
  name: string;
  /** Tradução oficial. */
  translation: string;
  /** Objetivo, como na tabela oficial. */
  goal: string;
  guidingQuestion: string;
  description: string;
  icon: LucideIcon;
  /** Exemplos de aplicação. */
  activities: string[];
  tools: StageTool[];
  colorToken: Tone;
};

const TOOLS = {
  docs: { name: "Documentos oficiais", href: "/fll/docs" },
  recall: { name: "Recall", href: "/fll/recall" },
  news: { name: "Notícias", href: "/news" },
  quickbrick: { name: "QuickBrick Studio", href: "/fll/quickbrick" },
  swot: { name: "Matriz SWOT", href: "/fll/quickbrick/matriz-swot" },
  risk: { name: "Matriz de risco", href: "/fll/quickbrick/matriz-de-risco" },
  engrena: { name: "Engrena", href: "/engrena" },
  labtest: { name: "LabTest", href: "/labtest" },
  score: { name: "Pontuadores", href: "/fll/score" },
  timers: { name: "Timers", href: "/fll/timers" },
  anatix: { name: "Anatix", href: "/anatix" },
  scout: { name: "QuickScout", href: "/ftc/scouting" },
  partiuMesa: { name: "Partiu Mesa!", href: "/fll/partiu-mesa" },
  rubric: { name: "Rubricas", href: "/fll/rubric" },
  showlive: { name: "ShowLive", href: "/showlive" },
  necta: { name: "NECTA", href: "https://necta.robostage.com.br" },
} as const;

type ToolKey = keyof typeof TOOLS;
const tool = (key: ToolKey, note: string): StageTool => ({ ...TOOLS[key], note });

export const STAGES: MethodologyStage[] = [
  {
    id: "discover",
    number: "01",
    name: "Discover",
    translation: "Descobrir",
    goal: "Investigar desafios e oportunidades",
    guidingQuestion: "O que ainda não sabemos?",
    description:
      "Toda jornada começa com curiosidade. Ler o desafio, observar o mundo, conversar com quem vive o problema e perceber oportunidades que ninguém apontou ainda.",
    icon: Compass,
    activities: [
      "Ler as regras e o tema da temporada com calma",
      "Conversar com especialistas e com quem vive o problema",
      "Anotar perguntas antes de correr atrás das respostas",
    ],
    tools: [
      tool("docs", "regras, manuais e atualizações em um só lugar"),
      tool("recall", "flashcards para fixar conceitos e regras"),
      tool("news", "o que está acontecendo na comunidade"),
    ],
    colorToken: "primary",
  },
  {
    id: "frame",
    number: "02",
    name: "Frame",
    translation: "Formular",
    goal: "Estruturar problemas, ideias e estratégias",
    guidingQuestion: "Qual problema vamos resolver, e por onde começamos?",
    description:
      "Transformar descobertas soltas em um problema claro. Comparar caminhos, pesar riscos e escolher uma estratégia que a equipe consiga explicar.",
    icon: Lightbulb,
    activities: [
      "Escrever o problema em uma frase que todos entendam",
      "Mapear forças, fraquezas, riscos e prioridades",
      "Escolher as missões ou ideias que valem o esforço",
    ],
    tools: [
      tool("swot", "forças, fraquezas, oportunidades e ameaças"),
      tool("risk", "o que pode dar errado, e quanto isso pesa"),
      tool("engrena", "ideias e decisões registradas com a equipe"),
    ],
    colorToken: "secondary",
  },
  {
    id: "build",
    number: "03",
    name: "Build",
    translation: "Construir",
    goal: "Transformar ideias em soluções",
    guidingQuestion: "Como essa ideia vira algo real?",
    description:
      "Hora de colocar a mão na massa: montar, programar, prototipar. A primeira versão não precisa ser perfeita. Precisa existir para poder melhorar.",
    icon: Wrench,
    activities: [
      "Prototipar rápido, com o que estiver à mão",
      "Dividir tarefas e acompanhar quem faz o quê",
      "Planejar trajetos e saídas antes de programar",
    ],
    tools: [
      tool("quickbrick", "estratégia de mesa, trajetos e simuladores"),
      tool("engrena", "tarefas, documentos e agenda conectados"),
    ],
    colorToken: "accent",
  },
  {
    id: "experiment",
    number: "04",
    name: "Experiment",
    translation: "Experimentar",
    goal: "Testar e validar hipóteses",
    guidingQuestion: "O que acontece quando testamos?",
    description:
      "Cada teste é uma pergunta feita ao robô. Mudar uma variável por vez, repetir, anotar. Quando algo dá errado, a equipe ganha informação.",
    icon: FlaskConical,
    activities: [
      "Rodar a mesma saída várias vezes e registrar",
      "Testar uma mudança de cada vez",
      "Simular o tempo real de uma partida",
    ],
    tools: [
      tool("labtest", "runs, falhas e resultados registrados"),
      tool("score", "a pontuação de cada tentativa"),
      tool("timers", "o relógio da competição no treino"),
    ],
    colorToken: "primary",
  },
  {
    id: "understand",
    number: "05",
    name: "Understand",
    translation: "Compreender",
    goal: "Interpretar dados e resultados",
    guidingQuestion: "O que os dados estão nos dizendo?",
    description:
      "Olhar para os resultados com honestidade. Encontrar padrões, entender por que algo funcionou e decidir o que muda a partir disso.",
    icon: LineChart,
    activities: [
      "Comparar resultados antes e depois de uma mudança",
      "Ler os sensores do robô enquanto ele roda",
      "Conversar sobre o porquê, não só sobre o quanto",
    ],
    tools: [
      tool("anatix", "o robô transmite, o RoboStage traduz"),
      tool("labtest", "gráficos e comparações entre execuções"),
      tool("scout", "dados de equipes e partidas da FTC"),
    ],
    colorToken: "secondary",
  },
  {
    id: "prepare",
    number: "06",
    name: "Prepare",
    translation: "Preparar",
    goal: "Organizar e aprimorar estratégias",
    guidingQuestion: "O que precisa estar pronto antes do grande dia?",
    description:
      "Ajustar detalhes, ensaiar apresentações, organizar a mesa e a agenda. Preparar também é cuidar da equipe para chegar inteira à competição.",
    icon: ListChecks,
    activities: [
      "Ensaiar a apresentação e as perguntas da avaliação",
      "Montar o roteiro de saídas e o checklist da mesa",
      "Organizar o cronograma até o evento",
    ],
    tools: [
      tool("rubric", "autoavaliação com as rubricas oficiais"),
      tool("partiuMesa", "o roteiro da mesa no dia da competição"),
      tool("timers", "ensaios cronometrados"),
    ],
    colorToken: "accent",
  },
  {
    id: "shine",
    number: "07",
    name: "Shine",
    translation: "Brilhar",
    goal: "Participar, apresentar e celebrar",
    guidingQuestion: "Como mostramos o que construímos?",
    description:
      "O momento de subir ao palco. Competir, apresentar e celebrar cada passo, não só o resultado final. Brilhar também é torcer pelas outras equipes.",
    icon: Sparkles,
    activities: [
      "Participar de microeventos e torneios",
      "Apresentar o projeto para banca, público e famílias",
      "Celebrar o que deu certo e o que foi aprendido",
    ],
    tools: [
      tool("showlive", "microeventos com placar e transmissão"),
      tool("rubric", "o olhar da avaliação, do lado da equipe"),
    ],
    colorToken: "primary",
  },
  {
    id: "share",
    number: "08",
    name: "Share",
    translation: "Compartilhar",
    goal: "Preservar e compartilhar conhecimento",
    guidingQuestion: "O que aprendemos pode ajudar outra equipe?",
    description:
      "Documentar, ensinar e passar adiante. O conhecimento que circula fortalece a comunidade e se torna o ponto de partida de uma nova descoberta.",
    icon: Share2,
    activities: [
      "Registrar decisões e aprendizados da temporada",
      "Deixar um legado para quem entra na equipe",
      "Trocar experiências com outras equipes",
    ],
    tools: [
      tool("necta", "a rede onde a comunidade se conecta"),
      tool("engrena", "documentos e memória da equipe"),
    ],
    colorToken: "secondary",
  },
];

export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s])) as Record<StageId, MethodologyStage>;

/* ========================================================== ECOSSISTEMA */

export type EcosystemBrand = {
  id: string;
  /** Nome da vertente (QUICK, NECTA…). */
  name: string;
  /** Trecho do nome que recebe a cor da marca, quando houver. */
  wordmark: { before?: string; mark: string; after?: string };
  tagline: string;
  /** O papel da vertente na jornada (não é descrição de produto). */
  purpose: string;
  stages: StageId[];
  href: string;
  colorToken: Tone;
};

export const ECOSYSTEM: EcosystemBrand[] = [
  {
    id: "quick",
    name: "QUICK",
    wordmark: { mark: "QUICK" },
    tagline: "Think Quick. Just Click.",
    purpose:
      "Ferramentas rápidas para pensar a estratégia, entender a regra e decidir sem perder tempo: QuickBrick, QuickScout e QuickDoc.",
    stages: ["discover", "frame", "build", "understand"],
    href: "/fll/quickbrick",
    colorToken: "primary",
  },
  {
    id: "engrena",
    name: "Engrena",
    wordmark: { mark: "Engrena" },
    tagline: "Ninguém gira sozinho.",
    purpose:
      "Onde as ideias, as tarefas, os documentos e a agenda da equipe se encaixam. É a memória que conecta todas as etapas.",
    stages: ["frame", "build", "prepare", "share"],
    href: "/engrena",
    colorToken: "accent",
  },
  {
    id: "labtest",
    name: "LabTest",
    wordmark: { before: "Lab", mark: "Test" },
    tagline: "Deu errado? Deu dado!",
    purpose:
      "Transforma cada tentativa em informação. Erro registrado deixa de ser frustração e vira o próximo passo.",
    stages: ["experiment", "understand"],
    href: "/labtest",
    colorToken: "secondary",
  },
  {
    id: "anatix",
    name: "Anatix",
    wordmark: { mark: "Anatix" },
    tagline: "Seu robô fala. Anatix traduz.",
    purpose:
      "Dá voz aos sensores e motores enquanto o robô roda, para a equipe entender o que acontece por dentro.",
    stages: ["experiment", "understand"],
    href: "/anatix",
    colorToken: "secondary",
  },
  {
    id: "showlive",
    name: "ShowLive",
    wordmark: { before: "Show", mark: "Live" },
    tagline: "O palco é de vocês.",
    purpose:
      "Microeventos, placar e transmissão para que toda equipe tenha um palco, mesmo longe dos grandes torneios.",
    stages: ["shine", "share"],
    href: "/showlive",
    colorToken: "primary",
  },
  {
    id: "necta",
    name: "NECTA",
    wordmark: { mark: "NECTA" },
    tagline: "Quem cria, coNECTA.",
    purpose:
      "A rede da comunidade. O que uma equipe compartilha vira a descoberta de outra, e o ciclo recomeça.",
    stages: ["share", "discover"],
    href: "https://necta.robostage.com.br",
    colorToken: "accent",
  },
];

export const ECOSYSTEM_MESSAGE =
  "Você não precisa utilizar todas as ferramentas. Não precisa seguir todas as etapas na mesma ordem. O RoboStage se adapta à sua jornada, e não o contrário.";

/* ============================================================ FECHAMENTO */

export const CLOSING_TEXT =
  "Não importa onde sua equipe começou, quantas vezes precisou recomeçar ou qual será seu próximo desafio. Cada etapa faz parte de uma história que merece ser construída, vivida e compartilhada.";

export const INSTITUTIONAL_SIGNATURE = "O palco onde a robótica acontece.";

/** Âncoras da página (navegação interna). */
export const ESM_ANCHORS = [
  { id: "manifesto", label: "Manifesto" },
  { id: "acreditamos", label: "No que acreditamos" },
  { id: "metodologia", label: "Metodologia" },
  { id: "ecossistema", label: "Ecossistema" },
  { id: "proximo-palco", label: "Próximo palco" },
] as const;
