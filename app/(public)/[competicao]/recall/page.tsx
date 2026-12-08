import { notFound } from "next/navigation";
import RecallApp from "@/features/flashqa/components/RecallApp";
import { RECALL_MODES, isRecallCompetition } from "@/features/flashqa/lib/modes";
import { categorySlug } from "@/features/flashqa/types";

type Props = {
  params: Promise<{ competicao: string }>;
  searchParams: Promise<{ tema?: string | string[] }>;
};

export default async function RecallPage({ params, searchParams }: Props) {
  const { competicao } = await params;
  if (!isRecallCompetition(competicao)) notFound();

  // ?tema=robotica-artistica abre o Recall com o tema já escolhido.
  const { tema } = await searchParams;
  const slug = Array.isArray(tema) ? tema[0] : tema;
  const initialCategory = slug ? RECALL_MODES[competicao].categories.find((c) => categorySlug(c) === slug) : undefined;

  return <RecallApp key={`${competicao}-${initialCategory ?? ""}`} competicao={competicao} initialCategory={initialCategory} />;
}
