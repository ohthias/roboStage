import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ScrollProgress } from "@/components/stage";
import { CoreBeliefs } from "./CoreBeliefs";
import { EcosystemSection } from "./EcosystemSection";
import { ManifestoClosing } from "./ManifestoClosing";
import { ManifestoHero } from "./ManifestoHero";
import { ManifestoSection } from "./ManifestoSection";
import { MethodologySection } from "./MethodologySection";
import "./esm.css";

/**
 * Every Stage Matters — a filosofia do RoboStage.
 * Ordem fixa: filosofia (hero, manifesto, princípios) antes da metodologia,
 * depois o ecossistema e o fechamento. Página estática; só o ciclo, o filtro
 * do ecossistema e as trajetórias rodam no cliente.
 */
export function EveryStageMattersPage() {
  return (
    <>
      <Navbar />
      <ScrollProgress />
      <main className="esm-page overflow-x-clip bg-base-100">
        <ManifestoHero />
        <ManifestoSection />
        <CoreBeliefs />
        <MethodologySection />
        <EcosystemSection />
        <ManifestoClosing />
      </main>
      <Footer />
    </>
  );
}
