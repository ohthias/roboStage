"use client";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";
import RobotBuilder from "@/features/quickbrick/robot-builder/components/RobotBuilder";
import { Bot } from "lucide-react";

export default function CriadorDeRobosPage() {
  return (
    <div className="px-4 md:px-8">
      <HeaderTool
        NameTool="Criador de Robôs"
        DescriptionTool="Monte com peças reais, teste na rampa e leve o mesmo robô para o simulador, a arena e o palco. Fica salvo neste navegador."
        IconTool={Bot}
        compact
      />
      <div className="mt-4 mb-16">
        <RobotBuilder />
      </div>
    </div>
  );
}
