"use client";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";
import StageDesigner from "@/features/quickbrick/stage-design/components/StageDesigner";
import { Building2 } from "lucide-react";

export default function DesignDePalcosPage() {
  return (
    <div className="px-4 md:px-8">
      <HeaderTool
        NameTool="Design de palcos"
        DescriptionTool="Monte o palco da OBR Robótica Artística em 2D e 3D: plataformas, paredes, painéis, rampas, cenografia, pistas de seguidor de linha (ou importadas do Criador de Arenas), marcações, áreas de entrada e saída, iluminação e posições iniciais. Tudo fica salvo neste navegador, sem conta, e o palco abre direto no Criador de cenas e apresentações."
        IconTool={Building2}
      />
      <div className="mt-8 mb-16">
        <StageDesigner />
      </div>
    </div>
  );
}
