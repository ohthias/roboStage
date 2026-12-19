import type { Metadata } from "next";
import { EetHero } from "@/features/emotions/components/home/EetHero";
import {
  BehindCompetition,
  BeyondTeaser,
  CentralMessage,
  ConversationStrip,
  FinalMessage,
  PauseTeaser,
  StoriesTeaser,
} from "@/features/emotions/components/home/HomeSections";
import { listRecentStories } from "@/features/emotions/lib/queries";
import { EET_HERO, EET_TAGLINE } from "@/features/emotions/lib/content";

/** Os relatos novos entram na hora da publicação (revalidatePath) ou, no máximo, em 5 minutos. */
export const revalidate = 300;

const TITLE = `Faz Parte. ${EET_TAGLINE}`;
const DESCRIPTION = `${EET_HERO.subtitle} O Faz Parte é um espaço de reflexão e de histórias sobre a dimensão emocional da robótica competitiva.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["Faz Parte", "sentir faz parte da jornada", "emoções", "robótica competitiva", "relatos", "equipes de robótica", "FLL", "OBR", "FTC"],
  openGraph: { type: "website", title: `${TITLE} | RoboStage`, description: DESCRIPTION, url: "/faz-parte" },
  twitter: { card: "summary_large_image", title: `${TITLE} | RoboStage`, description: DESCRIPTION },
};

export default async function EveryEmotionsTogetherPage() {
  const stories = await listRecentStories(3);
  return (
    <>
      <EetHero />
      <CentralMessage />
      <BehindCompetition />
      <StoriesTeaser stories={stories} />
      <PauseTeaser />
      <BeyondTeaser />
      <ConversationStrip />
      <FinalMessage />
    </>
  );
}
