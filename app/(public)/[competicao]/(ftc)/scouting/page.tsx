import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import RadarApp from "@/features/quickscout/components/radar/RadarApp";
import { SkeletonBlock } from "@/components/stage";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "ftc") return {};
  const description =
    "QuickScout: radar das competições da FIRST Tech Challenge. Encontre eventos no mapa, acompanhe ranking, partidas e alianças e prepare sua estratégia — grátis e sem login.";
  return {
    title: { absolute: "QuickScout — radar competitivo da FTC | RoboStage" },
    description,
    alternates: { canonical: "/ftc/scouting" },
    openGraph: { title: "QuickScout — Encontre. Analise. Conecte.", description, url: "/ftc/scouting", type: "website" },
  };
}

export default async function QuickScoutPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "ftc") notFound();

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <Suspense fallback={<SkeletonBlock className="h-[70vh] w-full" />}>
        <RadarApp />
      </Suspense>
    </main>
  );
}
