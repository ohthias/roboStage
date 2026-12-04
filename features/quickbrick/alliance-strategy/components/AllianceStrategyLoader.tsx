"use client";

import dynamic from "next/dynamic";
import { SkeletonBlock } from "@/components/stage";

/**
 * A ferramenta lê o localStorage logo ao montar (biblioteca de planos), então
 * só roda no navegador: sem risco de divergência na hidratação.
 */
const AllianceStrategy = dynamic(() => import("./AllianceStrategy"), {
  ssr: false,
  loading: () => (
    <div className="overflow-hidden rounded-xl border border-base-300" aria-busy="true" aria-label="Carregando a prancheta">
      <SkeletonBlock className="h-12 w-full rounded-none" />
      <div className="grid gap-2 p-2 lg:grid-cols-[3.25rem_1fr_19rem]">
        <SkeletonBlock className="hidden h-[60vh] lg:block" />
        <SkeletonBlock className="aspect-square w-full lg:aspect-auto lg:h-[60vh]" />
        <SkeletonBlock className="hidden h-[60vh] lg:block" />
      </div>
    </div>
  ),
});

export default function AllianceStrategyLoader() {
  return <AllianceStrategy />;
}
