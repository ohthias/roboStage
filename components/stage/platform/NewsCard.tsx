import Image from "next/image";
import Link from "@/components/stage/core/StageLink";
import type { ReactNode } from "react";
import { ArrowRight, CalendarDays, Clock } from "lucide-react";
import { cn, textureClass, type Texture } from "../lib";
import { Tape } from "../core/Media";
import { NECTA, NECTA_ORDER, isNectaKindName, nectaKindOf, type NectaKind } from "./necta";

/* ------------------------------------------------------------------ */
/*  NewsCard — uma publicação do NECTA, com a cara do próprio tipo.     */
/*                                                                      */
/*  Mesmos três layouts de antes (vertical, horizontal, destaque) e a   */
/*  mesma API; o que muda é a "assinatura" de cada tipo:                 */
/*                                                                      */
/*    Notícia     jornal: fio duplo de cabeçalho, capa em colunas        */
/*    Evento      ingresso: picote com recortes e canhoto com a data     */
/*    Comunidade  polaroide com fita, levemente torta (endireita no hover)*/
/*    Tutorial    caderno quadriculado com margem e "passo a passo"      */
/*    Atualização terminal: fundo noite, barra de janela, texto mono     */
/*                                                                      */
/*  Em todos: selo com a letra do tipo e a faixa N·E·C·T·A com a letra   */
/*  acesa. Sem foto, a capa é desenhada pelo tipo (nada de cor chapada). */
/*  O tipo vem de `kind` ou, se faltar, da `tag` (nectaKindOf).          */
/*                                                                      */
/*  Acessibilidade: o título é o único link (esticado sobre o card); o   */
/*  tipo aparece em texto; capas e enfeites são aria-hidden; a data vai  */
/*  num <time> quando `dateTime` é passado. Movimento só no hover e com  */
/*  motion-safe:.                                                        */
/* ------------------------------------------------------------------ */

/**
 * Hosts externos que estão em `images.remotePatterns` no next.config
 * (passam pelo otimizador do Next). Qualquer outra URL externa é renderizada
 * com `unoptimized`, então o componente aceita imagens de qualquer origem.
 */
const OPTIMIZED_REMOTE_HOSTS = [/\.supabase\.co$/];

function isExternalImage(src: string) {
  return /^(https?:)?\/\//.test(src) || src.startsWith("data:") || src.startsWith("blob:");
}

function shouldSkipOptimization(src: string) {
  if (!isExternalImage(src)) return false;
  try {
    const { hostname } = new URL(src, "https://local.invalid");
    return !OPTIMIZED_REMOTE_HOSTS.some((re) => re.test(hostname));
  } catch {
    return true;
  }
}

/** Dia e mês curtos ("10", "DEZ") de uma data ISO, para o canhoto do ingresso. */
function dayMonth(iso?: string) {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const month = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toUpperCase();
  return { day: String(d.getDate()).padStart(2, "0"), month };
}

/* ------------------------------------------------------ estilo por tipo */

/** Classes literais (o Tailwind precisa achá-las no código). */
const KIND = {
  noticia: {
    fill: "bg-primary text-primary-content",
    text: "text-primary",
    chip: "bg-primary text-primary-content",
    shadow: "shadow-[8px_8px_0_0_var(--color-primary)]",
    hoverShadow: "hover:shadow-[6px_6px_0_0_var(--color-primary)]",
    hoverBorder: "hover:border-primary/50",
    veil: "from-black/85 via-black/40 to-transparent",
  },
  evento: {
    fill: "bg-secondary text-secondary-content",
    text: "text-secondary",
    chip: "bg-secondary text-secondary-content",
    shadow: "shadow-[8px_8px_0_0_var(--color-secondary)]",
    hoverShadow: "hover:shadow-[6px_6px_0_0_var(--color-secondary)]",
    hoverBorder: "hover:border-secondary/50",
    veil: "from-[color-mix(in_oklab,var(--color-secondary)_70%,black)] via-black/45 to-transparent",
  },
  comunidade: {
    fill: "bg-accent text-accent-content",
    text: "text-[color-mix(in_oklab,var(--color-accent)_55%,var(--color-base-content))]",
    chip: "bg-accent text-accent-content",
    shadow: "shadow-[8px_8px_0_0_var(--color-accent)]",
    hoverShadow: "hover:shadow-[6px_6px_0_0_var(--color-accent)]",
    hoverBorder: "hover:border-accent",
    veil: "from-black/85 via-black/40 to-transparent",
  },
  tutorial: {
    fill: "bg-success text-success-content",
    text: "text-success",
    chip: "bg-success text-success-content",
    shadow: "shadow-[8px_8px_0_0_var(--color-success)]",
    hoverShadow: "hover:shadow-[6px_6px_0_0_var(--color-success)]",
    hoverBorder: "hover:border-success/50",
    veil: "from-[color-mix(in_oklab,var(--color-success)_55%,black)] via-black/45 to-transparent",
  },
  atualizacao: {
    fill: "stage-night",
    text: "text-base-content",
    // Sempre claro: o card de atualização é noite nos dois temas.
    chip: "bg-[oklch(97%_0.008_70)] text-[var(--stage-night)]",
    shadow: "shadow-[8px_8px_0_0_var(--stage-shadow)]",
    hoverShadow: "hover:shadow-[6px_6px_0_0_var(--stage-shadow)]",
    hoverBorder: "hover:border-base-content/40",
    veil: "from-[var(--stage-night)] via-[color-mix(in_oklab,var(--stage-night)_60%,transparent)] to-transparent",
  },
} satisfies Record<NectaKind, Record<string, string>>;

/** Fundo quadriculado do caderno (tutorial). */
const GRAPH_PAPER =
  "bg-[linear-gradient(color-mix(in_oklab,var(--color-success)_14%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_oklab,var(--color-success)_14%,transparent)_1px,transparent_1px)] bg-[size:18px_18px]";

/* ------------------------------------------------------------- peças */

/** Selo do tipo: a letra num quadrado + o nome. É texto: o leitor de tela lê "Evento". */
function KindBadge({ kind, onDark = false, className }: { kind: NectaKind; onDark?: boolean; className?: string }) {
  const k = NECTA[kind];
  const Icon = k.icon;
  return (
    <span
      className={cn(
        "stage-label inline-flex items-center gap-1.5 rounded-tl-md rounded-br-md py-1 pl-1 pr-2",
        onDark ? "bg-black/55 text-white backdrop-blur-sm" : "bg-base-100 text-base-content shadow-[2px_2px_0_0_var(--stage-shadow)]",
        className,
      )}
    >
      <span aria-hidden className={cn("grid size-5 place-items-center rounded-tl-[5px] rounded-br-[5px] font-mono text-[11px] font-black", KIND[kind].chip)}>
        {k.letter}
      </span>
      <Icon size={12} aria-hidden className="opacity-70" />
      {k.label}
    </span>
  );
}

/** N·E·C·T·A com a letra do tipo acesa (assinatura do sistema; decorativa). */
function NectaStrip({ kind, onDark = false, className }: { kind: NectaKind; onDark?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex items-center gap-0.5 font-mono text-[10px] font-black", className)}>
      {NECTA_ORDER.map((k) => (
        <span
          key={k}
          className={cn(
            "grid size-4 place-items-center rounded-[3px] transition-transform duration-300",
            k === kind
              ? cn(KIND[k].chip, "motion-safe:group-hover:-translate-y-0.5")
              : onDark
                ? "text-white/60 ring-1 ring-white/20"
                : "text-base-content/35 ring-1 ring-base-content/15",
          )}
        >
          {NECTA[k].letter}
        </span>
      ))}
    </span>
  );
}

/**
 * Capa desenhada pelo tipo, quando não há foto. `compact` = miniatura
 * (layout horizontal): só o essencial, sem texto miúdo.
 */
function KindCover({
  kind,
  compact,
  side,
  color,
  texture,
  zoomClass,
}: {
  kind: NectaKind;
  compact?: boolean;
  /** Destaque: o desenho vai para a metade direita (o texto fica à esquerda); some no celular. */
  side?: boolean;
  color?: string;
  texture: Texture;
  zoomClass: string;
}) {
  const Icon = NECTA[kind].icon;
  const depth =
    "absolute inset-0 bg-[radial-gradient(120%_90%_at_15%_0%,rgb(255_255_255/0.22),transparent_55%),radial-gradient(110%_90%_at_100%_100%,rgb(0_0_0/0.28),transparent_60%)]";

  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 z-0 overflow-hidden", KIND[kind].fill, textureClass[texture])}
      style={color ? { backgroundColor: color } : undefined}
    >
      <div
        className={cn(
          "absolute",
          side ? cn("inset-y-[16%] hidden w-[40%] opacity-80 sm:block", kind === "evento" ? "right-36" : "right-[6%]") : "inset-0",
          zoomClass,
        )}
      >
        {kind === "noticia" && (
          // Jornal: manchete + duas colunas de linhas.
          <div className={cn("absolute inset-0 flex flex-col", compact ? "gap-1.5 p-3" : "gap-2.5 p-[9%]")}>
            <span className="block h-[3px] w-full bg-white/50" />
            <span className={cn("block rounded-sm bg-white/35", compact ? "h-2.5 w-4/5" : "h-[14%] w-3/4")} />
            <span className={cn("block rounded-sm bg-white/25", compact ? "h-1.5 w-3/5" : "h-[7%] w-1/2")} />
            <div className="grid flex-1 grid-cols-2 gap-[6%]">
              {[0, 1].map((c) => (
                <span key={c} className="block bg-[repeating-linear-gradient(180deg,rgb(255_255_255/0.22)_0_2px,transparent_2px_8px)]" />
              ))}
            </div>
          </div>
        )}

        {kind === "evento" && (
          // Ingresso: contorno picotado e o calendário.
          <>
            <span className={cn("absolute rounded-xl border-2 border-dashed border-white/35", compact ? "inset-2" : "inset-[8%]")} />
            <span className="absolute inset-0 grid place-items-center">
              <Icon strokeWidth={1.4} className={cn("text-white/80", compact ? "size-10" : "size-[34%]")} />
            </span>
          </>
        )}

        {kind === "comunidade" && (
          // Pessoas: círculos sobrepostos sobre pontilhado.
          <>
            <span className="absolute inset-0 bg-[radial-gradient(rgb(0_0_0/0.16)_1px,transparent_1.2px)] bg-[size:14px_14px]" />
            <span className="absolute inset-0 flex items-center justify-center">
              {["bg-primary", "bg-secondary", "bg-base-100"].map((c, i) => (
                <span
                  key={c}
                  className={cn(
                    "block rounded-full border-[3px] border-[var(--stage-outline)]",
                    c,
                    compact ? "size-8" : "size-[22%]",
                    i > 0 && (compact ? "-ml-3" : "-ml-[6%]"),
                  )}
                />
              ))}
            </span>
          </>
        )}

        {kind === "tutorial" && (
          // Caderno: quadriculado + passos ligados.
          <>
            <span className="stage-grid-on-color absolute inset-0 [background-size:16px_16px]" />
            <span className="absolute inset-0 flex items-center justify-center gap-[5%]">
              {(compact ? [1, 2] : [1, 2, 3]).map((n, i, arr) => (
                <span key={n} className="flex items-center gap-[5%]">
                  <span
                    className={cn(
                      "grid place-items-center rounded-full border-2 border-white/80 font-mono font-black text-white",
                      compact ? "size-7 text-xs" : "size-12 text-lg",
                    )}
                  >
                    {n}
                  </span>
                  {i < arr.length - 1 && <span className={cn("block h-0.5 bg-white/60", compact ? "w-3" : "w-8")} />}
                </span>
              ))}
            </span>
          </>
        )}

        {kind === "atualizacao" && (
          // Terminal: linhas de changelog (+ ~ −).
          compact ? (
            <span className="absolute inset-0 grid place-items-center">
              <Icon strokeWidth={1.4} className="size-10 text-white/75" />
            </span>
          ) : (
            <div className="absolute inset-0 flex flex-col justify-center gap-2 p-[9%] font-mono text-xs leading-none sm:text-sm">
              <span className="text-success">+ novo recurso</span>
              <span className="text-accent">~ melhorado</span>
              <span className="text-error/90">− corrigido</span>
              <span className="text-white/50">
                $ robostage --versão<span className="ml-0.5 inline-block w-[0.6em] bg-white/70 motion-safe:animate-blink">&nbsp;</span>
              </span>
            </div>
          )
        )}
      </div>
      <span className={depth} />
    </div>
  );
}

/** Barra de janela (atualização): três pontos + "changelog". */
function WindowBar({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em]", className)}>
      <span className="size-2.5 rounded-full bg-error" />
      <span className="size-2.5 rounded-full bg-warning" />
      <span className="size-2.5 rounded-full bg-success" />
      <span className="ml-2 opacity-60">changelog</span>
    </span>
  );
}

/** Recortes de ingresso: meio-círculos nas pontas de uma linha picotada. */
function TicketNotches({ direction = "row", className }: { direction?: "row" | "col"; className?: string }) {
  return direction === "row" ? (
    <span aria-hidden className={cn("pointer-events-none relative z-[3] block h-0 border-t-2 border-dashed border-base-300", className)}>
      <span className="absolute -left-3 -top-3 size-6 rounded-full border border-base-300 bg-base-100" />
      <span className="absolute -right-3 -top-3 size-6 rounded-full border border-base-300 bg-base-100" />
    </span>
  ) : (
    <span aria-hidden className={cn("pointer-events-none relative z-[3] block w-0 self-stretch border-l-2 border-dashed border-base-300", className)}>
      <span className="absolute -left-3 -top-3 size-6 rounded-full border border-base-300 bg-base-100" />
      <span className="absolute -bottom-3 -left-3 size-6 rounded-full border border-base-300 bg-base-100" />
    </span>
  );
}

/* ================================================================ CARD */

/** NewsCard — publicação do NECTA. Layouts: vertical, horizontal e destaque (texto sobre a imagem). */
export function NewsCard({
  title,
  excerpt,
  image,
  color,
  tag,
  kind: kindProp,
  date,
  dateTime,
  readingTime,
  href,
  layout = "vertical",
  unoptimized,
  texture = "both",
  className,
}: {
  title: string;
  excerpt?: string;
  /** Caminho local (/img/x.jpg) ou URL externa (https://…). Vazio → capa desenhada pelo tipo. */
  image?: string | null;
  /** Cor da capa quando não há imagem (qualquer cor CSS). Padrão: a cor do tipo. */
  color?: string;
  /** Textura da capa quando não há imagem. Padrão: grão + papel. */
  texture?: Texture;
  /** Rótulo livre (categoria do editor, liga…). Aparece junto do tipo quando diz outra coisa. */
  tag?: string;
  /** Tipo NECTA. Sem ele, o tipo sai da `tag` (e cai em Notícia). */
  kind?: NectaKind;
  /** Data já formatada para exibir. */
  date: string;
  /** Data ISO (AAAA-MM-DD): vira <time dateTime> e o canhoto do ingresso. */
  dateTime?: string;
  readingTime?: string;
  href: string;
  layout?: "vertical" | "horizontal" | "featured";
  /** Força ligar/desligar a otimização do next/image. Padrão: automático pela origem da URL. */
  unoptimized?: boolean;
  className?: string;
}) {
  const kind = kindProp ?? nectaKindOf(tag);
  const k = KIND[kind];
  const src = image?.trim() || "";
  const hasImage = Boolean(src);
  const skipOptimization = unoptimized ?? shouldSkipOptimization(src);
  const stub = dayMonth(dateTime);
  // A tag só aparece quando acrescenta algo ao nome do tipo
  // ("Desenvolvimento" numa Atualização, "FLL" no banner das ligas).
  const extraTag = tag && !isNectaKindName(tag, kind) ? tag : undefined;

  /**
   * Camada de mídia: ocupa todo o container pai (que precisa ser `relative`)
   * e fica SEMPRE atrás do conteúdo (z-0). A foto nunca recebe textura.
   */
  const media = (sizes: string, zoomClass: string, compact = false, side = false) =>
    hasImage ? (
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-base-200">
        <Image src={src} alt="" fill sizes={sizes} unoptimized={skipOptimization} referrerPolicy="no-referrer" className={cn("object-cover", zoomClass)} />
      </div>
    ) : (
      <KindCover kind={kind} compact={compact} side={side} color={color} texture={texture} zoomClass={zoomClass} />
    );

  const dateEl = dateTime ? <time dateTime={dateTime.slice(0, 10)}>{date}</time> : date;
  const meta = (extra?: ReactNode) => (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] opacity-70">
      <span className="inline-flex items-center gap-1">
        <CalendarDays size={11} aria-hidden /> {dateEl}
      </span>
      {readingTime && (
        <span className="inline-flex items-center gap-1">
          <Clock size={11} aria-hidden /> {readingTime}
        </span>
      )}
      {extra}
    </p>
  );
  const extraTagEl = extraTag && <span className="stage-label opacity-80">· {extraTag}</span>;
  const titleLink = (
    <Link href={href} className="outline-none after:absolute after:inset-0 after:z-10 focus-visible:underline">
      {title}
    </Link>
  );
  // Foco visível no card inteiro (o link é esticado).
  const focusRing = "focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-primary";

  /* ------------------------------------------------------------ destaque */
  if (layout === "featured")
    return (
      <article
        data-necta={kind}
        className={cn(
          "group relative isolate flex min-h-[22rem] flex-col justify-end overflow-hidden rounded-tl-[30px] rounded-br-[30px] p-6 text-white sm:p-8",
          k.shadow,
          kind === "comunidade" && "motion-safe:-rotate-[0.6deg] motion-safe:transition-transform motion-safe:hover:rotate-0",
          focusRing,
          className,
        )}
      >
        {media("(min-width: 768px) 66vw, 100vw", "transition-transform duration-700 motion-safe:group-hover:scale-105", false, true)}
        <span aria-hidden className={cn("pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t", hasImage ? k.veil : kind === "comunidade" ? "from-black/75 via-black/35 to-transparent" : "from-black/45 via-black/10 to-transparent")} />
        {kind === "tutorial" && <span aria-hidden className="stage-grid-on-color pointer-events-none absolute inset-0 z-[1] opacity-60" />}

        {/* Topo: assinatura do tipo */}
        <div className={cn("absolute inset-x-6 top-6 z-[2] flex items-start justify-between gap-3 sm:inset-x-8", kind === "evento" && "sm:right-36")}>
          {kind === "atualizacao" ? <WindowBar className="rounded-full bg-black/50 px-3 py-1.5 text-white backdrop-blur-sm" /> : <KindBadge kind={kind} onDark />}
          <NectaStrip kind={kind} onDark className="rounded-md bg-black/40 p-1 backdrop-blur-sm" />
        </div>
        {kind === "comunidade" && <Tape className="left-1/2 -top-2 -translate-x-1/2" rotate={-4} />}

        {/* Canhoto do ingresso (evento) */}
        {kind === "evento" && (
          <div aria-hidden className="absolute inset-y-0 right-0 z-[2] hidden w-28 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-white/40 bg-secondary text-secondary-content sm:flex">
            <span className="absolute -left-3 -top-3 size-6 rounded-full bg-base-100" />
            <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-base-100" />
            <CalendarDays size={20} className="opacity-80" />
            {stub ? (
              <>
                <span className="stage-display text-4xl leading-none">{stub.day}</span>
                <span className="font-mono text-xs tracking-[0.2em]">{stub.month}</span>
              </>
            ) : (
              <span className="font-mono text-xs tracking-[0.2em]">AGENDA</span>
            )}
          </div>
        )}

        <div className={cn("relative z-[2] max-w-xl space-y-3", kind === "evento" && "sm:pr-28")}>
          {kind === "noticia" && <span aria-hidden className="block h-1.5 w-24 border-y-2 border-white/80" />}
          {kind === "atualizacao" && <KindBadge kind={kind} onDark />}
          <h3 className={cn("text-2xl font-black leading-tight tracking-tight sm:text-4xl", kind === "atualizacao" && "font-mono tracking-tighter")}>
            {kind === "atualizacao" && <span aria-hidden className="mr-2 text-success">›</span>}
            {titleLink}
          </h3>
          {excerpt && <p className="line-clamp-2 text-sm text-white/85 sm:text-base">{excerpt}</p>}
          {meta(
            <>
              {extraTagEl}
              {kind === "tutorial" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success px-2 py-0.5 text-success-content">
                  Passo a passo <ArrowRight size={11} aria-hidden className="transition-transform motion-safe:group-hover:translate-x-0.5" />
                </span>
              )}
            </>,
          )}
        </div>
      </article>
    );

  /* ---------------------------------------------------------- horizontal */
  if (layout === "horizontal") {
    const dark = kind === "atualizacao";
    return (
      <article
        data-necta={kind}
        className={cn(
          "group relative flex items-stretch gap-4 overflow-hidden rounded-tl-2xl rounded-br-2xl border p-3 transition-[border-color,transform] duration-300",
          dark ? "stage-night border-white/10" : "stage-paper border-base-300 bg-base-100",
          kind === "tutorial" && GRAPH_PAPER,
          !dark && k.hoverBorder,
          kind === "comunidade" && "motion-safe:-rotate-[0.4deg] motion-safe:hover:rotate-0",
          focusRing,
          className,
        )}
      >
        {/* Miniatura: polaroide na comunidade, capa do tipo nos outros */}
        <div
          className={cn(
            "relative aspect-square w-24 shrink-0 sm:w-28",
            kind === "comunidade"
              ? "rotate-[-3deg] bg-base-100 p-1.5 pb-4 shadow-[2px_3px_0_0_var(--stage-shadow)] ring-1 ring-base-300 transition-transform duration-300 motion-safe:group-hover:rotate-0"
              : "overflow-hidden rounded-tl-xl rounded-br-xl",
          )}
        >
          <div className="relative size-full overflow-hidden">{media("128px", "transition-transform duration-500 motion-safe:group-hover:scale-105", true)}</div>
          {kind === "comunidade" && <Tape className="-top-2.5 left-1/2 h-4 w-12 -translate-x-1/2" rotate={6} />}
        </div>

        {kind === "evento" && <TicketNotches direction="col" className="-my-3" />}

        <div className={cn("min-w-0 flex-1 space-y-1.5 py-1", kind === "tutorial" && "border-l-2 border-error/40 pl-3")}>
          <p className={cn("stage-label flex flex-wrap items-center gap-2", dark ? "text-white/80" : k.text)}>
            <span aria-hidden className={cn("grid size-4 place-items-center rounded-[3px] font-mono text-[10px] font-black", k.chip)}>
              {NECTA[kind].letter}
            </span>
            {NECTA[kind].label}
            {extraTag && <span className="opacity-70">· {extraTag}</span>}
          </p>
          <h3 className={cn("line-clamp-2 font-black leading-snug tracking-tight", dark && "font-mono tracking-tighter")}>
            {dark && <span aria-hidden className="mr-1.5 text-success">›</span>}
            {titleLink}
          </h3>
          {meta()}
        </div>
      </article>
    );
  }

  /* ------------------------------------------------------------ vertical */
  const dark = kind === "atualizacao";
  return (
    <article
      data-necta={kind}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-tl-[30px] rounded-br-[30px] border transition-[transform,box-shadow,border-color] duration-300 motion-safe:hover:-translate-y-1",
        dark ? "stage-night border-white/10" : "stage-paper border-base-300 bg-base-100",
        k.hoverShadow,
        kind === "comunidade" && "motion-safe:-rotate-[0.6deg] motion-safe:hover:rotate-0",
        focusRing,
        className,
      )}
    >
      {/* Mídia: polaroide (com moldura branca e fita) na comunidade */}
      <div className={cn("relative", kind === "comunidade" ? "bg-base-100 p-3 pb-0" : "")}>
        <div
          className={cn(
            "relative aspect-video overflow-hidden",
            kind === "comunidade" ? "rotate-[-1.2deg] ring-1 ring-base-300 transition-transform duration-300 motion-safe:group-hover:rotate-0" : kind !== "evento" && "border-b border-base-300",
            dark && "border-white/10",
          )}
        >
          {media("(min-width: 768px) 33vw, 100vw", "transition-transform duration-500 motion-safe:group-hover:scale-105")}
          <span className="absolute left-4 top-4 z-[2]">
            {dark ? <WindowBar className="rounded-full bg-black/50 px-3 py-1.5 text-white backdrop-blur-sm" /> : <KindBadge kind={kind} />}
          </span>
        </div>
        {kind === "comunidade" && <Tape className="-top-1 left-1/2 -translate-x-1/2" rotate={-3} />}
      </div>

      {kind === "evento" && <TicketNotches direction="row" />}

      <div className={cn("relative flex flex-1 gap-4 p-5", kind === "tutorial" && GRAPH_PAPER)}>
        {/* Canhoto com a data (evento) */}
        {kind === "evento" && (
          <div aria-hidden className="flex h-16 w-14 shrink-0 flex-col items-center justify-center self-start rounded-tl-lg rounded-br-lg bg-secondary text-secondary-content">
            {stub ? (
              <>
                <span className="stage-display text-2xl leading-none">{stub.day}</span>
                <span className="font-mono text-[10px] tracking-[0.15em]">{stub.month}</span>
              </>
            ) : (
              <CalendarDays size={20} />
            )}
          </div>
        )}
        {/* Margem vermelha do caderno (tutorial) */}
        {kind === "tutorial" && <span aria-hidden className="absolute inset-y-0 left-3 w-0.5 bg-error/35" />}

        <div className={cn("flex min-w-0 flex-1 flex-col gap-2", kind === "tutorial" && "pl-2")}>
          {kind === "noticia" && (
            <p className={cn("flex items-center gap-2 border-y-[3px] border-double border-base-content/70 py-1 font-mono text-[10px] font-black uppercase tracking-[0.25em]", k.text)}>
              NECTA · Notícia{extraTag && <span className="text-base-content/60">· {extraTag}</span>}
            </p>
          )}
          {dark && (
            <p className="flex flex-wrap items-center gap-2">
              <KindBadge kind={kind} onDark />
              {extraTag && <span className="stage-label text-white/70">{extraTag}</span>}
            </p>
          )}
          {kind !== "noticia" && !dark && extraTag && <p className={cn("stage-label", k.text)}>{extraTag}</p>}

          <h3 className={cn("text-lg font-black leading-snug tracking-tight", dark && "font-mono tracking-tighter")}>
            {dark && <span aria-hidden className="mr-1.5 text-success">›</span>}
            {titleLink}
          </h3>
          {excerpt && <p className={cn("line-clamp-3 text-sm leading-relaxed", dark ? "text-white/70" : "text-base-content/70")}>{excerpt}</p>}

          <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
            {meta(
              kind === "tutorial" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-success px-2 py-0.5 text-success-content">
                  Passo a passo <ArrowRight size={11} aria-hidden className="transition-transform motion-safe:group-hover:translate-x-0.5" />
                </span>
              ) : undefined,
            )}
            <NectaStrip kind={kind} onDark={dark} />
          </div>
        </div>
      </div>
    </article>
  );
}
