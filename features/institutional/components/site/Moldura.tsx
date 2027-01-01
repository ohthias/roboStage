import { cn } from "@robostage/stageui";
import type { TelaId } from "@/features/institutional/lib/telas";
import { Janela } from "./Janela";

/** A base onde a tela descansa: cor da marca com uma textura da Stage UI. */
export const BASE = {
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
  link = true,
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
  /** Desligue na própria página da ferramenta. */
  link?: boolean;
  className?: string;
  sizes?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-tl-[3rem] rounded-br-[3rem] px-5 pb-9 pt-10 sm:px-10 sm:pb-14 sm:pt-14", BASE[base], className)}>
      <div data-moldura={parada ? undefined : inclina} style={{ transform: `rotate(${inclina}deg)` }} className="relative">
        {fita && <span aria-hidden className={cn("stage-tape absolute -top-6 z-10 h-8 w-28", inclina < 0 ? "-right-9 rotate-[24deg]" : "-left-9 -rotate-[24deg]", base === "sol" && "opacity-90 saturate-50")} />}
        <Janela id={id} link={link} recorte={recorte} sizes={sizes} />
      </div>
    </div>
  );
}
