import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileChartColumn } from "lucide-react";
import DebugDeckLoader from "@/features/quickbrick/debug-deck/components/DebugDeckLoader";
import HeaderTool from "@/features/quickbrick/shared/components/HeaderTool";

type Params = { params: Promise<{ competicao: string }> };

const DESCRIPTION =
  "Bancada virtual de logs e telemetria da FTC: importe o robotControllerLog, o Logcat do Android Studio ou um CSV de telemetria, filtre eventos, agrupe erros recorrentes, veja gráficos e monte o relatório de diagnóstico. Gratuito, sem cadastro e processado só no navegador.";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (competicao !== "ftc") return {};
  return {
    title: { absolute: "DebugDeck — logs e telemetria | FTC | QuickBrick Studio" },
    description: DESCRIPTION,
    keywords: ["FTC", "logcat", "robotControllerLog", "telemetria", "diagnóstico", "Control Hub", "QuickBrick Studio"],
    alternates: { canonical: "/ftc/quickbrick/debug-deck" },
    openGraph: { title: "DebugDeck | RoboStage", description: DESCRIPTION, url: "/ftc/quickbrick/debug-deck", type: "website" },
  };
}

export default async function DebugDeckPage({ params }: Params) {
  const { competicao } = await params;
  if (competicao !== "ftc") notFound();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-8">
      <HeaderTool
        NameTool="DebugDeck"
        DescriptionTool="Do erro à evidência. Da evidência à solução. Importe o log do robô, encontre o erro, entenda o contexto, compare com a telemetria e documente a possível solução em poucos minutos."
        IconTool={FileChartColumn}
      />
      <div className="mt-6">
        <DebugDeckLoader />
      </div>
    </div>
  );
}
