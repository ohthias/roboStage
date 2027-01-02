import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ChapterNav } from "@/features/home/components/ChapterNav";
import { ESM_CHAPTERS } from "@/features/institutional/lib/every-stage-matters";
import { ManifestoChapter } from "./ManifestoChapter";
import { ManifestoClosing } from "./ManifestoClosing";
import { ManifestoHero } from "./ManifestoHero";
import { PathChapter } from "./PathChapter";
import { PracticeChapter } from "./PracticeChapter";
import { TogetherChapter } from "./TogetherChapter";
import "./esm.css";

const NAV = ESM_CHAPTERS.map((c) => ({ id: c.id, number: c.number, label: c.label }));

/**
 * Every Stage Matters, a filosofia do RoboStage, contada em quatro capítulos:
 *
 *   01 Por quê     o manifesto (frase a frase, com "na prática") e os princípios
 *   02 O caminho   as oito etapas, num ciclo interativo só
 *   03 Na prática  comece hoje → um ritual → seu papel → cartões para imprimir
 *   04 Juntos      as vertentes do RoboStage e o fechamento
 *
 * Cada conteúdo aparece uma vez. O detalhe fica a um clique (<details>, abas),
 * a barra de capítulos mostra onde a pessoa está e cada capítulo termina
 * apontando o próximo.
 */
export function EveryStageMattersPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="esm-page overflow-x-clip bg-base-100">
        <ManifestoHero />
        <ChapterNav chapters={NAV} label="Capítulos do manifesto" extra={null} />
        <ManifestoChapter />
        <PathChapter />
        <PracticeChapter />
        <TogetherChapter />
        <ManifestoClosing />
      </main>
      <Footer />
    </>
  );
}
