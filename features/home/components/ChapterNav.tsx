"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/stage";
import { CHAPTERS } from "../lib/home-data";

/**
 * Índice da história, preso abaixo da navbar: 01 Treinar · 02 Competir ·
 * 03 Fazer parte. Mostra em que capítulo a pessoa está (aria-current) e
 * leva direto a qualquer um.
 *
 * Sem JS, são só âncoras. O capítulo ativo vem de um IntersectionObserver
 * (faixa no meio da tela).
 *
 * A linha vermelha embaixo é o quanto da história já foi lido (do começo do
 * capítulo 01 ao fim do 03). Atualiza num requestAnimationFrame por rolagem
 * e escreve o transform direto no elemento, sem re-renderizar o React.
 */
export type Chapter = { id: string; number: string; label: string };

export function ChapterNav({
  chapters = CHAPTERS,
  label = "Capítulos da página",
  extra = { href: "#novidades", label: "Novidades" },
}: {
  /** Padrão: os capítulos da home. Outras páginas passam os seus (ex.: Every Stage Matters). */
  chapters?: readonly Chapter[];
  label?: string;
  /** Link à direita, só no desktop. `null` para esconder. */
  extra?: { href: string; label: string } | null;
} = {}) {
  const [active, setActive] = useState<string | null>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const first = document.getElementById(chapters[0].id);
    const last = document.getElementById(chapters[chapters.length - 1].id);
    if (!first || !last || !bar.current) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const start = first.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.5;
      const end = last.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.5;
      const p = Math.min(1, Math.max(0, (window.scrollY - start) / Math.max(1, end - start)));
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [chapters]);

  useEffect(() => {
    const els = chapters.map((c) => document.getElementById(c.id)).filter((el): el is HTMLElement => !!el);
    if (els.length === 0 || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [chapters]);

  return (
    <nav
      aria-label={label}
      className="stage-paper sticky top-[var(--stage-nav-h,4rem)] z-30 border-y border-base-300 bg-base-100/90 backdrop-blur-md perf-lite:bg-base-100"
    >
      <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-base-300/60">
        <span ref={bar} className="block h-full origin-left scale-x-0 bg-primary" />
      </span>
      <ol className="mx-auto flex max-w-6xl items-stretch gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6">
        {chapters.map((c) => {
          const current = active === c.id;
          return (
            <li key={c.id} className="shrink-0">
              <a
                href={`#${c.id}`}
                aria-current={current ? "location" : undefined}
                className={cn(
                  "relative flex min-h-12 items-center gap-2 px-3 text-sm font-bold transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                  "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:origin-left after:bg-primary after:transition-transform after:duration-300",
                  current ? "text-base-content after:scale-x-100" : "text-base-content/60 hover:text-base-content after:scale-x-0",
                )}
              >
                <span
                  key={current ? "on" : "off"}
                  className={cn(
                    "inline-block font-mono text-xs",
                    current ? "text-primary motion-safe:animate-[stage-pop_0.35s_var(--ease-stage)_both]" : "text-base-content/50",
                  )}
                >
                  {c.number}
                </span>
                {c.label}
              </a>
            </li>
          );
        })}
        {extra && (
          <li className="ml-auto hidden shrink-0 sm:block">
            <a
              href={extra.href}
              className="flex min-h-12 items-center px-3 text-sm font-semibold text-base-content/60 hover:text-base-content focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              {extra.label}
            </a>
          </li>
        )}
      </ol>
    </nav>
  );
}
