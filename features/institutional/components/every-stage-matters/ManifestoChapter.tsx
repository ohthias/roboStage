import { Fragment } from "react";
import { ChevronDown } from "lucide-react";
import { cn, toneText } from "@/components/stage";
import { BELIEFS, MANIFESTO, MANIFESTO_READING, MANIFESTO_SIGNATURE } from "@/features/institutional/lib/every-stage-matters";
import { Chapter } from "./Chapter";

/** Troca os trechos `**assim**` por um destaque tipográfico. */
function Emphasis({ text }: { text: string }) {
  return (
    <>
      {text.split("**").map((part, i) =>
        i % 2 ? (
          <strong key={i} className="font-bold text-base-content underline decoration-primary/70 decoration-2 underline-offset-[5px]">
            {part}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Capítulo 01 · Por quê.
 *
 * O manifesto vira um texto só, lido de cima a baixo. Cada frase é um
 * <details>: fechada, a leitura flui; aberta, mostra "o que significa" e
 * "na prática". Funciona sem JS e no teclado (Enter/Espaço no resumo).
 * Depois, os seis princípios em lista compacta, sem ícones.
 */
export function ManifestoChapter() {
  return (
    <Chapter id="por-que">
      <div className="grid gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
        {/* O manifesto */}
        <div id="manifesto" className="scroll-mt-28">
          <h3 className="sr-only">O manifesto</h3>
          <ol className="divide-y divide-base-300 border-y border-base-300">
            {MANIFESTO.map((p, i) => {
              const r = MANIFESTO_READING[i];
              return (
                <li key={i}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-start gap-4 py-6 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                      <span className="mt-2 font-mono text-xs font-bold text-primary">{String(i + 1).padStart(2, "0")}</span>
                      <span className="flex-1 text-xl leading-9 text-base-content/75 sm:text-2xl sm:leading-10">
                        <Emphasis text={p} />
                      </span>
                      <span className="mt-2 inline-flex shrink-0 items-center gap-1 rounded-full border border-base-300 px-2.5 py-1 text-xs font-semibold text-base-content/65 transition-colors group-open:border-base-content/40 group-open:text-base-content">
                        <span className="hidden sm:inline group-open:hidden">Na prática</span>
                        <span className="hidden sm:group-open:inline">Fechar</span>
                        <ChevronDown size={14} aria-hidden className="transition-transform duration-200 group-open:rotate-180" />
                      </span>
                    </summary>
                    {r && (
                      <dl className="grid gap-6 pb-8 pl-8 sm:grid-cols-2 sm:pl-9">
                        <div>
                          <dt className="font-mono text-xs tracking-[0.2em] text-base-content/55">O QUE SIGNIFICA</dt>
                          <dd className="mt-2 text-base leading-7 text-base-content/75">{r.meaning}</dd>
                        </div>
                        <div className="border-l-2 border-accent pl-4">
                          <dt className="font-mono text-xs tracking-[0.2em] text-base-content/55">NA PRÁTICA</dt>
                          <dd className="mt-2 text-base leading-7 text-base-content/85">{r.practice}</dd>
                        </div>
                      </dl>
                    )}
                  </details>
                </li>
              );
            })}
          </ol>
          <p className="stage-display mt-10 text-4xl sm:text-5xl">
            <span className="text-primary">{MANIFESTO_SIGNATURE.split(" ")[0]}</span> {MANIFESTO_SIGNATURE.split(" ").slice(1).join(" ")}
          </p>
        </div>

        {/* Os princípios */}
        <aside id="acreditamos" aria-labelledby="principios-titulo" className="scroll-mt-28 lg:sticky lg:top-36 lg:self-start">
          <h3 id="principios-titulo" className="text-2xl font-black tracking-tight">
            Seis princípios
          </h3>
          <p className="mt-1 text-sm leading-6 text-base-content/65">O que orienta cada decisão do RoboStage.</p>
          <ol className="mt-6 space-y-5">
            {BELIEFS.map((b) => (
              <li key={b.number} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3">
                <span className={cn("stage-display text-2xl leading-none", toneText[b.colorToken])}>{b.number}</span>
                <div>
                  <p className="font-black leading-snug">{b.title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-base-content/70">{b.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </Chapter>
  );
}
