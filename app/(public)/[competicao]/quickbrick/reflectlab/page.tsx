import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScanLine } from "lucide-react";
import ReflectLab from "@/features/quickbrick/reflectlab/components/ReflectLab";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "obr") return {};
  return {
    title: "ReflectLab | QuickBrick Studio",
    description:
      "Conecte o robô por USB e teste, em tempo real, os sensores de refletância sobre branco, preto e verde. Calibração guiada, inversão lógica, gráfico e código Arduino. Gratuito, sem cadastro e direto no navegador.",
  };
}

export default async function ReflectLabPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "obr") notFound();

  return (
    <div className="px-2 pb-16 sm:px-4 md:px-8">
      <HeaderTool
        NameTool="ReflectLab"
        DescriptionTool="Laboratório de sensores de refletância: conecte o robô pelo USB, veja cada sensor reagir ao branco, ao preto e ao verde em tempo real e calibre limiares e inversões antes de programar o seguidor de linha. Gratuito, sem cadastro, tudo no seu navegador. Sem robô? Use a demonstração."
        IconTool={ScanLine}
      />
      <div className="mt-6">
        <ReflectLab />
      </div>
    </div>
  );
}
