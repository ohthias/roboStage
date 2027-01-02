import type { ReactNode } from "react";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Accordion, Section, SectionEdge, cn, type EdgeVariant } from "@robostage/stageui";
import { NewTabNote, TextLink, isExternalHref } from "@/components/kit/TextLink";
import { Mais } from "@/components/kit/Mais";
import { Estrada, type Placa } from "./Estrada";
import { Foto } from "./Foto";
import { ContaCta } from "./ContaCta";
import { Movimento } from "./Movimento";
import type { PhotoId } from "@/features/institutional/lib/photos";
import "./site.css";

/* ------------------------------------------------------------------ */
/*  Peças das páginas institucionais. Cada página começa com um `Topo`,  */
/*  usa `Bloco` para as seções e termina com um `Fecho`.                 */
/*                                                                      */
/*  Regras: um título por seção, sem rótulo em cima. Lista vira linha,   */
/*  não card. Card só para o que a pessoa usa ali (demonstração, campo). */
/* ------------------------------------------------------------------ */

const WIDE = "mx-auto max-w-7xl";

export function Topo({
  title,
  lead,
  actions,
  photo,
  photoClassName,
  aside,
  caminhos,
  children,
}: {
  title: ReactNode;
  lead: ReactNode;
  actions?: ReactNode;
  photo?: PhotoId;
  photoClassName?: string;
  /** No lugar da foto: uma prévia, um formulário. */
  aside?: ReactNode;
  /** Os destinos mais usados da página, na estrada. */
  caminhos?: Placa[];
  children?: ReactNode;
}) {
  const split = !!photo || !!aside;
  return (
    <>
      <Movimento />
      <header className="relative overflow-hidden bg-base-100">
        <div className="px-6">
        <div className={cn(WIDE, "grid lg:min-h-[34rem]", split && "lg:grid-cols-12 lg:gap-x-12")}>
          <div className={cn("flex min-w-0 flex-col justify-center py-10 sm:py-14 lg:py-20", split ? "lg:col-span-6" : "max-w-4xl")}>
            <h1 className="stage-display text-balance text-[2.6rem] leading-[0.97] sm:text-6xl xl:text-7xl">{title}</h1>
            <div className="mt-6 max-w-xl text-pretty text-lg leading-8 text-base-content/80">{lead}</div>
            {actions && <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>}
            {children}
          </div>
          {aside && <div className="min-w-0 self-center pb-14 lg:col-span-6 lg:py-16">{aside}</div>}
          {photo && (
            <div className="relative -mx-6 min-w-0 lg:col-span-6 lg:mx-0">
              {/* A foto vai até a borda direita da tela e encosta na estrada. */}
              <div data-aproxima className="lg:absolute lg:inset-y-0 lg:left-0 lg:right-[min(-1.5rem,calc((80rem-100vw)/2))] [&_figure]:relative">
                <Foto
                  id={photo}
                  priority
                  sizes="(min-width: 1024px) 52vw, 100vw"
                  className={cn("h-72 sm:h-96 lg:h-full lg:rounded-tl-[3.5rem]", photoClassName)}
                  creditClassName="absolute bottom-0 right-0 m-0 bg-base-100/90 px-2.5 py-1 text-base-content"
                />
              </div>
            </div>
          )}
        </div>
        </div>
      </header>
      {caminhos && <Estrada items={caminhos} label="Caminhos desta página" />}
    </>
  );
}

type Tom = "base" | "muted" | "areia" | "night" | "primary" | "secondary";

/**
 * `bordaTopo` e `bordaFim` recortam a emenda com a seção vizinha (bordas do Stage UI).
 * No máximo uma por página. Camadas: papel, areia e uma cor forte; textura só na areia.
 */
export function Bloco({
  tom = "base",
  id,
  className,
  bordaTopo,
  bordaFim,
  children,
}: {
  tom?: Tom;
  id?: string;
  className?: string;
  bordaTopo?: EdgeVariant;
  bordaFim?: EdgeVariant;
  children: ReactNode;
}) {
  const areia = tom === "areia";
  const section = (
    <Section
      id={id}
      tone={areia ? "base" : tom}
      texture={areia ? "paper" : "none"}
      edgeTop={areia ? undefined : bordaTopo}
      edgeBottom={areia ? undefined : bordaFim}
      className={cn("scroll-mt-16 [&>div]:border-b-0", className)}
      innerClassName={cn("py-14 sm:py-20 lg:py-28", areia && "bg-neutral text-base-content")}
    >
      <div className={cn(WIDE, "[&>*]:min-w-0")}>{children}</div>
    </Section>
  );
  if (!areia || !(bordaTopo || bordaFim)) return section;
  // A areia não é um tom da `Section`: a borda precisa receber a cor à mão.
  const papel = { color: "var(--color-neutral)", texture: "paper" } as const;
  return (
    <div className="relative z-10">
      {bordaTopo && (
        <div className="pointer-events-none absolute inset-x-0 top-px z-20 -translate-y-full">
          <SectionEdge variant={bordaTopo} {...papel} />
        </div>
      )}
      {section}
      {bordaFim && (
        <div className="pointer-events-none absolute inset-x-0 bottom-px z-20 translate-y-full">
          <SectionEdge variant={bordaFim} direction="down" {...papel} />
        </div>
      )}
    </div>
  );
}

/** Título de seção. Com `lead`, o texto fica ao lado no desktop. */
export function Titulo({ children, lead, size = "lg", className }: { children: ReactNode; lead?: ReactNode; size?: "md" | "lg" | "xl"; className?: string }) {
  const s = { md: "text-3xl sm:text-4xl", lg: "text-[2rem] sm:text-5xl", xl: "text-4xl sm:text-7xl" }[size];
  return (
    <div className={cn("grid content-start items-end gap-x-12 gap-y-5", !!lead && "lg:grid-cols-[1.25fr_1fr]", className)}>
      <h2 data-titulo className={cn("stage-display text-balance leading-[1]", s)}>{children}</h2>
      {lead && <p className="max-w-xl text-pretty text-lg leading-8 opacity-85">{lead}</p>}
    </div>
  );
}

export type Linha = { title: string; text: ReactNode; href?: string; meta?: ReactNode };

/** Lista em linhas: nome grande, explicação ao lado e, se for link, a linha toda clica. No celular, mais de seis itens abrem aos poucos. */
export function Linhas({ items, className, compact }: { items: Linha[]; className?: string; compact?: boolean }) {
  return (
    <Mais n={5} total={items.length} nome="itens">
    <ul data-linhas className={cn("border-b border-current/20", className)}>
      {items.map(({ title, text, href, meta }) => {
        const out = !!href && isExternalHref(href);
        const Arrow = out ? ArrowUpRight : ArrowRight;
        return (
          <li key={title} className="group relative border-t border-current/20">
            <div className={cn("grid grid-cols-[minmax(0,1fr)] items-baseline gap-x-8 gap-y-1.5 break-words pr-9 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]", compact ? "py-4" : "py-5 sm:py-6")}>
              <h3 className={cn("font-black tracking-tight", compact ? "text-lg" : "text-xl sm:text-2xl")}>
                {href ? (
                  <Link
                    href={href}
                    {...(out && { target: "_blank", rel: "noopener noreferrer" })}
                    className="underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-current"
                  >
                    {title}
                    {out && <NewTabNote />}
                  </Link>
                ) : (
                  title
                )}
              </h3>
              <div className="leading-7 opacity-85">
                {text}
                {meta && <div className="mt-1 text-sm">{meta}</div>}
              </div>
            </div>
            {href && <Arrow size={20} aria-hidden className="absolute right-1 top-7 transition-transform duration-200 group-hover:translate-x-1" />}
          </li>
        );
      })}
    </ul>
    </Mais>
  );
}

export function Duvidas({ title = "Perguntas comuns", items, more = true }: { title?: string; items: { q: string; a: ReactNode }[]; more?: boolean }) {
  return (
    <Bloco tom="muted">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
        <div>
          <Titulo size="md">{title}</Titulo>
          {more && (
            <TextLink href="/help" variant="action" className="mt-4">
              Abrir a central de ajuda
            </TextLink>
          )}
        </div>
        <Accordion items={items.map(({ q, a }) => ({ title: q, content: a }))} defaultOpen={0} />
      </div>
    </Bloco>
  );
}

/** Fim de página: uma frase, uma ação e no máximo três saídas. Vermelho, a cor da ação. */
export function Fecho({
  title,
  text,
  primary,
  links = [],
  borda,
}: {
  title: ReactNode;
  text?: ReactNode;
  /** Sem isto, a ação é criar a conta (ou abrir o painel de quem já entrou). */
  primary?: ReactNode;
  links?: { label: string; href: string }[];
  borda?: EdgeVariant;
}) {
  return (
    <Section tone="primary" texture="none" edgeTop={borda} className="[&>div]:border-b-0" innerClassName="py-14 sm:py-20 lg:py-28">
      <div className={cn(WIDE, "grid items-end gap-x-16 gap-y-10 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0")}>
        <div>
          <h2 className="stage-display text-balance text-4xl leading-[0.97] sm:text-6xl lg:text-7xl">{title}</h2>
          {text && <p className="mt-6 max-w-xl text-lg leading-8">{text}</p>}
        </div>
        <div>
          {primary ?? <ContaCta />}
          {links.length > 0 && (
            <ul className="mt-7 border-t border-current/35">
              {links.map((l) => (
                <li key={l.href} className="border-b border-current/35">
                  <TextLink href={l.href} variant="action" className="flex min-h-12 w-full justify-between focus-visible:outline-current">
                    {l.label}
                  </TextLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Section>
  );
}
