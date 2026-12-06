"use client";

import dynamic from "next/dynamic";

function LabPlaceholder({ title, height }: { title: string; height: number }) {
  return (
    <div
      className="not-prose my-10 grid place-items-center rounded-tl-3xl rounded-br-3xl border border-dashed border-base-300 bg-base-200/40 p-6 text-center text-sm text-base-content/60"
      style={{ minHeight: height }}
    >
      <span>
        <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Laboratório .BUG</span>
        <span className="mt-1 block font-black text-base-content">{title}</span>
        <span className="mt-2 block">Carregando o laboratório…</span>
      </span>
    </div>
  );
}

/** Laboratórios maiores carregados só no navegador, fora do bundle inicial. */
export const RescueLabLazy = dynamic(() => import("./RescueLab").then((m) => m.RescueLab), {
  ssr: false,
  loading: () => <LabPlaceholder title="Missão de resgate" height={760} />,
});

export const RoundScoreLabLazy = dynamic(() => import("./RoundLabs").then((m) => m.RoundScoreLab), {
  ssr: false,
  loading: () => <LabPlaceholder title="O valor das suas decisões" height={560} />,
});
