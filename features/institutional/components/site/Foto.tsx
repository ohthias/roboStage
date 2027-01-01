import Image from "next/image";
import { cn } from "@robostage/stageui";
import { PHOTOS, type PhotoId } from "@/features/institutional/lib/photos";

/** Impressão em uma tinta: a foto vira cinza e é multiplicada sobre a cor do papel. */
export type TomFoto = "brasa" | "azura" | "sol" | "areia";
const PAPEL: Record<TomFoto, string> = { brasa: "bg-[#e8574f]", azura: "bg-[#6f93e6]", sol: "bg-[#fabd32]", areia: "bg-[#e1dcca]" };

/**
 * Foto com crédito. Dentro de uma caixa com altura própria, use `h-full`.
 *
 * Com `tom`, ela aparece impressa em uma cor, com retícula. Com `revela`, a cor
 * original entra da esquerda para a direita conforme a rolagem (`Movimento`).
 */
export function Foto({
  id,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority,
  tom,
  revela,
  className,
  imageClassName,
  caption,
  creditClassName,
}: {
  id: PhotoId;
  sizes?: string;
  priority?: boolean;
  tom?: TomFoto;
  revela?: boolean;
  /** Medida e recorte da caixa (`aspect-…`, `h-full`, cantos). */
  className?: string;
  imageClassName?: string;
  caption?: string;
  creditClassName?: string;
}) {
  const p = PHOTOS[id];
  return (
    <figure className="m-0 h-full">
      <div className={cn("relative isolate overflow-hidden", tom ? PAPEL[tom] : "bg-base-300", className)}>
        <Image src={p.src} alt={p.alt} fill sizes={sizes} priority={priority} className={cn("object-cover", tom && "mix-blend-multiply contrast-125 grayscale", imageClassName)} />
        {tom && <span aria-hidden className="stage-halftone pointer-events-none absolute inset-0 perf-lite:hidden" />}
        {tom && revela && (
          <span aria-hidden data-revela className="absolute inset-0 [clip-path:inset(0_100%_0_0)]">
            <Image src={p.src} alt="" fill sizes={sizes} className={cn("object-cover", imageClassName)} />
          </span>
        )}
      </div>
      <figcaption className={cn("mt-2 text-xs leading-5 opacity-90", creditClassName)}>
        {caption && <span>{caption} </span>}
        <a href={p.source} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
          Foto: {p.by}, {p.license}
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      </figcaption>
    </figure>
  );
}
