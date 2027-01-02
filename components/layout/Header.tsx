import type { ReactNode } from "react";
import { cn } from "@robostage/stageui";

type HeaderProps = {
  /** Tipo da ferramenta ("Pontuador"). Não aparece: o nome já diz. */
  type: string;
  name: string;
  highlight: string;
  description: string;
  /** Conteúdo extra abaixo da descrição (botões, selos etc.). Opcional. */
  children?: ReactNode;
  className?: string;
};

/** Cabeçalho das ferramentas: folha de areia, nome e uma frase. Baixo, para a ferramenta aparecer logo. */
export default function Header({ name, highlight, description, children, className }: HeaderProps) {
  return (
    <section className={cn("stage-paper rounded-tl-[2rem] rounded-br-[2rem] bg-neutral px-6 py-7 text-base-content sm:px-10 sm:py-10", className)}>
      <div className="max-w-3xl">
        <h1 className="stage-display text-balance text-[2rem] leading-[1.02] sm:text-5xl">{[name, highlight].filter(Boolean).join(" ")}</h1>
        <p className="mt-3 max-w-2xl text-pretty text-lg leading-7 sm:mt-4 sm:leading-8">{description}</p>
        {children && <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </section>
  );
}
