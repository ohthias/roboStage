"use client";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";
import StageDesigner from "@/features/quickbrick/stage-design/components/StageDesigner";
import { Building2 } from "lucide-react";

export default function DesignDePalcosPage() {
  return (
    <div className="px-4 md:px-8">
      <HeaderTool
        NameTool="Design de palcos"
        DescriptionTool="Monte o palco da OBR Artística em 2D e 3D, nas medidas da Estadual ou da Nacional: cenário, marcações, pistas e luz. Fica salvo neste navegador e abre direto no Criador de cenas."
        IconTool={Building2}
      />
      <div className="mt-8 mb-16">
        <StageDesigner />
      </div>
    </div>
  );
}
