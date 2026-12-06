import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Route } from "lucide-react";
import AllianceStrategyLoader from "@/features/quickbrick/alliance-strategy/components/AllianceStrategyLoader";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";

type Params = { params: Promise<{ competicao: string }> };

const DESCRIPTION =
  "Prancheta tática da FTC BIOBUZZ: posicione os robôs da aliança na arena, desenhe trajetórias, marque objetivos, planeje cada fase da partida, reproduza a jogada e apresente o briefing ao parceiro. Gratuito, sem cadastro, salvo no seu aparelho.";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "ftc") return {};
  return {
    title: { absolute: "Estratégia da Aliança | FTC BIOBUZZ | QuickBrick Studio" },
    description: DESCRIPTION,
    alternates: { canonical: "/ftc/quickbrick/alliance-strategy" },
    openGraph: {
      title: "Estratégia da Aliança | RoboStage",
      description: DESCRIPTION,
      url: "/ftc/quickbrick/alliance-strategy",
      type: "website",
    },
  };
}

export default async function AllianceStrategyPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "ftc") notFound();

  return (
    <div className="px-2 pb-16 sm:px-4 md:px-8">
      <HeaderTool
        NameTool="Estratégia da Aliança"
        DescriptionTool="Planeje no campo. Combine as jogadas. Entre em sintonia. Escolha a cor da aliança, posicione os dois robôs, desenhe as trajetórias de cada fase e mostre o briefing ao parceiro antes da partida."
        IconTool={Route}
      />
      <div className="mt-6">
        <Suspense fallback={null}>
          <AllianceStrategyLoader />
        </Suspense>
      </div>
    </div>
  );
}
