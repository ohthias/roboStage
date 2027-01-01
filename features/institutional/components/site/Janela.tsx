import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn } from "@robostage/stageui";
import { tela, type TelaId } from "@/features/institutional/lib/telas";

/** A janela com a tarja da pista e a tela real dentro. Com `link`, abre a ferramenta ou a página que a explica. */
export function Janela({
  id,
  link = true,
  recorte = "aspect-[16/10]",
  sizes = "(min-width: 1024px) 45vw, 100vw",
  priority,
  className,
}: {
  id: TelaId;
  link?: boolean;
  recorte?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const t = tela(id);
  const box = cn("group block overflow-hidden rounded-tl-2xl rounded-br-2xl border-2 border-[#1c1813] bg-base-100 shadow-[8px_8px_0_0_#1c1813]", className);
  const inside = (
    <>
      <span className="flex min-h-11 items-center gap-4 bg-[#1c1813] px-4 text-white">
        <span className={cn("shrink-0 text-[0.95rem] font-bold", link && "underline-offset-4 group-hover:underline")}>{t.name}</span>
        <span aria-hidden className="estrada-tracos h-[3px] flex-1 opacity-80" />
        {link && <ArrowUpRight size={18} aria-hidden className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />}
      </span>
      <span className={cn("relative block bg-[#fdfcf8]", recorte)}>
        <Image src={t.src} alt={t.alt} fill sizes={sizes} priority={priority} className="object-cover object-top" style={{ objectPosition: t.foco }} />
      </span>
    </>
  );
  return link ? (
    <Link href={t.href} className={cn(box, "focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-current")}>
      {inside}
    </Link>
  ) : (
    <div className={box}>{inside}</div>
  );
}
