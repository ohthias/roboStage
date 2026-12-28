import { asset } from "@/lib/assets";
import { SeasonCards } from "@/features/leagues/shared/components/SeasonCards";
import type { ScoreSeason } from "@/features/leagues/shared/lib/score-seasons";
import { FRC_SEASONS } from "@/features/leagues/frc/lib/seasons";
import { WRO_SEASONS } from "@/features/leagues/wro/lib/seasons";
import Header from "@/components/layout/Header";
import PontuadorOBR from "@/features/leagues/obr/score/components/Pontuador";
import FtcScore from "@/features/leagues/ftc/components/FtcScore";
import { SEASON } from "@/features/leagues/ftc/lib/biobuzz";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ competicao: string }>;
}) {
  const { competicao } = await params;

  if (competicao === "ftc") {
    return {
      title: { absolute: "Pontuador de treino FTC BIOBUZZ | RoboStage" },
      description:
        "Pontuador de treino da FIRST Tech Challenge (BIOBUZZ 2026/2027): AUTO, TELEOP, FLOWERS, RP e faltas, com cronômetro e histórico de tentativas.",
      alternates: { canonical: "/ftc/score" },
    };
  }

  if (competicao === "obr") {
    return {
      title: { absolute: "Pontuador OBR Resgate | RoboStage" },
      description:
        "Pontuador da OBR Resgate: perigos do trajeto, checkpoints, vítimas e chegada, com o cronômetro de calibração e round.",
      alternates: { canonical: "/obr/score" },
    };
  }

  if (competicao === "frc") {
    return {
      title: { absolute: "Pontuadores da FRC por temporada | RoboStage" },
      description:
        "Pontuadores da FIRST Robotics Competition: REBUILT 2026, REEFSCAPE 2025 e CRESCENDO 2024, com as duas alianças, faltas, pontos de ranking e cronômetro.",
      alternates: { canonical: "/frc/score" },
    };
  }

  if (competicao === "wro") {
    return {
      title: { absolute: "Pontuadores da WRO por temporada | RoboStage" },
      description:
        "Pontuadores da WRO: Smart Warehouse da Future Engineers 2027 e as mesas da RoboMission de 2026, 2025 e 2024, com cronômetro e rodadas salvas.",
      alternates: { canonical: "/wro/score" },
    };
  }

  return {
    title: "FLL Score",
    description:
      "Pontuador da FIRST LEGO League (FLL) para calcular a pontuação da sua equipe.",
  };
}

const FLL_SEASONS: ScoreSeason[] = [
  {
    slug: "bioglow",
    title: "BIOGLOW",
    description:
      "Descubra a vibração dos ecossistemas do mundo natural e como a ciência pode ajudar a preservá-los.",
    image: asset("/images/seasons/fll/bioglow_logo_founders_edition.webp"),
    period: "2026–2027",
    current: true,
    accent: "secondary",
  },
  {
    slug: "unearthed",
    title: "UNEARTHED",
    description:
      "Descubra o passado para construir o futuro através da arqueologia e tecnologia.",
    image: asset("/images/seasons/fll/Unearthed.webp"),
    period: "2025–2026",
    accent: "primary",
  },
  {
    slug: "submerged",
    title: "SUBMERGED",
    description:
      "Explore os oceanos e desenvolva soluções para proteger nossos ecossistemas aquáticos.",
    image: asset("/images/seasons/fll/Submerged.webp"),
    period: "2024–2025",
    accent: "secondary",
  },
  {
    slug: "masterpiece",
    title: "MASTERPIECE",
    description:
      "Celebre a criatividade, arte e inovação através da tecnologia.",
    image: asset("/images/seasons/fll/Masterpiece.png"),
    period: "2023–2024",
    accent: "accent",
  },
];

const SEASON_LISTS: Record<string, { nome: string; seasons: ScoreSeason[] }> = {
  fll: { nome: "FLL", seasons: FLL_SEASONS },
  wro: { nome: "WRO", seasons: WRO_SEASONS },
  frc: { nome: "FRC", seasons: FRC_SEASONS },
};

export default async function ScorePage({
  params,
}: {
  params: Promise<{ competicao: string }>;
}) {
  const { competicao } = await params;

  if (competicao === "ftc") {
    return (
      <main id="conteudo" className="min-h-screen bg-base-100">
        <FtcScore />
      </main>
    );
  }

  if (competicao === "obr") {
    return (
      <div className="min-h-screen bg-base-100">
        <PontuadorOBR />
      </div>
    );
  }

  const { nome, seasons } = SEASON_LISTS[competicao] ?? SEASON_LISTS.fll;

  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-12 px-4 pb-24 pt-8">
      <Header
        type="Pontuador"
        name="Pontuadores da"
        highlight={nome}
        description="Escolha uma temporada. E comece a calcular a pontuação da sua equipe."
      />
      <SeasonCards competicao={nome.toLowerCase()} seasons={seasons} />
    </main>
  );
}
