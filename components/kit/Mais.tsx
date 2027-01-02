"use client";

import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

/**
 * Lista longa no celular: mostra os primeiros itens e um botão para ver o
 * resto. No desktop aparece tudo. `children` é um elemento só (a lista), e os
 * itens são os filhos dele. O corte é em CSS (globals.css), então nada pula ao
 * carregar e os itens escondidos continuam no HTML para buscadores.
 */
export function Mais({ n, total, nome, className, children }: { n: 3 | 4 | 5 | 6; total: number; /** "ferramentas", "entregas"… */ nome: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const left = total - n;
  if (left < 2) return <>{children}</>;
  return (
    <div data-mais={open ? undefined : n} className={className}>
      {children}
      {!open && (
        <button
          type="button"
          onClick={(e) => {
            // O foco vai para o primeiro item que apareceu, não se perde com o botão.
            const list = e.currentTarget.parentElement!.firstElementChild;
            setOpen(true);
            requestAnimationFrame(() => {
              const item = list?.children[n] as HTMLElement | undefined;
              const target = item?.querySelector<HTMLElement>("a[href],button") ?? item;
              if (target === item) item?.setAttribute("tabindex", "-1");
              target?.focus({ preventScroll: true });
            });
          }}
          className={"mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-tl-xl rounded-br-xl border-2 border-current font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-current md:hidden"}
        >
          <Plus size={18} aria-hidden />
          Ver mais {left} {nome}
        </button>
      )}
    </div>
  );
}
