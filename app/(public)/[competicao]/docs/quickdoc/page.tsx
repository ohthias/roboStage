import type { Metadata } from "next";
import { Suspense } from "react";

import QuickDoc from "@/features/quickdoc/components/QuickDoc";

const description =
  "Gerador gratuito de documentos para equipes de robótica: fichas de teste, relatórios de falha, atas, checklists de competição e mais, preenchidos ou em branco, em PDF.";

type Props = {
  params: Promise<{ competicao: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competicao } = await params;
  const path = `/${competicao}/docs/quickdoc`;

  return {
    title: { absolute: "QuickDoc · Documentos rápidos para equipes | RoboStage" },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: "QuickDoc | RoboStage",
      description,
      url: path,
      type: "website",
    },
  };
}

export default function QuickDocPage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-6 px-3 py-5 sm:space-y-8 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <Suspense fallback={null}>
        <QuickDoc />
      </Suspense>
    </main>
  );
}
