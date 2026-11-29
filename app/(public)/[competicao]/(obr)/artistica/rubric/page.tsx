import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArtisticaInterviewRubric from "@/features/rubric/components/obr/ArtisticaInterviewRubric";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  const description =
    "Rubrica de preparação para a entrevista técnica da OBR Robótica Artística: escolha os quatro recursos, autoavalie a equipe e ensaie com o cronômetro de 10 minutos.";
  return {
    title: { absolute: "Ensaio da Entrevista · Robótica Artística | OBR | RoboStage" },
    description,
    alternates: { canonical: "/obr/artistica/rubric" },
    openGraph: { title: "Ensaio da Entrevista · OBR Artística | RoboStage", description, url: "/obr/artistica/rubric" },
  };
}

export default async function Page({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();
  return <ArtisticaInterviewRubric />;
}
