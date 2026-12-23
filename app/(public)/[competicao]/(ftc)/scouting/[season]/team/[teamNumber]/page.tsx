import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import TeamProfileApp from "@/features/quickscout/components/teams/TeamProfileApp";
import { teamParamsSchema } from "@/features/quickscout/lib/schemas";
import { PageLoading } from "@/features/quickscout/components/shared/PageLoading";

type Params = { params: Promise<{ competicao: string; season: string; teamNumber: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await params;
  const r = teamParamsSchema.safeParse({ season: p.season, teamNumber: p.teamNumber });
  if (p.competicao !== "ftc" || !r.success) return {};
  return {
    title: { absolute: `Equipe ${r.data.teamNumber} · ${r.data.season} — QuickScout | RoboStage` },
    description: `Histórico competitivo, resultados, indicadores e premiações da equipe ${r.data.teamNumber} da FTC na temporada.`,
    alternates: { canonical: `/ftc/scouting/${r.data.season}/team/${r.data.teamNumber}` },
  };
}

export default async function TeamPage({ params }: Params) {
  const p = await params;
  if (p.competicao !== "ftc") notFound();
  const r = teamParamsSchema.safeParse({ season: p.season, teamNumber: p.teamNumber });
  if (!r.success) notFound();
  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      <Suspense fallback={<PageLoading label="Abrindo o perfil da equipe…" layout="profile" />}>
        <TeamProfileApp season={r.data.season} team={r.data.teamNumber} />
      </Suspense>
    </main>
  );
}
