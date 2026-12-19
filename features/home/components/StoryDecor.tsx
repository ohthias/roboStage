"use client";

import type { ReactNode } from "react";
import { ArrowRight, UserPlus } from "lucide-react";
import { ButtonLink, Parallax, cn, useCelebrate } from "@/components/stage";

/**
 * Numeral gigante e vazado do capítulo ("01", "02", "03"), atrás do título.
 * Sobe mais devagar que a página (Parallax): dá profundidade à história sem
 * disputar leitura. Parado no modo leve e com menos movimento.
 */
export function ChapterNumeral({ n, className }: { n: string; className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute -top-10 right-0 -z-10 select-none sm:-top-16", className)}>
      <Parallax speed={0.12}>
        <span className="stage-display block text-[9rem] leading-none text-transparent [-webkit-text-stroke:2px_var(--color-base-300)] sm:text-[14rem]">
          {n}
        </span>
      </Parallax>
    </div>
  );
}

/**
 * CTA final: confete nas cores da marca a partir do botão, a caminho do
 * cadastro (o confete vive no <body> e acompanha a navegação client-side).
 * Sem confete com menos movimento.
 */
export function CelebrateSignUp({ children = "Criar conta grátis" }: { children?: ReactNode }) {
  const celebrate = useCelebrate(90);
  return (
    <ButtonLink href="/sign-up" tone="accent" size="lg" iconLeft={<UserPlus size={20} aria-hidden />} onClick={celebrate}>
      {children}
    </ButtonLink>
  );
}

export function AccountLink() {
  return (
    <ButtonLink
      href="/dashboard"
      tone="ghost"
      size="lg"
      shape="rounded"
      iconRight={<ArrowRight size={18} aria-hidden />}
      className="text-secondary-content hover:bg-secondary-content/10"
    >
      Já tenho conta
    </ButtonLink>
  );
}
