"use client";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";
import StageMotion from "@/features/quickbrick/stage-map/components/StageMotion";
import { Theater } from "lucide-react";

export default function MapaDePalcoPage() {
  return (
    <div className="px-4 md:px-8">
      <HeaderTool
        NameTool="Criador de cenas e apresentações"
        DescriptionTool="Estação de direção artística da OBR Robótica Artística: storyboard, coreografia de robôs e integrantes com keyframes e trajetórias, timeline sincronizada com a música, roteiro, cues, ensaio virtual em 2D e 3D, detecção de colisões e verificação das regras de 2026 (tempo de 1:30 a 5:00, janela de 7 min, os 4 recursos, robôs começando no palco). Gratuito, sem conta e salvo neste navegador; o palco vem do Design de palcos."
        IconTool={Theater}
      />
      <div className="mt-8 mb-16">
        <StageMotion />
      </div>
    </div>
  );
}
