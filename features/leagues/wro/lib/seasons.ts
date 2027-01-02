import { asset } from "@/lib/assets";
import type { ScoreSeason } from "@/features/leagues/shared/lib/score-seasons";

/** Temporadas com pontuador, da mais nova para a mais antiga. O slug é o ano. */
export const WRO_SEASONS: ScoreSeason[] = [
  { slug: "2027", title: "The Future of Work", period: "2027", mark: "27", accent: "secondary", description: "O Smart Warehouse da Future Engineers. As mesas da RoboMission entram quando as regras saírem.", current: true },
  { slug: "2026", image: asset("/images/seasons/wro/robots-meet-culture.webp"), title: "Robots Meet Culture", period: "2026", mark: "26", accent: "primary", description: "As mesas da RoboMission (Robot Rockstars, Heritage Heroes e Mosaic Masters), o carro autônomo e a RoboSports." },
  { slug: "2025", image: asset("/images/seasons/wro/the-future-of-robots.webp"), title: "The Future of Robots", period: "2025", mark: "25", accent: "accent", description: "As mesas da RoboMission (Satellites at Work, Mars Exploration e Rocket Assembly), o carro autônomo e a RoboSports." },
  { slug: "2024", image: asset("/images/seasons/wro/earth-allies.webp"), title: "Earth Allies", period: "2024", mark: "24", accent: "secondary", description: "As mesas da RoboMission (Sustainable Farming, Green City e Force of Nature), o carro autônomo e a RoboSports." },
];
