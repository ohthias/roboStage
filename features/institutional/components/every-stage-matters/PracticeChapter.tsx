import { ChevronDown, Printer } from "lucide-react";
import { cn, toneText } from "@/components/stage";
import { MANIFESTO_IS_NOT, QUICK_START, ROLES, STAGES } from "@/features/institutional/lib/every-stage-matters";
import { Chapter } from "./Chapter";
import { PrintCardsButton } from "./PrintCardsButton";
import { RitualList } from "./RitualList";

/** Subtítulo de um passo do capítulo: "A · Comece hoje". */
function Step({ letter, title, text, id }: { letter: string; title: string; text?: string; id?: string }) {
  return (
    <div id={id} className="max-w-2xl scroll-mt-28">
      <h3 className="flex items-baseline gap-3 text-2xl font-black tracking-tight sm:text-3xl">
        <span className="font-mono text-sm font-bold text-primary" aria-hidden>
          {letter}
        </span>
        {title}
      </h3>
      {text && <p className="mt-2 text-base leading-7 text-base-content/70">{text}</p>}
    </div>
  );
}

/**
 * Capítulo 03 · Na prática.
 *
 * Uma sequência de cima para baixo, do mais leve ao mais completo:
 *   A. Comece hoje: três passos, uma reunião (com o "o que não é" ao lado).
 *   B. Os rituais, um por vez (RitualList).
 *   C. Para cada papel: uma frase-guia por papel, o resto recolhido.
 *   D. Os cartões das oito etapas, recolhidos, com o botão de imprimir.
 */
export function PracticeChapter() {
  return (
    <Chapter id="na-pratica">
      <div id="como-usar" className="scroll-mt-28 space-y-20">
        {/* A. Comece hoje */}
        <section aria-labelledby="comece-hoje">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
            <div>
              <div id="comece-hoje">
                <Step letter="A" title="Comece hoje, em 15 minutos." text="Uma reunião basta. Nada para instalar." />
              </div>
              <ol className="mt-8 space-y-6">
                {QUICK_START.map((q, i) => (
                  <li key={q.title} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4">
                    <span className="stage-display text-5xl leading-none text-accent">{i + 1}</span>
                    <div className="border-t border-base-300 pt-3">
                      <p className="text-lg font-black tracking-tight">{q.title}</p>
                      <p className="mt-1 text-sm leading-6 text-base-content/75">{q.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <aside aria-labelledby="nao-e" className="stage-paper rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-200/50 p-6 sm:p-7 lg:self-start">
              <h4 id="nao-e" className="font-mono text-xs tracking-[0.2em] text-base-content/60">
                ANTES DE COMEÇAR · O QUE ISTO NÃO É
              </h4>
              <ul className="mt-4 space-y-4">
                {MANIFESTO_IS_NOT.map((n) => (
                  <li key={n.title}>
                    <p className="font-black">{n.title}</p>
                    <p className="mt-0.5 text-sm leading-6 text-base-content/70">{n.text}</p>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        {/* B. Rituais */}
        <section aria-labelledby="rituais">
          <div id="rituais">
            <Step
              letter="B"
              title="Escolha um ritual."
              text="Cinco rituais curtos. Testem um por duas semanas antes de somar outro. Abra para ver a versão no papel e no RoboStage."
            />
          </div>
          <div className="mt-8">
            <RitualList />
          </div>
        </section>

        {/* C. Papéis */}
        <section aria-labelledby="papeis">
          <div id="papeis">
            <Step letter="C" title="Encontre o seu papel." text="O mesmo manifesto, visto de cada lugar da comunidade." />
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {ROLES.map((role) => {
              const Icon = role.icon;
              const [first, ...rest] = role.points;
              return (
                <li key={role.id} className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-start gap-3 p-5 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                      <Icon size={20} strokeWidth={1.8} aria-hidden className={cn("mt-0.5 shrink-0", toneText[role.colorToken])} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-black tracking-tight">{role.title}</span>
                        <span className="mt-1 block text-sm leading-6 text-base-content/75">{first}</span>
                      </span>
                      {rest.length > 0 && (
                        <ChevronDown size={16} aria-hidden className="mt-1 shrink-0 text-base-content/55 transition-transform duration-200 group-open:rotate-180" />
                      )}
                    </summary>
                    {rest.length > 0 && (
                      <ul className="space-y-2 px-5 pb-5 pl-[3.25rem]">
                        {rest.map((p) => (
                          <li key={p} className="flex gap-2.5 text-sm leading-6 text-base-content/75">
                            <span aria-hidden className={cn("mt-2 size-1.5 shrink-0 rounded-full bg-current", toneText[role.colorToken])} />
                            {p}
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
        </section>

        {/* D. Cartões */}
        <section aria-labelledby="cartoes-titulo" id="cartoes" className="scroll-mt-28">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div id="cartoes-titulo">
              <Step
                letter="D"
                title="Leve as etapas para a parede."
                text="Oito cartões com a pergunta-guia e três jeitos de viver cada etapa sem tela. Saem em duas folhas A4."
              />
            </div>
            <PrintCardsButton />
          </div>

          <details className="group mt-6 rounded-tl-2xl rounded-br-2xl border border-base-300">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-sm font-bold outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <Printer size={16} aria-hidden className="text-base-content/60" />
                <span className="group-open:hidden">Ver os oito cartões</span>
                <span className="hidden group-open:inline">Esconder os cartões</span>
              </span>
              <ChevronDown size={16} aria-hidden className="transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <ol data-print-cards-area className="esm-cards grid gap-4 p-5 pt-1 sm:grid-cols-2 lg:grid-cols-4">
              {STAGES.map((s) => {
                const Icon = s.icon;
                return (
                  <li key={s.id} className="esm-card relative flex flex-col rounded-tl-2xl rounded-br-2xl border-2 border-base-content/80 bg-base-100 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <span className={cn("stage-display text-4xl leading-none", toneText[s.colorToken])}>{s.number}</span>
                      <Icon size={22} strokeWidth={1.8} aria-hidden className={toneText[s.colorToken]} />
                    </div>
                    <p className="mt-3 text-xl font-black leading-tight tracking-tight">{s.name}</p>
                    <p className="text-sm font-semibold text-base-content/65">{s.translation}</p>
                    <p className="mt-3 border-y border-dashed border-base-content/30 py-3 text-base font-bold italic leading-snug">“{s.guidingQuestion}”</p>
                    <ul className="mt-3 space-y-1.5">
                      {s.activities.map((a) => (
                        <li key={a} className="flex gap-2 text-xs leading-5 text-base-content/80">
                          <span aria-hidden className="mt-[7px] size-1 shrink-0 rounded-full bg-base-content/60" />
                          {a}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-auto pt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-base-content/55">Every Stage Matters · RoboStage</p>
                  </li>
                );
              })}
            </ol>
          </details>
        </section>
      </div>
    </Chapter>
  );
}
