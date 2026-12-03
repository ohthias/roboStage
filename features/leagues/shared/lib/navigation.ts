import { FLLIcon } from "@/components/stage/icons/FLLIcon";
import { FTCIcon } from "@/components/stage/icons/FTCIcon";
import { OBRIcon } from "@/components/stage/icons/OBRIcon";
import type { LucideIcon } from "lucide-react";
import { Activity, BookOpen, Clock, Cog, Cuboid, Fish, Gamepad2, Leaf, MessageSquare, Palette, Pickaxe, School, Telescope, NotepadText, ToolCase, ListCheck, MonitorDot, BookCopy, UserSearch, LayoutGrid, Clapperboard, Users, ChartLine, Flower2, ClipboardList, Swords, GraduationCap, Bug, BrainCircuit, Bot, Radar, RotateCcw, Trophy } from "lucide-react";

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
  new?: boolean;
  update?: boolean;
  items: NavMenuItem[];
};

/** Item de menu com URL absoluta (usado fora das competições e na renderização). */
export type NavLinkItem = Omit<NavMenuItem, "path"> & { href: string };

export type NavLinkGroup = Omit<NavMenuGroup, "items"> & { items: NavLinkItem[] };

export const NAVIGATION = {
  fll: {
    label: "FLL",
    icon: FLLIcon,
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
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Reavaliação de conceitos por meio de flashcards", update: false },
          { nome: "Rúbrica de Avaliação", path: "rubric", icon: NotepadText, description: "Ferramenta de avaliação interativa para competições de robótica" },
          { nome: "Mapa de Empatia", path: "empathy-map", icon: UserSearch, description: "Ferramenta para análise de empatia com o profissional alvo", new: false, update: false },
          { nome: "Timers", path: "timers", icon: Clock, description: "Temporizadores para auxiliar na gestão do tempo durante os treinos", update: false },
          { nome: "Partiu Mesa!", path: "partiu-mesa", icon: MonitorDot, description: "Simulador de simples para teste de saídas. Para análise de desempenho do robô durante um teste de saída." },
          { nome: "Anatix", path: "anatix", icon: Activity, description: "Telemetria em tempo real do robô LEGO com Pybricks, por Bluetooth ou cabo USB" },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Checklist de verificação de itens para competições, seja para preparação ou para avaliação pós-evento." },
        ],
      },
      {
        key: "resources",
        label: "Recursos",
        icon: BookOpen,
        items: [
          { nome: "Documentações", path: "docs", icon: BookOpen, description: "Documentação das temporadas da liga", update: true },
          { nome: "Guia de Missões", path: "docs/missions-guide", icon: BookCopy, description: "Guia de missões da FLL Challenge", new: false },
          { nome: "Iniciantes da Challenge", path: "begins", icon: School, description: "FLL para equipes iniciantes" },
          { nome: "Iniciantes da Explore", path: "explore", icon: Telescope, description: "FLL Explore para equipes iniciantes" },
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
    icon: FTCIcon,
    scorePath: "score",
    options: [
      { nome: "QuickBrick Studio", path: "quickbrick", icon: Cuboid, new: true, update: false },
      { nome: "QuickScout", path: "scouting", icon: Radar, new: true },
    ],
    menus: [
      {
        key: "tools",
        label: "Ferramentas",
        icon: ToolCase,
        items: [
          { nome: "Timers", path: "timers", icon: Clock, description: "Controle o tempo de cada etapa da partida e treine no ritmo da competição.", update: true },
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Revise conceitos, memorize regras e desafie seus conhecimentos com flashcards interativos.", new: true },
          { nome: "Rúbrica de Avaliação", path: "rubric", icon: NotepadText, description: "Avalie a preparação da sua equipe, identifique lacunas e fortaleça suas evidências para o julgamento.", new: true },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Da oficina à arena: confira os preparativos e não deixe nenhum detalhe para trás.", new: true },
          { nome: "Cycle Test", path: "cycle-test", icon: RotateCcw, description: "Cronometre ciclos, compare resultados e descubra oportunidades para melhorar o desempenho do robô.", new: true },
        ],
      },
      {
        key: "resources",
        label: "Recursos",
        icon: BookOpen,
        items: [
          { nome: "Arena BIOBUZZ", path: "arena", icon: Flower2, description: "Elementos da arena desta temporada e como pontuar em cada um",},
          { nome: "Documentações", path: "docs", icon: BookCopy, description: "Consulte manuais, regras, especificações da arena e atualizações oficiais da temporada." },
          { nome: "Award Explorer", path: "awards", icon: Trophy, description: "Conheça os prêmios, compreenda seus critérios e descubra como destacar o trabalho da sua equipe.", new: true },
          { nome: "QuickDoc", path: "docs/quickdoc", icon: ClipboardList, description: "Crie fichas, relatórios e documentos personalizados para sua equipe em poucos cliques.", new: true },
        ],
      },
    ] satisfies NavMenuGroup[],
  },
  obr: {
    label: "OBR",
    icon: OBRIcon,
    scorePath: "score",
    options: [
      { nome: "QuickBrick Studio", path: "quickbrick", icon: Cuboid, new: false, update: true },
    ],
    menus: [
      {
        key: "resgate",
        label: "Resgate",
        icon: Bot,
        new: true,
        items: [          
          { nome: "Anatix", path: "anatix", icon: Activity, description: "Telemetria em tempo real para monitoramento de desempenho.", update: false },
          { nome: ".BUG: Seguidor de Linha", path: "resgate/seguidor-de-linha", icon: Bug, description: "Como criar um seguidor de linha para seu robô.", },
          { nome: ".BUG: Desafios do resgate", path: "resgate/desafios", icon: Bug, description: "Como superar desafios da modalidade prática resgate.", },
        ],
      },
      {
        key: "artistica",
        label: "Artística",
        icon: Palette,
        new: true,
        items: [
          { nome: "Rúbrica de Avaliação", path: "artistica/rubric", icon: NotepadText, description: "Ferramenta de avaliação interativa para modalidade artística." },
        ],
      },
      {
        key: "teorica",
        label: "Teórica",
        icon: GraduationCap,
        new: true,
        items: [
          { nome: "Provas & Gabaritos", path: "teorica/provas", icon: GraduationCap, description: "Provas e seus gabaritos dos anos anteriores da modalidade teórica"  },
          { nome: "Testes de Conhecimento", path: "teorica/testes", icon: BrainCircuit, description: "Testes de conhecimento para treinar e avaliar o seu desempenho" },
        ],
      },
      {
        key: "tools",
        label: "Ferramentas",
        icon: ToolCase,
        items: [
          { nome: "Recall", path: "recall", icon: MessageSquare, description: "Reavaliação de conceitos por meio de flashcards", update: true },
          { nome: "Timers", path: "timers", icon: Clock, description: "Temporizadores para auxiliar na gestão do tempo durante os treinos", update: true },
          { nome: "Confia, mas confira!", path: "cheklist", icon: ListCheck, description: "Checklist de verificação de itens para competições, seja para preparação ou para avaliação pós-evento.", update: false },
        ],
      },
      {
        key: "resources",
        label: "Recursos",
        icon: BookOpen,
        items: [
          { nome: "Documentações", path: "docs", icon: BookOpen, description: "Documentos e materiais de apoio para competição.", update: false },
          { nome: "Iniciantes", path: "begins", icon: School, description: "OBR para equipes iniciantes." },
        ],
      },
    ] satisfies NavMenuGroup[],
  },
};

/** Links simples exibidos fora das competições. */
export const NAVIGATION_MAIN_LINKS = [
  { href: "/about", label: "Sobre", new: false },
  { href: "/roboticar", label: "Roboticar", new: false },
  { href: "/news", label: "Notícias", icon: NotepadText, new: false, update: false },
  { href: "/help", label: "Ajuda", icon: MessageSquare, new: false },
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
];