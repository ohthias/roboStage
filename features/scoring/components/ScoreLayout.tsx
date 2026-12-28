import type { ReactNode } from "react";

/** Missões à esquerda e resumo grudado à direita. No celular, só a barra com o total no rodapé. */
export function ScoreLayout({ children, summary, bar }: { children: ReactNode; summary: ReactNode; bar: ReactNode }) {
  return (
    <>
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-y-7 px-4 pt-3 lg:pl-0">{children}</div>
        <aside aria-label="Resumo da pontuação" className="hidden h-fit lg:sticky lg:top-[calc(var(--stage-nav-h)+8rem)] lg:block">
          {summary}
        </aside>
      </div>
      <div className="sticky bottom-4 z-20 lg:hidden">{bar}</div>
    </>
  );
}
