import type { LucideIcon } from "lucide-react";
import { BookOpen, Bot, Clock, Coffee, Drama, Flag, Hexagon, LayoutGrid, Presentation, Trophy, Volleyball, Warehouse } from "lucide-react";
import type { WroTimerMode } from "@/features/leagues/wro/lib/timers";

export type TimerMode = "robot-game" | "judging" | "custom" | "round" | "match" | "pomodoro" | "artistica" | "multi" | WroTimerMode;

export type TimerOption = {
  slug: TimerMode;
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  /** Selo "Novo" no catálogo. */
  isNew?: boolean;
};

const CUSTOM: TimerOption = {
  slug: "custom",
  title: "Timer Ajustável",
  description:
    "Timer personalizável para treinos, apresentações ou qualquer outra necessidade.",
  icon: Clock,
  color: "success",
};

/** Timers disponíveis por competição. */
export const TIMERS_BY_COMPETITION: Record<string, TimerOption[]> = {
  fll: [
    {
      slug: "robot-game",
      title: "Round do Robô",
      description:
        "Timer de rodada oficial para competições FLL, com contagem regressiva, alertas sonoros e visuais.",
      icon: Trophy,
      color: "primary",
    },
    {
      slug: "judging",
      title: "Sala de Avaliação",
      description:
        "Controle completo do tempo de Entrada, Apresentação, Perguntas e Feedback.",
      icon: BookOpen,
      color: "secondary",
    },
    CUSTOM,
  ],
  ftc: [
    {
      slug: "match",
      title: "Partida BIOBUZZ",
      description:
        "0:30 de AUTO, 0:08 de transição e 2:00 de TELEOP, com avisos de 1:00 (FLOWERS e NECTAR) e 0:20, contador de TIPs e modos de treino.",
      icon: Hexagon,
      color: "primary",
    },
    {
      slug: "pomodoro",
      title: "Pomodoro",
      description:
        "Blocos de foco com pausas curtas e longas para as sessões de estudo e de programação da equipe.",
      icon: Coffee,
      color: "accent",
    },
    {
      slug: "multi",
      title: "MultiTimer",
      description:
        "Controle vários cronômetros e contagens regressivas simultaneamente em um painel personalizável.",
      icon: LayoutGrid,
      color: "info",
      isNew: true,
    },
    CUSTOM,
  ],
  obr: [
    {
      slug: "round",
      title: "Round de Competição",
      description:
        "2min de calibração seguidos de 5min de round. Marque desistências de checkpoint e retire 1min a cada uma.",
      icon: Flag,
      color: "primary",
    },
    {
      slug: "artistica",
      title: "Palco da Artística",
      description:
        "7min de palco, do chamado ao palco limpo. Apresentação de 1:30 a 5:00, com reinícios, intervenções e descontos.",
      icon: Drama,
      color: "secondary",
    },
    {
      slug: "pomodoro",
      title: "Pomodoro",
      description:
        "Blocos de foco com pausas curtas e longas para as sessões de estudo e de programação da equipe.",
      icon: Coffee,
      color: "accent",
    },
    CUSTOM,
  ],
  frc: [
    {
      slug: "match",
      title: "Partida da FRC",
      description: "20 s de AUTO e 2:20 de TELEOP, com aviso a cada turno e a aliança que está com o HUB ativo. Regras de 2026.",
      icon: Trophy,
      color: "primary",
      isNew: true,
    },
    {
      slug: "pomodoro",
      title: "Pomodoro",
      description:
        "Blocos de foco com pausas curtas e longas para as sessões de estudo e de programação da equipe.",
      icon: Coffee,
      color: "accent",
    },
    {
      slug: "multi",
      title: "MultiTimer",
      description:
        "Controle vários cronômetros e contagens regressivas simultaneamente em um painel personalizável.",
      icon: LayoutGrid,
      color: "info",
    },
    CUSTOM,
  ],
  wro: [
    {
      slug: "robomission",
      title: "Rodada RoboMission",
      description: "2 minutos por rodada, com avisos sonoros e contagem dos 5 segundos finais.",
      icon: Bot,
      color: "primary",
    },
    {
      slug: "warehouse",
      title: "Rodada Smart Warehouse",
      description: "Os 3 minutos da Future Engineers 2027, para as faixas Senior e Advanced.",
      icon: Warehouse,
      color: "info",
      isNew: true,
    },
    {
      slug: "robosports",
      title: "Partida RoboSports",
      description: "Sorteia a duração da partida, entre 1 e 2 minutos, como no Double Tennis.",
      icon: Volleyball,
      color: "secondary",
    },
    {
      slug: "innovators",
      title: "Apresentação aos juízes",
      description: "5 minutos de apresentação e 5 de perguntas, para a Future Innovators.",
      icon: Presentation,
      color: "accent",
    },
    CUSTOM,
  ],
};

export function getTimers(competicao: string): TimerOption[] {
  // hasOwnProperty: `TIMERS_BY_COMPETITION["constructor"]` devolvia a função Object.
  return Object.prototype.hasOwnProperty.call(TIMERS_BY_COMPETITION, competicao) ? TIMERS_BY_COMPETITION[competicao] : [];
}
