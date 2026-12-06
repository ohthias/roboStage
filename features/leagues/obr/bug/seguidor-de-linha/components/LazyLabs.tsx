"use client";

import dynamic from "next/dynamic";

/** Placeholder com a mesma altura aproximada: evita salto de layout. */
function LabPlaceholder({ title }: { title: string }) {
  return (
    <div className="not-prose my-10 grid min-h-[640px] place-items-center rounded-tl-3xl rounded-br-3xl border border-dashed border-base-300 bg-base-200/40 p-6 text-center text-sm text-base-content/60">
      <span>
        <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Laboratório .BUG</span>
        <span className="mt-1 block font-black text-base-content">{title}</span>
        <span className="mt-2 block">Carregando a simulação…</span>
      </span>
    </div>
  );
}

/** Simulação P/PD/PID com canvas: carregada só no navegador, fora do bundle inicial. */
export const LineControlLabLazy = dynamic(() => import("./LineControlLab").then((m) => m.LineControlLab), {
  ssr: false,
  loading: () => <LabPlaceholder title="Encontre o equilíbrio" />,
});
