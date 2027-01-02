import { notFound } from "next/navigation";
import FllSeasonScore from "@/features/leagues/fll/components/FllSeasonScore";
import FrcScore from "@/features/leagues/frc/components/FrcScore";
import WroScore from "@/features/leagues/wro/components/WroScore";

type Props = {
  params: Promise<{ competicao: string; season: string }>;
  searchParams: Promise<{ jogo?: string | string[] }>;
};

/** Pontuador de uma temporada. O layout já conferiu se ela existe na competição. */
export default async function SeasonScorePage({ params, searchParams }: Props) {
  const { competicao, season } = await params;
  if (competicao === "fll") return <FllSeasonScore />;
  if (competicao === "frc") return <FrcScore gameId={season} />;
  if (competicao === "wro") {
    // ?jogo=rm-2026-junior abre a temporada já no jogo.
    const { jogo } = await searchParams;
    const initial = Array.isArray(jogo) ? jogo[0] : jogo;
    return <WroScore key={`${season}-${initial ?? ""}`} season={Number(season)} initialGame={initial} />;
  }
  notFound();
}
