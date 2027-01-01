"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { setLiga, useLiga, type Liga } from "@/features/institutional/lib/liga";
import type { TelaId } from "@/features/institutional/lib/telas";
import { ContaCta } from "./ContaCta";
import { Janela } from "./Janela";
import { BASE, type Base } from "./Moldura";

export type UsoNaLiga = {
  liga: Liga;
  nome: string;
  title: string;
  usos: { title: string; text: string }[];
  tela: TelaId;
  base: Base;
  /** O que dá para abrir agora, sem conta. */
  livre?: { label: string; href: string };
};

/**
 * Como usar na sua competição. A escolha vale para todas as páginas de
 * ferramenta (`liga.ts`). Todos os painéis estão no HTML: quem chega pelo Google
 * ou usa leitor de tela encontra o texto das outras ligas.
 */
export function Competicoes({ items, cta, href, openLabel, note, action }: { items: UsoNaLiga[]; cta: string; href?: string; openLabel?: string; note?: ReactNode; /** No lugar do botão de criar conta. */ action?: ReactNode }) {
  const id = useId();
  const on = useLiga(items.map((i) => i.liga));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = items.findIndex((i) => i.liga === on);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = items[(to + items.length) % items.length];
    setLiga(next.liga);
    document.getElementById(`${id}-${next.liga}`)?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Competição" onKeyDown={onKeyDown} className="-mx-6 flex gap-x-7 overflow-x-auto border-b-2 border-current px-6 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:gap-x-10 lg:px-0">
        {items.map(({ liga, nome }) => (
          <button
            key={liga}
            id={`${id}-${liga}`}
            type="button"
            role="tab"
            aria-selected={on === liga}
            aria-controls={`${id}-${liga}-painel`}
            tabIndex={on === liga ? 0 : -1}
            onClick={() => setLiga(liga)}
            className={cn(
              "relative min-h-14 shrink-0 whitespace-nowrap text-xl font-black tracking-tight transition-opacity duration-150 after:absolute after:inset-x-0 after:bottom-0 after:h-2 after:origin-left after:bg-current after:transition-transform after:duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current sm:text-2xl",
              on === liga ? "after:scale-x-100" : "opacity-80 after:scale-x-0 hover:opacity-100 hover:after:scale-x-30",
            )}
          >
            {nome}
          </button>
        ))}
      </div>
      {items.map(({ liga, nome, title, usos, tela, base, livre }) => (
        <div
          key={liga}
          id={`${id}-${liga}-painel`}
          role="tabpanel"
          aria-labelledby={`${id}-${liga}`}
          hidden={on !== liga}
          className={cn("pt-10 lg:pt-14", on === liga && "liga-entra grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]")}
        >
          <div>
            <h3 className="stage-display text-balance text-3xl sm:text-4xl">{title}</h3>
            <dl className="mt-7 border-b border-current/30">
              {usos.map((u) => (
                <div key={u.title} className="border-t border-current/30 py-4">
                  <dt className="text-lg font-black">{u.title}</dt>
                  <dd className="mt-0.5 leading-7">{u.text}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              {action ?? <ContaCta label={cta} href={href} openLabel={openLabel} />}
              {livre && (
                <TextLink href={livre.href} variant="action" className="min-h-11">
                  {livre.label}
                  <span className="sr-only"> ({nome})</span>
                </TextLink>
              )}
            </div>
          </div>
          <div className={cn("overflow-hidden rounded-tl-[3rem] rounded-br-[3rem] px-5 pb-10 pt-8 text-base-content sm:px-9 sm:pb-12 sm:pt-10", BASE[base])}>
            <Janela id={tela} link={false} />
          </div>
        </div>
      ))}
      {note && <p className="mt-10 max-w-3xl leading-7">{note}</p>}
    </div>
  );
}
