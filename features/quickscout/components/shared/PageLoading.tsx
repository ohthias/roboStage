"use client";

import { useEffect, useState } from "react";
import { SkeletonBlock, cn } from "@robostage/stageui";
import { ToolSpinner } from "@/components/kit";

/**
 * Carregamento de página do QuickScout: esqueleto do layout + aviso claro do
 * que está acontecendo. Depois de alguns segundos explica a espera, para a
 * tela nunca parecer travada.
 */
export function PageLoading({ label, layout = "competition", className }: { label: string; layout?: "competition" | "radar" | "profile"; className?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={cn("space-y-4", className)} aria-busy="true">
      <div role="status" aria-live="polite" className="stage-corner-sm flex items-center gap-3 border border-base-300 bg-base-200/60 px-4 py-3">
        <ToolSpinner className="text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-xs text-base-content/60">
            {slow ? "Ainda buscando no FTCScout — o primeiro acesso a um evento pode levar alguns segundos." : "Buscando os dados mais recentes."}
          </p>
        </div>
      </div>
      {layout === "radar" ? (
        <SkeletonBlock className="h-[460px] w-full rounded-tl-[2rem] rounded-br-[2rem]" />
      ) : layout === "profile" ? (
        <>
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-64 w-full" />
        </>
      ) : (
        <>
          <SkeletonBlock className="h-24 w-full" />
          <SkeletonBlock className="h-12 w-full" />
          <div className="grid gap-4 md:grid-cols-3">
            <SkeletonBlock className="h-40" />
            <SkeletonBlock className="h-40" />
            <SkeletonBlock className="h-40" />
          </div>
        </>
      )}
    </div>
  );
}
