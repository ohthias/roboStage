import type { LucideIcon } from "lucide-react";
import { Activity, BookOpen, CalendarDays, Clock, Cog, Cuboid, Fish, Gamepad2, Leaf, MessageSquare, Palette, Pickaxe, School, Telescope, NotepadText, ToolCase, ListCheck, MonitorDot, BookCopy, UserSearch, LayoutGrid, Clapperboard, Users, ChartLine, Flower2, ClipboardList, Swords, GraduationCap, Hexagon, Bug, BrainCircuit, Bot, Radar, RotateCcw, Trophy, FileText, Theater, Compass, HeartHandshake, Earth, Music, Rocket, Warehouse } from "lucide-react";

/** Item de menu de competição: `path` é relativo a `/{competicao}/`. */
export type NavMenuItem = {
  nome: string;
  path: string;
  icon: LucideIcon;
  description?: string;
  new?: boolean;
  update?: boolean;
};

export type NavMenuGroup = {
  key: string;
  label: string;
  icon: LucideIcon;
  /**
   * Caminho (relativo à competição) que também marca o grupo como ativo,
   * para a página-índice do grupo que não aparece como item (ex.: `teorica`).
   */
  matchPath?: string;
  new?: boolean;
  update?: boolean;
  items: NavMenuItem[];
};

/** Item de menu com URL absoluta (usado fora das competições e na renderização). */
export type NavLinkItem = Omit<NavMenuItem, "path"> & { href: string };

export type NavLinkGroup = Omit<NavMenuGroup, "items"> & { items: NavLinkItem[] };

/**
 * Ordem igual em todas as ligas, para quem troca de competição achar no mesmo
 * lugar: pontuar → montar → treinar (Timers, Recall, checklist) → consultar
 * (documentação primeiro, calendário por último). O teste `nav-model` confere.
 */
export const NAVIGATION = {
  fll: {
    label: "FLL",
    scorePath: "score",
    options: [
      { nome: "QuickBrick Studio", path: "quickbrick", icon: Cuboid, new: false, update: false },
      { nome: "Future Edition", path: "future-edition", icon: Gamepad2 },
    ],
    menus: [
      {
        key: "tools",
        label: "Ferramentas",
        icon: ToolCase,
        items: [
          { nome: "Timers", path: "timers", icon: Clock, description: "Temporizadores para auxiliar na gestão do tempo durante os treinos", update: false },
          { nome: "Partiu Mesa!", path: "partiu-mesa", icon: MonitorDot, description: "Simulador simples para treinar as saídas e medir o desempenho do robô em cada uma." },
          { nome: "Anatix", path: "anatix", icon: Activity, description: "Telemetria em tempo real do robô LEGO com Pybricks, por Bluetooth ou cabo USB" },
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Reavaliação de conceitos por meio de flashcards", update: false },
          { nome: "Rubrica de Avaliação", path: "rubric", icon: NotepadText, description: "Ferramenta de avaliação interativa para competições de robótica" },
          { nome: "Mapa de Empatia", path: "empathy-map", icon: UserSearch, description: "Ferramenta para análise de empatia com o profissional alvo", new: false, update: false },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Checklist de verificação de itens para competições, seja para preparação ou para avaliação pós-evento." },
        ],
      },
      {
        key: "resources",
        label: "Recursos",
        icon: BookOpen,
        items: [
          { nome: "Documentação", path: "docs", icon: BookOpen, description: "Documentação das temporadas da liga", update: false },
          { nome: "Guia de Missões", path: "docs/missions-guide", icon: BookCopy, description: "Guia de missões da FLL Challenge", new: false },
          { nome: "Iniciantes da Challenge", path: "begins", icon: School, description: "FLL para equipes iniciantes" },
          { nome: "Iniciantes da Explore", path: "explore", icon: Telescope, description: "FLL Explore para equipes iniciantes" },
          { nome: "Calendário de eventos", path: "/news?categoria=eventos&liga=FLL#lista", icon: CalendarDays, description: "Torneios, etapas e prazos de inscrição da FLL" },
        ],
      },
    ] satisfies NavMenuGroup[],
    seasons: [
      { key: "bioglow", name: "BIOGLOW", period: "2026/2027", icon: Leaf },
      { key: "unearthed", name: "UNEARTHED", period: "2025/2026", icon: Pickaxe },
      { key: "submerged", name: "SUBMERGED", period: "2024/2025", icon: Fish },
      { key: "masterpiece", name: "MASTERPIECE", period: "2023/2024", icon: Palette },
    ],
  },
  ftc: {
    label: "FTC",
    scorePath: "score",
    options: [
      { nome: "QuickBrick Studio", path: "quickbrick", icon: Cuboid, new: false, update: false },
      { nome: "QuickScout", path: "scouting", icon: Radar, new: false },
    ],
    menus: [
      {
        key: "tools",
        label: "Ferramentas",
        icon: ToolCase,
        items: [
          { nome: "Timers", path: "timers", icon: Clock, description: "Controle o tempo de cada etapa da partida e treine no ritmo da competição.", update: false },
          { nome: "Cycle Test", path: "cycle-test", icon: RotateCcw, description: "Cada segundo conta: cronometre ciclos, registre falhas, compare tentativas e aprimore a eficiência do seu robô.", new: false },
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Revise conceitos, memorize regras e desafie seus conhecimentos com flashcards interativos.", new: false },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Da oficina à arena: confira os preparativos e não deixe nenhum detalhe para trás.", new: false },
        ],
      },
      {
        key: "resources",
        label: "Recursos",
        icon: BookOpen,
        items: [
          { nome: "Documentação", path: "docs", icon: BookCopy, description: "Consulte manuais, regras, especificações da arena e atualizações oficiais da temporada." },
          { nome: "Arena BIOBUZZ", path: "arena", icon: Flower2, description: "Elementos da arena desta temporada e como pontuar em cada um",},
          { nome: "Award Explorer", path: "awards", icon: Trophy, description: "Conheça os prêmios, compreenda seus critérios e descubra como destacar o trabalho da sua equipe.", new: false },
          { nome: "QuickDoc", path: "docs/quickdoc", icon: ClipboardList, description: "Crie fichas, relatórios e documentos personalizados para sua equipe em poucos cliques.", new: false },
          { nome: "Calendário de eventos", path: "/news?categoria=eventos&liga=FTC#lista", icon: CalendarDays, description: "Torneios, etapas e prazos de inscrição da FTC." },
        ],
      },
    ] satisfies NavMenuGroup[],
  },
  obr: {
  label: "OBR",
  scorePath: "score",
  options: [
    {
      nome: "QuickBrick Studio",
      path: "quickbrick",
      icon: Cuboid,
      update: false,
    },
  ],
  menus: [
    {
      key: "resgate",
      label: "Resgate",
      icon: Bot,
      items: [
        {
          nome: "Simulador",
          path: "simulador",
          icon: Gamepad2,
          description: "Programe em blocos ou C++ e veja o robô na arena.",
          new: true,
        },
        {
          nome: "Anatix",
          // A página /obr/anatix não existe (o guia de Pybricks é da FLL);
          // o Anatix com Arduino, usado na OBR, fica em /anatix.
          path: "/anatix",
          icon: Activity,
          description: "Monitore e analise os dados do seu robô em tempo real.",
        },
        {
          nome: ".BUG: Seguidor de Linha",
          path: "resgate/seguidor-de-linha",
          icon: Bug,
          description: "Aprenda, experimente e desenvolva seguidores de linha.",
        },
        {
          nome: ".BUG: Desafios do Resgate",
          path: "resgate/desafios",
          icon: Bug,
          description: "Explore soluções para os obstáculos da arena.",
        },
      ],
    },
    {
      key: "artistica",
      label: "Artística",
      icon: Theater,
      items: [
        {
          nome: "Central da Artística",
          path: "artistica",
          icon: Theater,
          description: "Fichas, ensaios, cronograma e classificação para equipe, técnico e organização.",
          new: true,
        },
        {
          nome: "Criador de Cenas",
          path: "quickbrick/mapa-de-palco",
          icon: Clapperboard,
          description: "Planeje a coreografia dos robôs e da equipe no palco.",
        },
        {
          nome: "Design de Palcos",
          path: "quickbrick/design-de-palcos",
          icon: Cuboid,
          description: "Monte o palco e o cenário em 2D e 3D.",
        },
        {
          nome: "Ensaio da Entrevista",
          path: "artistica/rubric",
          icon: NotepadText,
          description: "Perguntas, material e relógio para treinar a conversa com os juízes.",
        },
      ],
    },
    {
      key: "teorica",
      label: "Teórica",
      icon: GraduationCap,
      matchPath: "teorica",
      items: [
        {
          nome: "Provas e Gabaritos",
          path: "teorica/provas",
          icon: FileText,
          description: "Explore provas e gabaritos de edições anteriores.",
        },
        {
          nome: "Simulados",
          path: "teorica/testes",
          icon: BrainCircuit,
          description: "Teste seus conhecimentos e acompanhe sua evolução.",
        },
      ],
    },
    {
      key: "tools",
      label: "Preparação",
      icon: ToolCase,
      items: [
        {
          nome: "Timers",
          path: "timers",
          icon: Clock,
          description: "Cronometre treinos, testes e desafios.",
          update: false,
        },
        {
          nome: "Recall",
          path: "recall",
          icon: MessageSquare,
          description: "Revise conceitos com flashcards interativos.",
          update: false,
        },
        {
          nome: "Confia, mas confira!",
          path: "cheklist",
          icon: ListCheck,
          description: "Organize sua equipe antes, durante e após a competição.",
        },
        {
          nome: "QuickDoc",
          path: "docs/quickdoc",
          icon: ClipboardList,
          description: "Relatório de Evolução, pôster e fichas da OBR em PDF.",
          new: true,
        },
        {
          nome: "Documentação",
          path: "docs",
          icon: BookOpen,
          description: "Consulte regras, manuais e materiais de apoio.",
        },
        {
          nome: "Calendário de eventos",
          path: "/news?categoria=eventos&liga=OBR#lista",
          icon: CalendarDays,
          description: "Etapas, festivais e prazos de inscrição da OBR.",
        },
      ],
    },
  ] satisfies NavMenuGroup[],
},
  frc: {
    label: "FRC",
    scorePath: "score",
    options: [{ nome: "Cycle Test", path: "cycle-test", icon: RotateCcw, new: false, update: false }],
    menus: [
      {
        key: "tools",
        label: "Preparação",
        icon: ToolCase,
        items: [
          { nome: "Timers", path: "timers", icon: Clock, description: "A partida com o HUB ativo, Pomodoro e MultiTimer." },
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Perguntas para treinar a conversa com os juízes." },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Checklist do kickoff ao dia do regional." },
          { nome: "QuickBrick Studio", path: "quickbrick", icon: Cuboid, description: "Engrenagens, matriz SWOT e matriz de risco." },
          { nome: "QuickDoc", path: "docs/quickdoc", icon: ClipboardList, description: "Fichas e relatórios prontos para preencher." },
        ],
      },
      {
        key: "season",
        label: "BIOCORE",
        icon: Leaf,
        items: [
          { nome: "Documentação", path: "docs", icon: BookOpen, description: "Manuais, prévias de 2027, arena e prêmios." },
          { nome: "Calendário de eventos", path: "/news?categoria=eventos&liga=FRC#lista", icon: CalendarDays, description: "Regionais e prazos publicados no NECTA." },
        ],
      },
    ] satisfies NavMenuGroup[],
    seasons: [
      { key: "rebuilt", name: "REBUILT", period: "2026", icon: Pickaxe },
      { key: "reefscape", name: "REEFSCAPE", period: "2025", icon: Fish },
      { key: "crescendo", name: "CRESCENDO", period: "2024", icon: Music },
    ],
  },
  wro: {
    label: "WRO",
    scorePath: "score",
    options: [{ nome: "QuickBrick Studio", path: "quickbrick", icon: Cuboid, new: false, update: false }],
    menus: [
      {
        key: "tools",
        label: "Preparação",
        icon: ToolCase,
        items: [
          { nome: "Timers", path: "timers", icon: Clock, description: "Rodadas, partidas e apresentação aos juízes." },
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Perguntas sobre robô, código, estratégia e projeto." },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Checklist dos treinos ao dia da etapa." },
          { nome: "QuickDoc", path: "docs/quickdoc", icon: ClipboardList, description: "Fichas e relatórios prontos para preencher." },
        ],
      },
      {
        key: "season",
        label: "Temporada 2027",
        icon: Trophy,
        items: [
          { nome: "Documentação", path: "docs", icon: BookOpen, description: "Regras, tapetes e rubricas de cada categoria." },
          { nome: "Calendário de eventos", path: "/news?categoria=eventos&liga=WRO#lista", icon: CalendarDays, description: "Etapas e prazos publicados no NECTA." },
        ],
      },
    ] satisfies NavMenuGroup[],
    seasons: [
      { key: "2027", name: "The Future of Work", period: "2027", icon: Warehouse },
      { key: "2026", name: "Robots Meet Culture", period: "2026", icon: Palette },
      { key: "2025", name: "The Future of Robots", period: "2025", icon: Rocket },
      { key: "2024", name: "Earth Allies", period: "2024", icon: Leaf },
    ],
  },
};

/** Links simples exibidos fora das competições. */
export const NAVIGATION_MAIN_LINKS = [
  { href: "/recursos", label: "Recursos", icon: Compass, new: true },
  { href: "/torque", label: "Torque", icon: Hexagon, new: true },
  { href: "/news", label: "NECTA", icon: NotepadText, new: false, update: false },
];

export const NAVIGATION_MAIN_MENUS: NavLinkGroup[] = [
  {
    key: "platforms",
    label: "Plataforma",
    icon: LayoutGrid,
    items: [
      { nome: "Anatix", href: "/anatix", icon: ChartLine, description: "Análise e visualização de dados em tempo real" },
      { nome: "LabTest", href: "/labtest", icon: MonitorDot, description: "Transforme seus testes em resultados concretos com gráficos e análises" },
      { nome: "Engrena", href: "/engrena", icon: Cog, description: "Ideias, documentos, tarefas e agenda da equipe em movimento" },
      { nome: "Equipes", href: "/equipe", icon: Users, description: "Gerencie e visualize as equipes participantes das competições" },
      { nome: "ShowLive", href: "/showlive", icon: Telescope, description: "Crie eventos de robótica do seu jeito e compartilhe com o mundo" },
    ],
  },
  {
    key: "projeto",
    label: "Projeto",
    icon: HeartHandshake,
    items: [
      { nome: "Sobre", href: "/about", icon: BookOpen, description: "O que é o RoboStage e quem faz" },
      { nome: "Faz Parte", href: "/faz-parte", icon: HeartHandshake, description: "Relatos, pausas e conversas sobre o que se sente na robótica" },
      { nome: "Roboticar", href: "/roboticar", icon: Earth, description: "Iniciativas de equipes e números da robótica no país" },
      { nome: "Ajuda", href: "/help", icon: MessageSquare, description: "Dúvidas frequentes e contato" },
    ],
  },
];