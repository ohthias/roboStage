import type { Metadata } from "next";
import { Suspense } from "react";

import QuickDoc from "@/features/quickdoc/components/QuickDoc";

type Params = { params: Promise<{ competicao: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const obr = (await params).competicao === "obr";
  const description = obr
    ? "Modelos gratuitos para equipes da OBR: Relatório de Evolução do Robô, conteúdo do pôster, entrevista técnica, ficha do robô, calibração e registro de rodada, em PDF."
    : "Gerador gratuito de documentos para equipes de robótica: fichas de teste, relatórios de falha, atas, checklists de competição e mais, preenchidos ou em branco, em PDF.";
  // A da FTC repete a da FLL: uma URL canônica só, para os buscadores não
  // tratarem como conteúdo duplicado. A da OBR tem modelos próprios.
  const canonical = obr ? "/obr/docs/quickdoc" : "/fll/docs/quickdoc";
  return {
    title: { absolute: obr ? "QuickDoc · Documentos para equipes da OBR | RoboStage" : "QuickDoc · Documentos rápidos para equipes | RoboStage" },
    description,
    alternates: { canonical },
    openGraph: { title: obr ? "QuickDoc para a OBR | RoboStage" : "QuickDoc | RoboStage", description, url: canonical, type: "website" },
  };
}

export default function QuickDocPage() {
  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <Suspense fallback={null}>
        <QuickDoc />
      </Suspense>
    </main>
  );
}
