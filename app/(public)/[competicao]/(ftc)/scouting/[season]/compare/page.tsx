import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import CompareApp from "@/features/quickscout/components/teams/CompareApp";
import { seasonSchema } from "@/features/quickscout/lib/schemas";
import { PageLoading } from "@/features/quickscout/components/shared/PageLoading";

type Params = { params: Promise<{ competicao: string; season: string }> };

export const metadata: Metadata = {
  title: { absolute: "Comparar equipes — QuickScout | RoboStage" },
  description: "Compare de duas a quatro equipes da FTC: autônomo, TeleOp, contribuição ofensiva, consistência e resultados recentes.",
  robots: { index: false },
};

export default async function ComparePage({ params }: Params) {
  const p = await params;
  if (p.competicao !== "ftc") notFound();
  const r = seasonSchema.safeParse(p.season);
  if (!r.success) notFound();
  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
      <Suspense fallback={<PageLoading label="Abrindo o comparador…" layout="profile" />}>
        <CompareApp season={r.data} />
      </Suspense>
    </main>
  );
}
