import type { ScoreSeason } from "@/features/leagues/shared/lib/score-seasons";

/** Temporadas com pontuador, da mais nova para a mais antiga. O slug é o ano. */
export const WRO_SEASONS: ScoreSeason[] = [
  { slug: "2027", title: "The Future of Work", period: "2027", mark: "27", accent: "secondary", description: "O Smart Warehouse da Future Engineers. As mesas da RoboMission entram quando as regras saírem.", current: true },
  { slug: "2026", title: "Robots Meet Culture", period: "2026", mark: "26", accent: "primary", description: "Robot Rockstars, Heritage Heroes e Mosaic Masters: música, patrimônio e mosaicos na RoboMission." },
  { slug: "2025", title: "The Future of Robots", period: "2025", mark: "25", accent: "accent", description: "Satellites at Work, Mars Exploration e Rocket Assembly: a RoboMission foi para o espaço." },
  { slug: "2024", title: "Earth Allies", period: "2024", mark: "24", accent: "secondary", description: "Sustainable Farming, Green City e Force of Nature: agricultura, cidade verde e reconstrução." },
];
