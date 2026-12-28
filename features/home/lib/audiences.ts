/**
 * Quem usa o RoboStage e por onde cada um começa. Dados puros, usados pela
 * conversa do hero (/) e pelo filtro de /recursos.
 *
 * São seis: os cinco tipos de conta (`PERSONA_TYPES`) e o aluno, que entra na
 * aula ou na prova pelo link, sem conta. `tests/home-audiences.test.ts` confere
 * se nenhum tipo ficou de fora e se todo link leva a uma página.
 */
import {
  BookOpenCheck,
  Bot,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Compass,
  FlaskConical,
  GraduationCap,
  Hexagon,
  KeyRound,
  ListChecks,
  Map as MapIcon,
  Megaphone,
  Newspaper,
  Presentation,
  Radio,
  Swords,
  Target,
  Timer,
  Trophy,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@robostage/stageui";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { LEAGUE_ENTRIES, type HomeLeague, type Shortcut } from "./home-data";

export type AudienceId = PersonaType | "aluno";

export type Start = Shortcut & {
  /** Fica no painel: pede login. */
  account?: boolean;
};

export type Audience = {
  id: AudienceId;
  label: string;
  /** Como a pessoa se reconhece. */
  self: string;
  icon: LucideIcon;
  tone: Tone;
  /** O que o Bit responde. */
  reply: string;
  /** Um caminho só, ou um por liga. */
  starts: Start[] | Record<HomeLeague, Start[]>;
  /** O que a conta acrescenta. Ausente = não precisa de conta. */
  account?: string;
};

const LABTEST: Start = { icon: FlaskConical, label: "LabTest", hint: "Compare os testes do robô com dados", href: "/labtest" };
const CHECKLIST = (l: HomeLeague): Start => ({ icon: ListChecks, label: "Checklist do torneio", hint: "O que conferir antes de sair", href: `/${l}/cheklist` });
export const LESSON_ENTRY: Start = { icon: Presentation, label: "Entrar em uma aula", hint: "Cole o link que você recebeu", href: "/aula" };

export const AUDIENCES: Audience[] = [
  {
    id: "competidor",
    label: "Competidor",
    self: "Treino para o torneio",
    icon: Trophy,
    tone: "primary",
    reply: "Escolha a sua liga. Tudo abaixo abre direto, sem conta.",
    starts: { fll: LEAGUE_ENTRIES.fll.shortcuts, obr: LEAGUE_ENTRIES.obr.shortcuts, ftc: LEAGUE_ENTRIES.ftc.shortcuts, wro: LEAGUE_ENTRIES.wro.shortcuts, frc: LEAGUE_ENTRIES.frc.shortcuts },
    account: "Com a conta, você entra na equipe por convite, guarda os testes e escreve o diário.",
  },
  {
    id: "organizador",
    label: "Organizador",
    self: "Faço o evento acontecer",
    icon: Megaphone,
    tone: "primary",
    reply: "Do cronômetro da mesa ao telão, estas são as peças de um evento.",
    starts: [
      { icon: Radio, label: "ShowLive", hint: "Rodadas, notas e telão ao vivo", href: "/showlive" },
      { icon: Timer, label: "Cronômetros", hint: "Round e sala de avaliação", href: "/fll/timers" },
      { icon: ClipboardCheck, label: "Rubricas", hint: "Fichas para os avaliadores", href: "/fll/rubric" },
      { icon: CalendarDays, label: "Calendário de eventos", hint: "O que já está publicado", href: "/news?categoria=eventos" },
    ],
    account: "Com a conta, você organiza tarefas, cronograma e documentos do evento.",
  },
  {
    id: "mentor_tecnico",
    label: "Mentor técnico",
    self: "Oriento uma equipe",
    icon: Users,
    tone: "accent",
    reply: "Escolha a liga da equipe. Comece pelo que você quer observar no próximo treino.",
    starts: {
      fll: [
        LABTEST,
        { icon: ClipboardCheck, label: "Rubricas", hint: "Avalie antes dos juízes", href: "/fll/rubric" },
        { icon: Target, label: "Estratégia de mesa", hint: "Planeje as saídas do robô", href: "/fll/quickbrick/estrategia" },
        CHECKLIST("fll"),
      ],
      obr: [
        LABTEST,
        { icon: ClipboardCheck, label: "Central da Artística", hint: "Avalie a apresentação", href: "/obr/artistica" },
        { icon: MapIcon, label: "Criador de arenas", hint: "Monte a pista do treino", href: "/obr/quickbrick/criador-de-arenas" },
        CHECKLIST("obr"),
      ],
      ftc: [
        { icon: ClipboardList, label: "Scouting", hint: "Dados das equipes e dos eventos", href: "/ftc/scouting" },
        { icon: Swords, label: "Estratégia da Aliança", hint: "Combine as fases da partida", href: "/ftc/quickbrick/alliance-strategy" },
        { icon: Timer, label: "Teste de ciclo", hint: "Meça cada ciclo do robô", href: "/ftc/cycle-test" },
        CHECKLIST("ftc"),
      ],
      wro: [
        LABTEST,
        { icon: Target, label: "Pontuador", hint: "Compare rodadas com tempo e pontos", href: "/wro/score" },
        { icon: BookOpenCheck, label: "Regras oficiais", hint: "Documentos de cada categoria", href: "/wro/docs" },
        CHECKLIST("wro"),
      ],
      frc: [
        { icon: Timer, label: "Cycle Test", hint: "Meça cada ciclo do robô", href: "/frc/cycle-test" },
        { icon: Target, label: "Pontuador", hint: "Simule a partida e os pontos de ranking", href: "/frc/score" },
        { icon: BookOpenCheck, label: "Manuais e prévias", hint: "O que muda na BIOCORE", href: "/frc/docs" },
        CHECKLIST("frc"),
      ],
    },
    account: "Com a conta, você cria o espaço da equipe, convida os competidores e acompanha metas e treinos.",
  },
  {
    id: "aluno",
    label: "Aluno",
    self: "Recebi uma aula ou prova",
    icon: GraduationCap,
    tone: "secondary",
    reply: "Você não precisa de conta. Tenha à mão o link da aula ou o código da prova.",
    starts: [
      LESSON_ENTRY,
      { icon: KeyRound, label: "Responder uma prova", hint: "Digite o código de 6 caracteres", href: "/prova" },
      { icon: Bot, label: "Programar um robô", hint: "No simulador, com blocos ou C++", href: "/obr/simulador" },
      { icon: BookOpenCheck, label: "Treinar para a Teórica", hint: "Testes da OBR por nível", href: "/obr/teorica/testes" },
    ],
  },
  {
    id: "professor",
    label: "Professor",
    self: "Dou aula de robótica",
    icon: Presentation,
    tone: "secondary",
    reply: "Você prepara a aula aqui e a turma abre por um link, sem criar conta.",
    starts: [
      { icon: Presentation, label: "Criar uma aula", hint: "Escreva, publique e envie o link", href: "/dashboard/ensino/planos", account: true },
      { icon: ClipboardCheck, label: "Criar uma prova", hint: "A turma responde pelo código", href: "/dashboard/ensino/provas", account: true },
      { icon: GraduationCap, label: "Ver uma aula pronta", hint: "Como a turma vê a página", href: "/aula/exemplo" },
      { icon: Compass, label: "Ver o passo a passo", hint: "Publique uma aula de teste", href: "/recursos#aulas" },
    ],
    account: "Para criar aulas e provas, use uma conta do tipo Professor. É grátis.",
  },
  {
    id: "entusiasta",
    label: "Entusiasta",
    self: "Quero conhecer e experimentar",
    icon: Compass,
    tone: "accent",
    reply: "Pode mexer à vontade. Nada aqui pede robô nem conta.",
    starts: [
      { icon: Bot, label: "Programar um robô", hint: "No simulador, com blocos ou C++", href: "/obr/simulador" },
      { icon: Wrench, label: "Montar um robô em 3D", hint: "No Criador de Robôs", href: "/obr/quickbrick/criador-de-robos" },
      { icon: Hexagon, label: "Torque", hint: "Palavras de robótica para descobrir todo dia", href: "/torque" },
      { icon: Newspaper, label: "NECTA", hint: "Notícias e tutoriais", href: "/news" },
    ],
    account: "Com a conta, você guarda projetos e acompanha as ligas que preferir.",
  },
];

export const audienceById = (id: AudienceId) => AUDIENCES.find((a) => a.id === id)!;
export const isAudience = (v: unknown): v is AudienceId => AUDIENCES.some((a) => a.id === v);

export const startsFor = (a: Audience, league: HomeLeague): Start[] => (Array.isArray(a.starts) ? a.starts : a.starts[league]);

/** Os mais abertos do site, à vista antes de qualquer escolha. */
export const QUICK_LINKS = [
  { label: "Pontuar BIOGLOW", href: "/fll/score/bioglow" },
  { label: "Pontuar OBR", href: "/obr/score" },
  { label: "Cronômetro FTC", href: "/ftc/timers/match" },
];
