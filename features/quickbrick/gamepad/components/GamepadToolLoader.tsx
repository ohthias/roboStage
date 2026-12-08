"use client";

import dynamic from "next/dynamic";
import { SkeletonBlock } from "@/components/stage";

/** A Gamepad API e o localStorage só existem no navegador: a bancada monta só no cliente. */
const GamepadTool = dynamic(() => import("./GamepadTool"), {
  ssr: false,
  loading: () => (
    <div className="space-y-3 rounded-xl border border-base-300 p-4" aria-busy="true" aria-label="Carregando a bancada">
      <SkeletonBlock className="h-16 w-full" />
      <SkeletonBlock className="h-9 w-72" />
      <SkeletonBlock className="aspect-[16/10] w-full max-w-2xl" />
    </div>
  ),
});

export default function GamepadToolLoader() {
  return <GamepadTool />;
}
