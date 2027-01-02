import { cn } from "@robostage/stageui";
import type { TelaId } from "@/features/institutional/lib/telas";
import { Janela } from "./Janela";

/** Cor do topo de cada página de ferramenta (`Palco`). Lisa: a textura fica só na areia. */
export const BASE = {
  brasa: "bg-primary",
  azura: "bg-secondary",
  sol: "bg-accent",
  areia: "bg-neutral",
  noite: "bg-(--stage-night)",
} as const;
export type Base = keyof typeof BASE;

/**
 * Tela real de uma ferramenta, sobre a mesma base de areia no site inteiro. Clica
 * e abre a ferramenta. `Movimento` assenta a janela na base conforme a rolagem.
 */
export function Moldura({
  id,
  recorte = "aspect-[16/10]",
  parada,
  link = true,
  className,
  sizes = "(min-width: 1024px) 45vw, 100vw",
}: {
  id: TelaId;
  recorte?: string;
  /** Já está dentro de algo que se move: não anima por conta própria. */
  parada?: boolean;
  /** Desligue na própria página da ferramenta. */
  link?: boolean;
  className?: string;
  sizes?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] bg-neutral p-4 sm:rounded-tl-[3rem] sm:rounded-br-[3rem] sm:p-10", className)}>
      <div data-moldura={parada ? undefined : 0}>
        <Janela id={id} link={link} recorte={recorte} sizes={sizes} />
      </div>
    </div>
  );
}
