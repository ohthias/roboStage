"use client";

import Link from "@/components/stage/core/StageLink";
import { usePathname } from "next/navigation";
import { cn } from "@/components/stage";
import { EET_BASE, EET_NAV, eetHref } from "../lib/content";
import { EmotionsMark } from "./Glyphs";

/**
 * Navegação própria da iniciativa: uma faixa só, presa logo abaixo da navbar
 * do site. No celular rola na horizontal (sem menu escondido): entre uma
 * partida e outra, tudo fica a um toque.
 */
export function EetNav() {
  const pathname = usePathname() ?? "";
  const isActive = (href: string) =>
    href === EET_BASE ? pathname === EET_BASE : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Faz Parte"
      className="stage-paper sticky top-16 z-30 border-b border-base-300 bg-base-100/95 perf-lite:bg-base-100"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 sm:px-8">
        <Link href={EET_BASE} className="hidden shrink-0 items-center gap-2 py-2 md:flex" aria-label="Faz Parte · início">
          <EmotionsMark size={26} />
          <span className="text-sm font-black tracking-tight">
            Faz Parte<span className="text-primary">.</span>
          </span>
        </Link>
        <span aria-hidden="true" className="hidden h-5 w-px bg-base-300 md:block" />
        <ul className="-mx-5 flex min-w-0 flex-1 snap-x items-center gap-1 overflow-x-auto px-5 py-2 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {EET_NAV.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href} className="snap-start">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "block whitespace-nowrap rounded-tl-lg rounded-br-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    active ? "bg-base-content text-base-100" : "text-base-content/70 hover:bg-base-200 hover:text-base-content",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href={eetHref.submit}
          className="hidden shrink-0 text-sm font-bold text-primary underline-offset-4 hover:underline lg:block"
        >
          Compartilhe sua história
        </Link>
      </div>
    </nav>
  );
}
