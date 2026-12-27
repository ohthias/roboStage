"use client";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";
import StageMotion from "@/features/quickbrick/stage-map/components/StageMotion";
import { Theater } from "lucide-react";

export default function MapaDePalcoPage() {
  return (
    <div className="px-4 md:px-8">
      <HeaderTool
        NameTool="Criador de cenas e apresentações"
        DescriptionTool="Planeje a apresentação da OBR Artística: cenas, trajetórias dos robôs e da equipe, música e ensaio em 2D e 3D, com alertas de colisão e das regras de 2026. Fica salvo neste navegador."
        IconTool={Theater}
      />
      <div className="mt-8 mb-16">
        <StageMotion />
      </div>
    </div>
  );
}
