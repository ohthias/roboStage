import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cog } from "lucide-react";
import GearSimulator from "@/features/quickbrick/gear-simulator/components/GearSimulator";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  return {
    title: "Simulador de Engrenagens | QuickBrick Studio",
    description:
      "Crie, dimensione, conecte, simule e exporte em STL engrenagens de dentes retos com perfil evolvente. Gratuito, sem cadastro e direto no navegador.",
  };
}

export default async function SimuladorDeEngrenagensPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();

  return (
    <div className="px-2 pb-16 sm:px-4 md:px-8">
      <HeaderTool
        NameTool="Simulador de Engrenagens"
        DescriptionTool="CAD paramétrico de engrenagens retas com perfil evolvente: dimensione pelo diâmetro ou pelo módulo, deixe o assistente achar dentes compatíveis, conecte, simule as relações de transmissão e exporte STL para impressão 3D. Gratuito, sem cadastro, tudo no seu navegador."
        IconTool={Cog}
      />
      <div className="mt-6">
        <GearSimulator />
      </div>
    </div>
  );
}
