"use client";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";
import RobotBuilder from "@/features/quickbrick/robot-builder/components/RobotBuilder";
import { Bot } from "lucide-react";

export default function CriadorDeRobosPage() {
  return (
    <div className="px-4 md:px-8">
      <HeaderTool
        NameTool="Criador de Robôs"
        DescriptionTool="Monte seu robô uma vez, em 2D e 3D, com as medidas reais, e use o mesmo robô na arena do Resgate, no palco e nas cenas da Artística. Fica salvo neste navegador, sem conta."
        IconTool={Bot}
      />
      <div className="mt-8 mb-16">
        <RobotBuilder />
      </div>
    </div>
  );
}
