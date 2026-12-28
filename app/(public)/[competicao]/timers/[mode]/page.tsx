import type { Metadata } from "next";
import { notFound } from "next/navigation";

import RobotGame from "@/features/timers/components/views/RobotGame";
import { JudgingRoom } from "@/features/timers/components/views/JudgingRoom";
import { CustomTimer } from "@/features/timers/components/views/CustomTimer";
import { ObrRound } from "@/features/timers/components/views/ObrRound";
import { FtcMatch } from "@/features/timers/components/views/FtcMatch";
import { Pomodoro } from "@/features/timers/components/views/Pomodoro";
import { ArtisticaStage } from "@/features/timers/components/views/ArtisticaStage";
import { MultiTimer } from "@/features/timers/components/views/MultiTimer";
import { FrcMatchTimer } from "@/features/leagues/frc/components/FrcMatchTimer";
import { WroTimer } from "@/features/leagues/wro/components/WroTimer";
import { isWroTimer } from "@/features/leagues/wro/lib/timers";
import { getTimers } from "@/features/timers/lib/config";

type Props = {
  params: Promise<{
    competicao: string;
    mode: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competicao, mode } = await params;
  const timer = getTimers(competicao).find((t) => t.slug === mode);
  if (!timer) return {};
  if (mode === "multi") {
    return {
      title: "MultiTimer | Timers | RoboStage",
      description:
        "Controle vários cronômetros e contagens regressivas simultaneamente, organize seus treinamentos e acompanhe diferentes atividades em um único painel. Vários tempos. Um só controle.",
    };
  }
  return { title: `${timer.title} | Timers | RoboStage`, description: timer.description };
}

export default async function TimerPage({ params }: Props) {
  const { competicao, mode } = await params;

  // só libera modos cadastrados para a competição
  if (!getTimers(competicao).some((t) => t.slug === mode)) notFound();

  const backHref = `/${competicao}/timers`;

  if (competicao === "frc" && mode === "match") return <FrcMatchTimer backHref={backHref} />;
  if (isWroTimer(mode)) return <WroTimer mode={mode} backHref={backHref} />;

  switch (mode) {
    case "robot-game":
      return <RobotGame />;

    case "judging":
      return <JudgingRoom />;

    case "custom":
      return <CustomTimer backHref={backHref} />;

    case "round":
      return <ObrRound backHref={backHref} />;

    case "match":
      return <FtcMatch backHref={backHref} />;

    case "pomodoro":
      return <Pomodoro backHref={backHref} />;

    case "artistica":
      return <ArtisticaStage backHref={backHref} />;

    case "multi":
      return <MultiTimer backHref={backHref} />;

    default:
      notFound();
  }
}
