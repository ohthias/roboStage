import type { Metadata } from "next";
import { EveryStageMattersPage } from "@/features/institutional/components/every-stage-matters/EveryStageMattersPage";

const TITLE = "Every Stage Matters";
const DESCRIPTION =
  "A filosofia do RoboStage: robótica vai além do robô. Conheça o manifesto, os princípios e a metodologia Every Stage Matters, oito etapas para equipes evoluírem do seu jeito.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["Every Stage Matters", "metodologia", "robótica educacional", "manifesto", "FLL", "OBR", "FTC", "RoboStage"],
  openGraph: {
    type: "article",
    title: `${TITLE} | RoboStage`,
    description: DESCRIPTION,
    url: "/every-stage-matters",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | RoboStage`,
    description: DESCRIPTION,
  },
};

export default function Page() {
  return <EveryStageMattersPage />;
}
