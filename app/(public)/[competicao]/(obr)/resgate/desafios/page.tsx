import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DesafiosArenaPage, desafiosArenaMetadata } from "@/features/leagues/obr/bug/desafios/components/DesafiosArenaPage";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  return competicao === "obr" ? desafiosArenaMetadata : {};
}

export default async function Page({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();
  return <DesafiosArenaPage />;
}
