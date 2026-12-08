import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isCompetitionRouteAllowed } from "@/features/leagues/shared/lib/routes";

type Props = {
  params: Promise<{
    competicao: string;
    season: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competicao, season } = await params;
  if (!isCompetitionRouteAllowed(competicao, "score/[season]", { season })) return {};

  const seasonFormatted = season.toUpperCase();

  return {
    title: `${seasonFormatted} | RoboStage`,
    description: `Pontuador da temporada ${seasonFormatted} da FLL`,
  };
}

/**
 * Só as temporadas com pontuador (`FLL_SCORE_SEASONS`). Antes qualquer valor
 * abria o pontuador da SUBMERGED com outro nome no título (`/fll/score/xyz`,
 * `/obr/score/bioglow`) e status 200.
 */
export default async function FllScoreLayout({
  children,
  params,
}: Props & {
  children: React.ReactNode;
}) {
  const { competicao, season } = await params;
  if (!isCompetitionRouteAllowed(competicao, "score/[season]", { season })) notFound();

  return <section className="min-h-screen bg-base-100">{children}</section>;
}
