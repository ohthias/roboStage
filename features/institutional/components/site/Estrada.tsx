import { Fragment } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@robostage/stageui";
import { isExternalHref, NewTabNote } from "@/components/kit/TextLink";

export type Placa = { label: string; hint?: string; href: string };

/**
 * A estrada: faixa preta com tracejado, como a pista da foto da home. Fecha o
 * topo de cada página e leva os caminhos mais usados dela. O tracejado liga um
 * caminho ao outro; no celular, cada um vira uma linha.
 */
export function Estrada({ items, label, className }: { items: Placa[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn("relative z-10 bg-(--stage-night) px-6 text-white", className)}>
      <ul className="mx-auto flex max-w-7xl flex-col py-2 md:flex-row md:items-center md:gap-5 md:py-0">
        {items.map(({ label: name, hint, href }, i) => {
          const out = isExternalHref(href);
          return (
            <Fragment key={href}>
              {i > 0 && <li aria-hidden className="estrada-tracos h-0.5 w-full opacity-50 md:h-[3px] md:w-auto md:min-w-6 md:flex-1 md:opacity-100" />}
              <li className="shrink-0">
                <Link
                  href={href}
                  {...(out && { target: "_blank", rel: "noopener noreferrer" })}
                  className="group flex min-h-14 items-center justify-between gap-3 py-2 font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:min-h-20"
                >
                  <span>
                    <span className="block underline-offset-4 group-hover:underline">{name}</span>
                    {hint && <span className="block text-sm font-normal text-white/75">{hint}</span>}
                  </span>
                  {out && <ArrowUpRight size={16} aria-hidden className="shrink-0 text-white/70" />}
                  {out && <NewTabNote />}
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </nav>
  );
}
