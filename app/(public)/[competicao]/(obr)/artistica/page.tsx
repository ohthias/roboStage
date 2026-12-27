import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArtisticaHub from "@/features/leagues/obr/artistica/components/ArtisticaHub";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  const title = "Central da Artística | OBR | RoboStage";
  const description =
    "Robótica Artística da OBR para competidores, técnicos e organizadores: fichas de 2026, ensaios cronometrados, cronograma e classificação.";
  return { title: { absolute: title }, description, alternates: { canonical: "/obr/artistica" }, openGraph: { title, description, url: "/obr/artistica" } };
}

export default async function Page({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();
  return <ArtisticaHub />;
}
