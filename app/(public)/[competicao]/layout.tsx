import { Navbar } from "@/components/layout/Navbar";
import { isCompetitionKey } from "@/features/leagues/shared/lib/routes";
import { notFound } from "next/navigation";

import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";

interface PageProps {
  params: Promise<{
    competicao: string;
  }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { competicao } = await params;

  switch (competicao) {
    case "fll":
      return {
        title: "FIRST LEGO League",
        description:
          "Gerencie sua equipe FLL: missões, projetos de inovação, testes e torneios.",
      };

    case "ftc":
      return {
        title: "FIRST Tech Challenge",
        description: "Gestão completa para equipes FTC.",
      };

    case "obr":
      return {
        title: "Olimpíada Brasileira de Robótica",
        description: "Gestão completa para equipes OBR.",
      };

    case "wro":
      return {
        title: "World Robot Olympiad (WRO)",
        description:
          "WRO 2027, The Future of Work: categorias por ano de nascimento, datas, pontuador do Smart Warehouse, timers, documentos e preparação.",
      };

    case "frc":
      return {
        title: "FRC · FIRST Robotics Competition",
        description:
          "FRC no RoboStage: preparação para a BIOCORE 2027, pontuador, cronômetro da partida, documentos, prêmios e os regionais do Brasil.",
      };

    default:
      // Competição inexistente: a página vira 404 (o layout chama notFound()).
      return { title: "Página não encontrada", robots: { index: false } };
  }
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ competicao: string }>;
}) {
  const { competicao } = await params;

  // hasOwnProperty: `COMPETICOES["constructor"]` também era "truthy".
  if (!isCompetitionKey(competicao)) notFound();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      {children}
      <Footer />
    </div>
  );
}
