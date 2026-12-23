import type { Metadata } from "next";
import { Suspense } from "react";

import QuickDoc from "@/features/quickdoc/components/QuickDoc";

const description =
  "Gerador gratuito de documentos para equipes de robótica: fichas de teste, relatórios de falha, atas, checklists de competição e mais, preenchidos ou em branco, em PDF.";

// O QuickDoc é o mesmo nas três competições: uma URL canônica só, para os
// buscadores não tratarem as outras duas como conteúdo duplicado.
const canonical = "/fll/docs/quickdoc";

export const metadata: Metadata = {
  title: { absolute: "QuickDoc · Documentos rápidos para equipes | RoboStage" },
  description,
  alternates: { canonical },
  openGraph: {
    title: "QuickDoc | RoboStage",
    description,
    url: canonical,
    type: "website",
  },
};

export default function QuickDocPage() {
  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <Suspense fallback={null}>
        <QuickDoc />
      </Suspense>
    </main>
  );
}
