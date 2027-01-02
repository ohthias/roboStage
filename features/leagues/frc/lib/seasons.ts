import { asset } from "@/lib/assets";
import type { ScoreSeason } from "@/features/leagues/shared/lib/score-seasons";

/**
 * Temporadas da FRC, da mais nova para a mais antiga. O slug é o id do jogo em
 * `games.ts`. Quando a BIOCORE ganhar o jogo dela, tire o `soon`.
 */
export const FRC_SEASONS: ScoreSeason[] = [
  { slug: "biocore", image: asset("/images/seasons/frc/biocore.webp"), title: "BIOCORE", period: "2027", mark: "27", accent: "accent", description: "O jogo é revelado no kickoff, em 9 de janeiro de 2027. Por enquanto, veja como se preparar.", soon: { href: "/frc#biocore", label: "Preparar a temporada" } },
  { slug: "rebuilt", image: asset("/images/seasons/frc/rebuilt.webp"), title: "REBUILT", period: "2026", mark: "26", accent: "primary", description: "FUEL no HUB enquanto ele está ativo e robôs escalando a TOWER no fim.", current: true },
  { slug: "reefscape", image: asset("/images/seasons/frc/reefscape.webp"), title: "REEFSCAPE", period: "2025", mark: "25", accent: "secondary", description: "CORAL nos quatro níveis do recife, ALGAE no processador ou na rede e a barca no fim." },
  { slug: "crescendo", image: asset("/images/seasons/frc/crescendo.webp"), title: "CRESCENDO", period: "2024", mark: "24", accent: "accent", description: "NOTES no AMP e no SPEAKER, amplificação e robôs pendurados no palco." },
];
