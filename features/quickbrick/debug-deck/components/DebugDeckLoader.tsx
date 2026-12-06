"use client";

import dynamic from "next/dynamic";
import { SkeletonBlock } from "@/components/stage";

/** Arquivos, Web Worker e área de transferência só existem no navegador: a bancada monta só no cliente. */
const DebugDeck = dynamic(() => import("./DebugDeck"), {
  ssr: false,
  loading: () => (
    <div className="grid gap-4 rounded-xl border border-base-300 p-4 lg:grid-cols-[1fr_22rem]" aria-busy="true" aria-label="Carregando o DebugDeck">
      <SkeletonBlock className="h-72 w-full" />
      <div className="space-y-2">
        <SkeletonBlock className="h-12 w-full" />
        <SkeletonBlock className="h-12 w-full" />
        <SkeletonBlock className="h-12 w-full" />
      </div>
    </div>
  ),
});

export default function DebugDeckLoader() {
  return <DebugDeck />;
}
