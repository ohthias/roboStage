import { notFound } from "next/navigation";
import { COMPETICOES_COMPONENTES } from "@/features/leagues/shared/lib/competicoes-map";
import { isCompetitionKey } from "@/features/leagues/shared/lib/routes";

export default async function Page({
  params,
}: {
  params: Promise<{ competicao: string }>;
}) {
  const { competicao } = await params;

  // Antes: "Competição não encontrada" com status 200 (soft 404).
  if (!isCompetitionKey(competicao)) notFound();

  const Comp = COMPETICOES_COMPONENTES[competicao].Home;
  return <Comp />;
}
