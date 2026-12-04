import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gamepad2 } from "lucide-react";
import GamepadToolLoader from "@/features/quickbrick/gamepad/components/GamepadToolLoader";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";

type Params = { params: Promise<{ competicao: string }> };

const DESCRIPTION =
  "Bancada virtual de controles da FTC: conecte o gamepad por USB ou Bluetooth, veja botões, gatilhos e analógicos em tempo real, diagnostique desvios com deadzone virtual e monte a ficha de comandos dos pilotos. Gratuito, sem cadastro, direto no navegador.";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "ftc") return {};
  return {
    title: { absolute: "Na Mão — teste de controles | FTC | QuickBrick Studio" },
    description: DESCRIPTION,
    alternates: { canonical: "/ftc/quickbrick/gamepad" },
    openGraph: { title: "Na Mão | RoboStage", description: DESCRIPTION, url: "/ftc/quickbrick/gamepad", type: "website" },
  };
}

export default async function GamepadPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "ftc") notFound();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-8">
      <HeaderTool
        NameTool="Na Mão"
        DescriptionTool="Conecte. Teste. Assuma o controle. Ligue o gamepad, veja cada botão, gatilho e analógico reagir em tempo real, confira possíveis desvios e organize os comandos do Gamepad 1 e do Gamepad 2."
        IconTool={Gamepad2}
      />
      <div className="mt-6">
        <GamepadToolLoader />
      </div>
    </div>
  );
}
