import { Reveal, cn } from "@/components/stage";
import { BEYOND_TROPHY } from "../lib/content";

/**
 * "Súmula da temporada": a folha de pontuação de sempre, só que com a
 * pontuação oficial em branco e tudo o que importa listado como "fora do
 * placar". O carimbo fecha a ideia: mas não conta tudo.
 */
export function ScoreSheet({ className }: { className?: string }) {
  return (
    <figure
      aria-label="Súmula da temporada: o que fica fora do placar"
      className={cn("relative mx-auto w-full max-w-2xl lg:rotate-[0.8deg]", className)}
    >
      {/* folha de baixo, deslocada: dá espessura de bloco de súmulas */}
      <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rotate-[-1.6deg] rounded-tl-[2rem] rounded-br-[2rem] border-2 border-base-content/30 bg-base-200" />

      <div className="stage-paper relative overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border-2 border-base-content bg-base-100 shadow-[10px_10px_0_0_var(--color-base-content)]">
        {/* furos de fichário */}
        <div
          aria-hidden="true"
          className="absolute inset-y-6 left-3 w-3"
          style={{ background: "radial-gradient(circle, var(--color-base-300) 4px, transparent 5px) center top / 12px 34px repeat-y" }}
        />

        <div className="pl-10 pr-5 sm:pl-12 sm:pr-8">
          {/* cabeçalho da súmula */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-base-content pb-3 pt-6">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-base-content/55">Súmula da temporada</p>
              <p className="mt-1 text-xl font-black tracking-tight">Equipe: a sua</p>
            </div>
            <p className="hidden font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/55 sm:block">Folha 1 de 1</p>
          </div>

          {/* pontuação oficial, em branco de propósito */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-dashed border-base-content/40 py-5">
            <div>
              <p className="font-bold">Pontuação oficial</p>
              <p className="text-sm text-base-content/60">O que a mesa mede.</p>
            </div>
            <div className="flex items-center gap-1.5" aria-label="Campo de pontos, em branco">
              {[0, 1, 2].map((i) => (
                <span key={i} className="grid h-12 w-10 place-items-center rounded-md border-2 border-base-content/70 font-mono text-2xl text-base-content/25">
                  _
                </span>
              ))}
              <span className="ml-1 font-mono text-xs text-base-content/55">pts</span>
            </div>
          </div>

          {/* fora do placar */}
          <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3 pb-2 pt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-base-content/50 sm:grid-cols-[2.5rem_minmax(0,1fr)_8rem]">
            <span>#</span>
            <span>Fora do placar</span>
            <span className="hidden text-right sm:block">Pontos</span>
          </div>
          <ol>
            {BEYOND_TROPHY.map((item, i) => (
              <Reveal
                as="li"
                key={item.number}
                effect="fade"
                delay={i * 70}
                className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-3 border-t border-base-300 py-3.5 sm:grid-cols-[2.5rem_minmax(0,1fr)_8rem]"
              >
                <span className="font-mono text-sm text-primary">{item.number}</span>
                <span className="min-w-0">
                  <span className="block font-black leading-snug tracking-tight">{item.title}</span>
                  <span className="mt-1 block text-sm leading-6 text-base-content/65">{item.text}</span>
                </span>
                <span className="hidden text-right font-mono text-sm text-base-content/45 sm:block" aria-label="não entra na conta">
                  —
                </span>
              </Reveal>
            ))}
          </ol>

          {/* total */}
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3 border-t-[3px] border-double border-base-content py-5">
            <span className="font-mono text-xs uppercase tracking-[0.2em]">Total</span>
            <span className="text-lg font-black italic tracking-tight">não cabe nesta folha</span>
          </div>
        </div>

        {/* carimbo */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-4 rotate-[-12deg] sm:top-[31%] rounded-md border-[3px] border-primary bg-base-100/60 px-2.5 py-1.5 text-center font-black uppercase leading-[0.95] tracking-[0.08em] text-primary opacity-85 sm:right-6"
        >
          <span className="block text-[9px] tracking-[0.32em]">Mas</span>
          <span className="block text-base sm:text-lg">não conta</span>
          <span className="block text-base sm:text-lg">tudo</span>
        </span>
      </div>
    </figure>
  );
}
