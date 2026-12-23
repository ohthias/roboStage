import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import CompetitionApp from "@/features/quickscout/components/competition/CompetitionApp";
import { eventParamsSchema } from "@/features/quickscout/lib/schemas";
import { PageLoading } from "@/features/quickscout/components/shared/PageLoading";

type Params = { params: Promise<{ competicao: string; season: string; eventCode: string }> };

async function parse(params: Params["params"]) {
  const p = await params;
  if (p.competicao !== "ftc") notFound();
  const r = eventParamsSchema.safeParse({ season: p.season, eventCode: p.eventCode });
  if (!r.success) notFound();
  return r.data;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await params;
  const r = eventParamsSchema.safeParse({ season: p.season, eventCode: p.eventCode });
  if (p.competicao !== "ftc" || !r.success) return {};
  const { season, eventCode } = r.data;
  return {
    title: { absolute: `${eventCode} · ${season} — QuickScout | RoboStage` },
    description: `Partidas, ranking, equipes, alianças e análises do evento ${eventCode} da FTC no QuickScout.`,
    alternates: { canonical: `/ftc/scouting/${season}/event/${eventCode}` },
  };
}

export default async function EventPage({ params }: Params) {
  const { season, eventCode } = await parse(params);
  return (
    <main id="conteudo" className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      <Suspense fallback={<PageLoading label="Abrindo a competição…" layout="competition" />}>
        <CompetitionApp season={season} code={eventCode} />
      </Suspense>
    </main>
  );
}
