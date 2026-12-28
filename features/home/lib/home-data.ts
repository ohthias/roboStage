/**
 * Conteúdo da home (/), em dados puros.
 *
 * No hero, o Bit pergunta quem é a pessoa e mostra só os caminhos dela
 * (`audiences.ts`: seis públicos). Depois, a história em cinco capítulos:
 *   01 · Competições   → as ligas e uma amostra do pontuador;
 *   02 · Ao vivo       → ShowLive: da mesa ao telão, para mexer;
 *   03 · Treinar       → ferramentas agrupadas pelo momento em que são usadas;
 *   04 · Aprender      → publicar uma aula e entrar em uma;
 *   05 · Fazer parte   → os movimentos do RoboStage.
 *
 * Links: só rotas que existem. As de competição são montadas com
 * `leaguePath()` e conferidas por `tests/home-data.test.ts` contra
 * `features/leagues/shared/lib/routes.ts`.
 */
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Code,
  Cuboid,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  ListChecks,
  MessageSquare,
  NotebookPen,
  Route,
  Swords,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@robostage/stageui";
import type { League } from "@/types/league";

/* =============================================================== LIGAS */

export const LEAGUES = ["fll", "obr", "ftc", "wro", "frc"] as const satisfies readonly League[];
export type HomeLeague = (typeof LEAGUES)[number];

export const isHomeLeague = (v: unknown): v is HomeLeague =>
  typeof v === "string" && (LEAGUES as readonly string[]).includes(v);

/** Caminho de uma página de competição: `leaguePath("fll", "score")` → `/fll/score`. */
export const leaguePath = (league: HomeLeague, path = "") => `/${league}${path ? `/${path}` : ""}`;

export type Shortcut = {
  icon: LucideIcon;
  label: string;
  /** Uma linha: o que a pessoa resolve ali. */
  hint: string;
  href: string;
};

export type LeagueEntry = {
  key: HomeLeague;
  short: string;
  name: string;
  /** Linha abaixo do nome (temporada ou categorias). */
  context: string;
  tone: Tone;
  /** Quatro atalhos: o que um competidor abre com mais frequência. */
  shortcuts: Shortcut[];
  /** Links secundários no rodapé do painel. */
  more: { label: string; href: string }[];
};

export const LEAGUE_ENTRIES: Record<HomeLeague, LeagueEntry> = {
  fll: {
    key: "fll",
    short: "FLL",
    name: "FIRST LEGO League",
    context: "Temporada BIOGLOW · 2026/2027",
    tone: "primary",
    shortcuts: [
      { icon: Trophy, label: "Pontuar BIOGLOW", hint: "Rodada completa com as regras oficiais", href: "/fll/score/bioglow" },
      { icon: Clock, label: "Timer do round", hint: "2:30 com alertas sonoros", href: "/fll/timers/robot-game" },
      { icon: MessageSquare, label: "Recall", hint: "Treino da sala de avaliação", href: "/fll/recall" },
      { icon: Cuboid, label: "QuickBrick Studio", hint: "Trajetórias, SWOT e estratégia", href: "/fll/quickbrick" },
    ],
    more: [
      { label: "Unearthed", href: "/fll/score/unearthed" },
      { label: "Submerged", href: "/fll/score/submerged" },
      { label: "Masterpiece", href: "/fll/score/masterpiece" },
      { label: "Documentos", href: "/fll/docs" },
    ],
  },
  obr: {
    key: "obr",
    short: "OBR",
    name: "Olimpíada Brasileira de Robótica",
    context: "Resgate, Artística e Teórica",
    tone: "secondary",
    shortcuts: [
      { icon: Trophy, label: "Pontuar a arena", hint: "Súmula do resgate, ponto a ponto", href: "/obr/score" },
      { icon: Clock, label: "Timer do round", hint: "Round e apresentação artística", href: "/obr/timers/round" },
      { icon: Route, label: "Seguidor de linha", hint: "Ajuste e entenda o PID", href: "/obr/resgate/seguidor-de-linha" },
      { icon: GraduationCap, label: "Teórica", hint: "Provas anteriores e testes", href: "/obr/teorica" },
    ],
    more: [
      { label: "Central da Artística", href: "/obr/artistica" },
      { label: "Desafios do resgate", href: "/obr/resgate/desafios" },
      { label: "Documentos", href: "/obr/docs" },
    ],
  },
  ftc: {
    key: "ftc",
    short: "FTC",
    name: "FIRST Tech Challenge",
    context: "Temporada BIOBUZZ",
    tone: "accent",
    shortcuts: [
      { icon: Clock, label: "Cronômetro da partida", hint: "Autônomo, transição e TeleOp", href: "/ftc/timers/match" },
      { icon: ClipboardList, label: "Scouting", hint: "Dados da FTCScout e anotações", href: "/ftc/scouting" },
      { icon: Swords, label: "Estratégia da Aliança", hint: "Prancheta tática na arena", href: "/ftc/quickbrick/alliance-strategy" },
      { icon: Trophy, label: "Pontuador", hint: "Simule a pontuação da partida", href: "/ftc/score" },
    ],
    more: [
      { label: "Prêmios", href: "/ftc/awards" },
      { label: "Teste de ciclo", href: "/ftc/cycle-test" },
      { label: "Documentos", href: "/ftc/docs" },
    ],
  },
  frc: {
    key: "frc",
    short: "FRC",
    name: "FIRST Robotics Competition",
    context: "Temporada 2027 · BIOCORE",
    tone: "secondary",
    shortcuts: [
      { icon: Trophy, label: "Pontuar REBUILT", hint: "As duas alianças e os pontos de ranking", href: "/frc/score/rebuilt" },
      { icon: Clock, label: "Cronômetro da partida", hint: "AUTO, turnos e fim de jogo", href: "/frc/timers/match" },
      { icon: ListChecks, label: "Checklist do kickoff", hint: "A oficina pronta para a BIOCORE", href: "/frc/cheklist" },
      { icon: BookOpen, label: "Manuais e prévias", hint: "Documentos oficiais da FIRST", href: "/frc/docs" },
    ],
    more: [
      { label: "REEFSCAPE", href: "/frc/score/reefscape" },
      { label: "CRESCENDO", href: "/frc/score/crescendo" },
      { label: "Cycle Test", href: "/frc/cycle-test" },
      { label: "Recall", href: "/frc/recall" },
    ],
  },
  wro: {
    key: "wro",
    short: "WRO",
    name: "World Robot Olympiad",
    context: "Temporada 2027 · The Future of Work",
    tone: "info",
    shortcuts: [
      { icon: Trophy, label: "Pontuar Smart Warehouse", hint: "O desafio 2027 da Future Engineers", href: "/wro/score/2027" },
      { icon: Clock, label: "Timers", hint: "Rodadas, partidas e apresentação", href: "/wro/timers" },
      { icon: BookOpen, label: "Regras e tapetes", hint: "Documentos oficiais por categoria", href: "/wro/docs" },
      { icon: MessageSquare, label: "Recall", hint: "Treino da conversa com os juízes", href: "/wro/recall" },
    ],
    more: [
      { label: "RoboMission 2026", href: "/wro/score/2026" },
      { label: "2025", href: "/wro/score/2025" },
      { label: "2024", href: "/wro/score/2024" },
      { label: "Checklist", href: "/wro/cheklist" },
      { label: "QuickBrick Studio", href: "/wro/quickbrick" },
    ],
  },
};

/* ===================================================== CAPÍTULO 02 · TREINAR */

/**
 * Uma ferramenta. `path` = página de competição (igual em cada liga listada);
 * `href` = página própria, fora das ligas. Uma das duas.
 */
export type HomeTool = {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  leagues: readonly HomeLeague[];
  path?: string | Partial<Record<HomeLeague, string>>;
  href?: string;
  /** Precisa de conta (recursos da equipe). */
  account?: boolean;
};

export type Moment = {
  id: string;
  /** "Na mesa de treino" */
  title: string;
  text: string;
  tone: Tone;
  tools: HomeTool[];
};

export const MOMENTS: Moment[] = [
  {
    id: "mesa",
    title: "Na mesa de treino",
    text: "Rode, cronometre e anote. Cada tentativa vira dado.",
    tone: "primary",
    tools: [
      {
        id: "score",
        icon: Trophy,
        title: "Pontuador",
        description: "As regras oficiais de cada liga, com cronômetro e total na hora.",
        leagues: LEAGUES,
        path: "score",
      },
      {
        id: "timers",
        icon: Clock,
        title: "Timers",
        description: "Round, avaliação, partida e timer livre, com alertas sonoros e visuais.",
        leagues: LEAGUES,
        path: "timers",
      },
      {
        id: "labtest",
        icon: FlaskConical,
        title: "LabTest",
        description: "Registre execuções, calibre o robô e compare versões com dados.",
        leagues: LEAGUES,
        href: "/labtest",
        account: true,
      },
      {
        id: "anatix",
        icon: Code,
        title: "Anatix",
        description: "Veja sensores, estados e tempos do robô enquanto ele roda.",
        leagues: ["fll", "obr"],
        href: "/anatix",
      },
    ],
  },
  {
    id: "estrategia",
    title: "Na estratégia",
    text: "Desenhe o plano antes de gastar bateria.",
    tone: "secondary",
    tools: [
      {
        id: "quickbrick",
        icon: Cuboid,
        title: "QuickBrick Studio",
        description: "Trajetórias no tapete, matrizes SWOT e de risco, arenas e simuladores.",
        leagues: LEAGUES,
        path: "quickbrick",
      },
      {
        id: "alliance",
        icon: Swords,
        title: "Estratégia da Aliança",
        description: "Robôs, trajetórias e fases da partida numa prancheta para a aliança.",
        leagues: ["ftc"],
        path: "quickbrick/alliance-strategy",
      },
      {
        id: "scouting",
        icon: ClipboardList,
        title: "Scouting",
        description: "Dados oficiais da FTCScout com as anotações dos scouts.",
        leagues: ["ftc"],
        path: "scouting",
      },
      {
        id: "gamepad",
        icon: Gamepad2,
        title: "Mapa do gamepad",
        description: "Monte e imprima a folha de comandos dos pilotos.",
        leagues: ["ftc"],
        path: "quickbrick/gamepad",
      },
    ],
  },
  {
    id: "avaliacao",
    title: "Na sala de avaliação",
    text: "Treine a conversa com os juízes tanto quanto o robô.",
    tone: "accent",
    tools: [
      {
        id: "recall",
        icon: MessageSquare,
        title: "Recall",
        description: "Perguntas cronometradas de projeto, robô e valores.",
        leagues: LEAGUES,
        path: "recall",
      },
      {
        id: "rubric",
        icon: ClipboardCheck,
        title: "Rubricas",
        description: "Avalie a equipe com a rubrica oficial antes do torneio.",
        leagues: ["fll", "obr"],
        path: { fll: "rubric", obr: "artistica" },
      },
      {
        id: "teorica",
        icon: GraduationCap,
        title: "Teórica",
        description: "Provas anteriores e testes para a prova teórica da OBR.",
        leagues: ["obr"],
        path: "teorica",
      },
      {
        id: "checklist",
        icon: ListChecks,
        title: "Checklist",
        description: "O que levar e conferir antes de sair para o torneio.",
        leagues: LEAGUES,
        path: "cheklist",
      },
    ],
  },
  {
    id: "equipe",
    title: "Na equipe",
    text: "Ideias, tarefas e documentos no mesmo lugar.",
    tone: "primary",
    tools: [
      {
        id: "engrena",
        icon: NotebookPen,
        title: "Engrena",
        description: "Ideias, documentos, tarefas e agenda da equipe conectados.",
        leagues: LEAGUES,
        href: "/engrena",
        account: true,
      },
      {
        id: "docs",
        icon: BookOpen,
        title: "Documentos",
        description: "Regras, manuais e guias oficiais da temporada.",
        leagues: LEAGUES,
        path: "docs",
      },
    ],
  },
];

/** Link da ferramenta numa liga (ou o link próprio, se não for de competição). */
export function toolHref(tool: HomeTool, league: HomeLeague): string {
  if (tool.href) return tool.href;
  const path = typeof tool.path === "string" ? tool.path : tool.path?.[league];
  return leaguePath(league, path ?? "");
}

/** A ferramenta tem uma página por liga (e não uma página só)? */
export const isPerLeague = (tool: HomeTool) => !tool.href && tool.leagues.length > 1;

/* ================================================= CAPÍTULO 04 · FAZER PARTE */

export type Movement = {
  id: string;
  kicker: string;
  title: string;
  text: string;
  href: string;
  cta: string;
};

export const MOVEMENTS: Movement[] = [
  {
    id: "esm",
    kicker: "Manifesto",
    title: "Every Stage Matters.",
    text: "A robótica não começa na arena e não termina na premiação. Cada ideia, teste e erro faz parte do caminho.",
    href: "/every-stage-matters",
    cta: "Ler o manifesto",
  },
  {
    id: "faz-parte",
    kicker: "Emoções",
    title: "Faz Parte.",
    text: "Sentir também faz parte da jornada. Relatos de competidores, uma pausa para respirar e perguntas para conversar com a equipe.",
    href: "/faz-parte",
    cta: "Conhecer o Faz Parte",
  },
  {
    id: "roboticar",
    kicker: "Comunidade",
    title: "Roboticar.",
    text: "Iniciativas de equipes do Brasil e do mundo e os números da robótica no país.",
    href: "/roboticar",
    cta: "Ver iniciativas",
  },
  {
    id: "canopy",
    kicker: "Especial",
    title: "FIRST® CANOPY™",
    text: "Nada na Terra prospera sozinha. STEM como ferramenta e a natureza como inspiração.",
    href: "/robostage-canopy",
    cta: "Conhecer",
  },
];

/* ================================================================ CAPÍTULOS */

export const CHAPTERS = [
  { id: "competicoes", number: "01", label: "Competições" },
  { id: "ao-vivo", number: "02", label: "Ao vivo" },
  { id: "treinar", number: "03", label: "Treinar" },
  { id: "aprender", number: "04", label: "Aprender" },
  { id: "fazer-parte", number: "05", label: "Fazer parte" },
] as const;
