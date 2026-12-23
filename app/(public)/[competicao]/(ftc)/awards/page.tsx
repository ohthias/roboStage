import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy } from "lucide-react";

import { Card, DisplayHeading, StickerTag, Text } from "@/components/stage";
import AwardExplorer from "@/features/leagues/ftc/awards/components/AwardExplorer";
import {
  CURRENT_AWARD_SEASON,
  getAwardSeason,
} from "@/features/leagues/ftc/awards/lib/awards";
import Header from "@/components/layout/Header";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "ftc") return {};
  const description =
    "Conheça os prêmios da FIRST Tech Challenge na temporada BIOBUZZ: critérios oficiais explicados, exemplos de evidências, checklist de preparação e perguntas para ensaiar a entrevista.";
  return {
    title: { absolute: "Award Explorer: prêmios da FTC BIOBUZZ | RoboStage" },
    description,
    alternates: { canonical: "/ftc/awards" },
    openGraph: {
      title: "Award Explorer | RoboStage",
      description,
      url: "/ftc/awards",
      type: "website",
    },
  };
}

export default async function AwardsPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "ftc") notFound();
  const season = getAwardSeason(CURRENT_AWARD_SEASON)!;

  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <Header
        type="Awards"
        name="Award"
        highlight="Explorer"
        description="Conheça os prêmios da FIRST Tech Challenge na temporada BIOBUZZ: critérios oficiais explicados, exemplos de evidências, checklist de preparação e perguntas para ensaiar a entrevista."
      />

      <AwardExplorer seasonKey={season.key} />
    </main>
  );
}
