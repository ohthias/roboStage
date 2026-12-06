import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SeguidorDeLinhaPage, seguidorDeLinhaMetadata } from "@/features/leagues/obr/bug/seguidor-de-linha/components/SeguidorDeLinhaPage";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  return competicao === "obr" ? seguidorDeLinhaMetadata : {};
}

export default async function Page({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();
  return <SeguidorDeLinhaPage />;
}
