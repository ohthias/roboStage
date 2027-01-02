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
  CalendarCheck,
  ClipboardPen,
  Compass,
  GraduationCap,
  Megaphone,
  MessageCircleQuestion,
  NotebookPen,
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
import type { Tone } from "@robostage/stageui";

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

/* ================================================ MANIFESTO, POR EXTENSO */

/**
 * Leitura do manifesto, frase por frase (mesma ordem de `MANIFESTO`).
 * `meaning`: o que a frase quer dizer. `practice`: o que muda no dia a dia
 * de uma equipe, com ou sem o RoboStage.
 */
export type ManifestoReading = { line: string; meaning: string; practice: string };

export const MANIFESTO_READING: ManifestoReading[] = [
  {
    line: "A robótica não começa na arena e não termina na premiação.",
    meaning:
      "O dia do torneio é a parte mais visível da temporada, mas é a menor. A maior parte do que uma equipe vive acontece antes, em reuniões, testes e conversas, e continua depois, no que ela leva para a próxima temporada.",
    practice:
      "Dê nome e data às etapas que ninguém vê: a primeira reunião, o primeiro protótipo, o dia em que o robô fez a missão pela primeira vez. O que tem data pode ser lembrado e celebrado.",
  },
  {
    line: "Ela acontece quando alguém faz uma pergunta, quando uma ideia ganha forma, quando um teste dá errado…",
    meaning:
      "Perguntar, formular, construir, errar, compartilhar e tentar de novo são o próprio trabalho, não interrupções dele. A metodologia nasceu dessa frase: cada verbo virou uma etapa.",
    practice:
      "Quando um teste falhar, antes de consertar, pergunte “o que esse erro nos ensinou?” e anote a resposta em uma linha. Erro sem registro se repete; erro registrado vira dado.",
  },
  {
    line: "Acreditamos na tecnologia que aproxima, no conhecimento que circula e na inovação que nasce da colaboração.",
    meaning:
      "Ferramenta boa é a que junta pessoas, e não a que só impressiona. Conhecimento guardado em uma pessoa só vai embora quando ela sai da equipe.",
    practice:
      "Toda decisão importante fica escrita em um lugar que a equipe inteira acessa. Quem entrou ontem deve conseguir entender por que o robô é do jeito que é.",
  },
  {
    line: "Criamos o RoboStage para que todas essas etapas tenham seu próprio espaço, independentemente da modalidade, da experiência ou dos recursos.",
    meaning:
      "As etapas valem para FLL, OBR, FTC ou qualquer outra competição, para a equipe estreante e para a veterana, com kit novo ou emprestado. A plataforma é um apoio, não um pré-requisito.",
    practice:
      "Comece pelo que a equipe já tem: um caderno, um quadro, um cronômetro de celular. Se e quando fizer sentido, as ferramentas do RoboStage ocupam o lugar do papel.",
  },
  {
    line: "Nenhuma conquista acontece sozinha.",
    meaning:
      "Por trás de cada robô há estudantes, técnicos, famílias, voluntários, juízes e outras equipes que compartilharam o que sabiam. Reconhecer isso é parte do resultado.",
    practice:
      "No fim de cada ciclo, escolha um aprendizado para passar adiante: para quem entra na equipe, para outra equipe ou para a comunidade.",
  },
];

/** O que o manifesto não é (para não virar regra, nem cobrança). */
export const MANIFESTO_IS_NOT: { title: string; text: string }[] = [
  {
    title: "Não é um checklist.",
    text: "Ninguém precisa “cumprir” as oito etapas. Elas descrevem o que já acontece; dar nome ajuda a enxergar.",
  },
  {
    title: "Não é uma ordem fixa.",
    text: "Dá para voltar, pular e repetir. Experimentar antes de formular é comum, e tudo bem.",
  },
  {
    title: "Não exige a plataforma.",
    text: "Papel, quadro e conversa bastam. O RoboStage existe para facilitar, nunca para condicionar.",
  },
  {
    title: "Não mede quem é melhor.",
    text: "Não existe nota de “quão Every Stage Matters” uma equipe é. O manifesto é para a equipe se olhar, não para ser comparada.",
  },
];

/* ============================================================ COMO USAR */

/**
 * Rituais curtos que levam o manifesto para a rotina. Cada um tem duas
 * versões equivalentes: no papel e no RoboStage. Links só para páginas
 * públicas que existem.
 */
export type Ritual = {
  id: string;
  title: string;
  /** Quando fazer e quanto tempo leva. */
  when: string;
  why: string;
  icon: LucideIcon;
  colorToken: Tone;
  stages: StageId[];
  offline: { steps: string[]; materials: string };
  platform: { steps: string[]; tools: { name: string; href: string }[] };
};

export const RITUALS: Ritual[] = [
  {
    id: "pergunta",
    title: "A pergunta da etapa",
    when: "No começo de cada encontro · 2 min",
    why: "Diz para todo mundo em que momento a equipe está, e o que importa hoje.",
    icon: MessageCircleQuestion,
    colorToken: "primary",
    stages: ["discover", "frame", "build", "experiment", "understand", "prepare", "shine", "share"],
    offline: {
      steps: [
        "Escolham juntos em qual etapa a equipe está.",
        "Leiam em voz alta a pergunta-guia dela (está no cartão da etapa).",
        "Cada pessoa responde em uma frase. Anotem as respostas no quadro.",
      ],
      materials: "Os cartões das etapas (para imprimir no fim desta página) e um quadro.",
    },
    platform: {
      steps: [
        "Abram a etapa no ciclo desta página e leiam a pergunta-guia.",
        "Registrem as respostas como uma nota ou ideia no Engrena.",
      ],
      tools: [{ name: "Engrena", href: "/engrena" }],
    },
  },
  {
    id: "registro",
    title: "O registro de três linhas",
    when: "Depois de cada teste · 1 min",
    why: "Transforma tentativa em dado. Em uma temporada, viram centenas de pistas sobre o robô.",
    icon: NotebookPen,
    colorToken: "secondary",
    stages: ["experiment", "understand"],
    offline: {
      steps: [
        "Linha 1: o que tentamos (uma mudança só).",
        "Linha 2: o que aconteceu (número, tempo, missão feita ou não).",
        "Linha 3: o que muda no próximo teste.",
      ],
      materials: "Caderno de engenharia ou uma folha por saída, e o cronômetro do celular.",
    },
    platform: {
      steps: [
        "Registrem cada execução no LabTest, com o resultado e a observação.",
        "Usem o pontuador e o timer da liga para medir do mesmo jeito sempre.",
        "Comparem execuções no LabTest antes de mudar o código de novo.",
      ],
      tools: [
        { name: "LabTest", href: "/labtest" },
        { name: "Pontuadores", href: "/fll/score" },
        { name: "Timers", href: "/fll/timers" },
      ],
    },
  },
  {
    id: "decisao",
    title: "A decisão escrita",
    when: "Sempre que a equipe escolher um caminho · 5 min",
    why: "Daqui a dois meses ninguém lembra por que escolheu a garra A e não a B. Escrito, ninguém precisa lembrar.",
    icon: ClipboardPen,
    colorToken: "accent",
    stages: ["frame", "build", "prepare"],
    offline: {
      steps: [
        "Escrevam o problema em uma frase.",
        "Listem as opções que consideraram, com um prós e um contra de cada.",
        "Anotem a escolha, o motivo e a data.",
      ],
      materials: "Uma página do caderno com o título “Decisões”.",
    },
    platform: {
      steps: [
        "Usem a matriz SWOT ou a de risco para comparar as opções.",
        "Guardem a escolha como registro de decisão no Engrena, ligado ao projeto.",
      ],
      tools: [
        { name: "Matriz SWOT", href: "/fll/quickbrick/matriz-swot" },
        { name: "Matriz de risco", href: "/fll/quickbrick/matriz-de-risco" },
        { name: "Engrena", href: "/engrena" },
      ],
    },
  },
  {
    id: "retro",
    title: "A retrospectiva Evolve. Repeat.",
    when: "No fim de cada ciclo (2 a 4 semanas) · 15 min",
    why: "Fecha um ciclo e abre o próximo. É onde Share vira Discover.",
    icon: CalendarCheck,
    colorToken: "primary",
    stages: ["share", "discover"],
    offline: {
      steps: [
        "Em qual etapa passamos mais tempo? Qual pulamos?",
        "O que funcionou e queremos manter?",
        "O que aprendemos que vale contar para alguém?",
        "Qual é a primeira pergunta do próximo ciclo?",
      ],
      materials: "As oito colunas das etapas desenhadas no quadro e post-its.",
    },
    platform: {
      steps: [
        "Criem um ciclo no Engrena com período e objetivo.",
        "No fim, preencham a retrospectiva do ciclo e abram o próximo a partir dela.",
      ],
      tools: [{ name: "Engrena", href: "/engrena" }],
    },
  },
  {
    id: "passe-adiante",
    title: "O passe adiante",
    when: "Uma vez por mês · 30 min",
    why: "Conhecimento que circula fortalece a comunidade, e ensinar é o melhor jeito de aprender.",
    icon: Megaphone,
    colorToken: "secondary",
    stages: ["shine", "share"],
    offline: {
      steps: [
        "Escolham um aprendizado do mês.",
        "Expliquem para quem entrou na equipe, para outra equipe ou na escola.",
        "Guardem um resumo de uma página no arquivo da equipe.",
      ],
      materials: "Uma página de resumo e um convite para outra equipe.",
    },
    platform: {
      steps: [
        "Publiquem o aprendizado na comunidade pelo NECTA.",
        "Divulguem projetos que ajudam outras equipes no Roboticar.",
        "Organizem um amistoso ou microevento com o ShowLive.",
      ],
      tools: [
        { name: "NECTA", href: "https://necta.robostage.com.br" },
        { name: "Roboticar", href: "/roboticar" },
        { name: "ShowLive", href: "/showlive" },
      ],
    },
  },
];

/** Para começar hoje, em uma reunião. */
export const QUICK_START: { title: string; text: string }[] = [
  {
    title: "Desenhem as oito etapas",
    text: "Oito colunas no quadro ou os cartões desta página na parede. Leiam os nomes em voz alta.",
  },
  {
    title: "Marquem onde vocês estão",
    text: "Um post-it na etapa de hoje. Respondam juntos a pergunta-guia dela.",
  },
  {
    title: "Escolham um ritual",
    text: "Só um, pelas próximas duas semanas. O registro de três linhas costuma ser o mais fácil de pegar.",
  },
];

/** O manifesto para cada papel na comunidade. */
export type Role = { id: string; title: string; icon: LucideIcon; colorToken: Tone; points: string[] };

export const ROLES: Role[] = [
  {
    id: "estudantes",
    title: "Estudantes",
    icon: Users,
    colorToken: "primary",
    points: [
      "Contem a história da temporada pelas etapas, não só pelo resultado. Na avaliação, isso aparece.",
      "Revezem quem conduz cada ritual: todo mundo aprende a facilitar.",
    ],
  },
  {
    id: "tecnicos",
    title: "Técnicos e mentores",
    icon: GraduationCap,
    colorToken: "secondary",
    points: [
      "Usem a pergunta-guia no lugar da resposta pronta. A etapa mostra que tipo de ajuda cabe agora.",
      "Valorizem o registro do erro tanto quanto o acerto.",
    ],
  },
  {
    id: "organizadores",
    title: "Organizadores de eventos",
    icon: CalendarCheck,
    colorToken: "accent",
    points: [
      "Criem espaço para Shine e Share além do placar: troca entre equipes, apresentações e reconhecimento do processo.",
      "Microeventos e amistosos dão palco a quem ainda não chegou aos grandes torneios.",
    ],
  },
  {
    id: "voluntarios",
    title: "Voluntários, juízes e famílias",
    icon: HeartHandshake,
    colorToken: "primary",
    points: [
      "Perguntem como a equipe chegou até ali. A resposta diz mais do que a pontuação.",
      "Celebrem tentativas e recomeços, não só o pódio.",
    ],
  },
];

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
  news: { name: "NECTA: notícias e eventos", href: "/news" },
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

/* ============================================================ CAPÍTULOS */

/**
 * A página conta uma história em quatro capítulos, cada um respondendo a
 * uma pergunta. A barra presa no topo, o roteiro do hero e o "próximo
 * capítulo" no fim de cada um saem daqui.
 *
 * As âncoras antigas (#manifesto, #metodologia, #como-usar, #cartoes,
 * #ecossistema, #proximo-palco) continuam existindo dentro dos capítulos,
 * para links já compartilhados.
 */
export type EsmChapter = {
  id: "por-que" | "caminho" | "na-pratica" | "juntos";
  number: string;
  /** Rótulo curto (barra de capítulos). */
  label: string;
  /** A pergunta que o capítulo responde. */
  question: string;
  title: string;
  highlight: string;
  lead: string;
  tone: Tone;
};

export const ESM_CHAPTERS: readonly EsmChapter[] = [
  {
    id: "por-que",
    number: "01",
    label: "Por quê",
    question: "Por que cada etapa importa?",
    title: "A robótica não começa",
    highlight: "na arena.",
    lead: "O manifesto em cinco frases. Abra cada uma para ver o que ela quer dizer e o que muda na rotina da equipe.",
    tone: "primary",
  },
  {
    id: "caminho",
    number: "02",
    label: "O caminho",
    question: "Que caminho é esse?",
    title: "Oito etapas,",
    highlight: "nenhuma ordem obrigatória.",
    lead: "A metodologia dá nome ao que já acontece numa temporada. Escolha uma etapa para ver a pergunta-guia, exemplos e o que ajuda.",
    tone: "secondary",
  },
  {
    id: "na-pratica",
    number: "03",
    label: "Na prática",
    question: "Como começamos?",
    title: "Com a plataforma",
    highlight: "ou sem ela.",
    lead: "Rituais curtos que levam o manifesto para a rotina. Cada um funciona no papel; o RoboStage só facilita guardar, comparar e compartilhar.",
    tone: "accent",
  },
  {
    id: "juntos",
    number: "04",
    label: "Juntos",
    question: "Com quem fazemos isso?",
    title: "Um ecossistema,",
    highlight: "muitas jornadas.",
    lead: "Cada vertente do RoboStage apoia um momento da jornada. Use as que fizerem sentido para a sua equipe.",
    tone: "primary",
  },
];

export const ESM_CHAPTER_BY_ID = Object.fromEntries(ESM_CHAPTERS.map((c) => [c.id, c])) as Record<EsmChapter["id"], EsmChapter>;
