"use client";

import dynamic from "next/dynamic";
import { Puzzle } from "lucide-react";
import { ToolSpinner } from "@/components/kit";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";

// as arenas ficam no navegador: sem elas não há o que desenhar no servidor
const ArenaBuilder = dynamic(() => import("@/features/quickbrick/arena-builder/components/ArenaBuilder"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[60vh] place-items-center">
      <ToolSpinner size="md" aria-label="Abrindo a arena" />
    </div>
  ),
});

export default function CriadorDeArenasPage() {
  return (
    <div className="px-4 pb-16 md:px-8">
      <HeaderTool
        NameTool="Criador de Arenas"
        DescriptionTool="Trace o percurso, ponha os elementos, confira as regras e rode seu robô na mesma arena. Fica salvo neste navegador."
        IconTool={Puzzle}
        compact
      />
      <div className="mt-4">
        <ArenaBuilder />
      </div>
    </div>
  );
}
