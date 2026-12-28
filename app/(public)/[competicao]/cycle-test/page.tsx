import type { Metadata } from "next";

import Header from "@/components/layout/Header";
import CycleTest from "@/features/leagues/ftc/cycle-test/components/CycleTest";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { isCompetitionRouteAllowed, isCompetitionKey } from "@/features/leagues/shared/lib/routes";

type Params = { params: Promise<{ competicao: string }> };

/** Vale para a FTC e a FRC; a guarda do layout devolve 404 nas outras. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (!isCompetitionKey(competicao) || !isCompetitionRouteAllowed(competicao, "cycle-test")) return {};
  const { nome } = COMPETICOES[competicao];
  const description = `Bancada de testes cronometrados para a ${nome}: registre ciclos e falhas com um toque, compare tentativas e acompanhe velocidade, confiabilidade e consistência do robô. Gratuito, sem cadastro e tudo no seu aparelho.`;
  return {
    title: { absolute: `Cycle Test: cronômetro de ciclos | ${nome} | RoboStage` },
    description,
    alternates: { canonical: `/${competicao}/cycle-test` },
    openGraph: { title: "Cycle Test | RoboStage", description, url: `/${competicao}/cycle-test`, type: "website" },
  };
}

export default function CycleTestPage() {
  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <Header
        type="Cycle Test"
        name="Cycle"
        highlight="Test"
        description="Cada ciclo conta. Cada segundo importa. Cronometre ciclos, registre falhas sem parar o teste e compare tentativas para evoluir o robô."
        className="[&>div]:py-7 md:[&>div]:py-9"
      />

      <CycleTest />
    </main>
  );
}
