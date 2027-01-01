import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn } from "@robostage/stageui";
import { tela, type TelaId } from "@/features/institutional/lib/telas";

/** A base onde a tela descansa: cor da marca com uma textura da Stage UI. */
const BASE = {
  brasa: "stage-crumpled bg-primary",
  azura: "stage-noise stage-grid-on-color bg-secondary",
  sol: "stage-texture bg-accent",
  areia: "stage-crumpled bg-neutral",
  noite: "stage-noise bg-(--stage-night)",
} as const;
export type Base = keyof typeof BASE;

/**
 * Tela real de uma ferramenta, emoldurada: base colorida com textura, janela com
 * a tarja da pista em cima e fita adesiva prendendo o canto. Clica e abre a
 * ferramenta. `Movimento` assenta a janela na base conforme a rolagem.
 */
export function Moldura({
  id,
  base = "areia",
  inclina = -1.5,
  fita = true,
  recorte = "aspect-[16/10]",
  parada,
  className,
  sizes = "(min-width: 1024px) 45vw, 100vw",
}: {
  id: TelaId;
  base?: Base;
  /** Graus. Use valores pequenos e alterne o lado. */
  inclina?: number;
  fita?: boolean;
  recorte?: string;
  /** Já está dentro de algo que se move: não anima por conta própria. */
  parada?: boolean;
  className?: string;
  sizes?: string;
}) {
  const t = tela(id);
  return (
    <div className={cn("overflow-hidden rounded-tl-[3rem] rounded-br-[3rem] px-5 pb-9 pt-10 sm:px-10 sm:pb-14 sm:pt-14", BASE[base], className)}>
      <div data-moldura={parada ? undefined : inclina} style={{ transform: `rotate(${inclina}deg)` }} className="relative">
        {fita && <span aria-hidden className={cn("stage-tape absolute -top-6 z-10 h-8 w-28", inclina < 0 ? "-right-9 rotate-[24deg]" : "-left-9 -rotate-[24deg]", base === "sol" && "opacity-90 saturate-50")} />}
        <Link href={t.href} className="group block overflow-hidden rounded-tl-2xl rounded-br-2xl border-2 border-[#1c1813] bg-base-100 shadow-[8px_8px_0_0_#1c1813] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-current">
          <span className="flex min-h-11 items-center gap-4 bg-[#1c1813] px-4 text-white">
            <span className="shrink-0 text-[0.95rem] font-bold underline-offset-4 group-hover:underline">{t.name}</span>
            <span aria-hidden className="estrada-tracos h-[3px] flex-1 opacity-80" />
            <ArrowUpRight size={18} aria-hidden className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
          <span className={cn("relative block", recorte)}>
            <Image src={t.src} alt={t.alt} fill sizes={sizes} className="object-cover object-top" style={{ objectPosition: t.foco }} />
          </span>
        </Link>
      </div>
    </div>
  );
}
