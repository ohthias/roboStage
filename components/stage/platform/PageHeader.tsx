import type { ReactNode } from "react";
import { cn, type Tone } from "../lib";
import { Flower, Gear, Sparkle, Starburst } from "../decor/Stickers";

/* ------------------------------------------------------------------ */
/*  Páginas do dashboard: contêiner e cabeçalho padrão                 */
/* ------------------------------------------------------------------ */

const WIDTH = {
  md: "max-w-4xl",
  lg: "max-w-5xl",
  wide: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-[1440px]",
} as const;

/**
 * PageShell — contêiner das páginas do dashboard: mesma largura,
 * respiro e ritmo vertical em todas as ferramentas.
 */
export function PageShell({
  children,
  width = "xl",
  density = "default",
  className,
  as: As = "div",
}: {
  children: ReactNode;
  width?: keyof typeof WIDTH;
  /** `compact` para páginas de detalhe (um projeto, uma decisão), com blocos mais próximos. */
  density?: "default" | "compact";
  className?: string;
  as?: "div" | "main" | "section";
}) {
  return (
    <As
      className={cn(
        "mx-auto w-full min-w-0 px-4 py-6 text-base-content sm:px-6 lg:px-8 lg:py-8",
        density === "compact" ? "space-y-6" : "space-y-8",
        WIDTH[width],
        className,
      )}
    >
      {children}
    </As>
  );
}

const STICKERS = {
  starburst: Starburst,
  flower: Flower,
  gear: Gear,
  sparkle: Sparkle,
} as const;

const HIGHLIGHT: Record<"primary" | "secondary" | "accent" | "success", string> = {
  primary: "bg-primary text-primary-content",
  secondary: "bg-secondary text-secondary-content",
  accent: "bg-accent text-accent-content",
  success: "bg-success text-success-content",
};

/**
 * PageHeader — cabeçalho das ferramentas do dashboard no padrão da marca:
 * kicker mono `/ SEÇÃO`, título black com o trecho `highlight` num bloco
 * inclinado, descrição curta, ações à direita e um sticker discreto.
 *
 * ```tsx
 * <PageHeader kicker="Testes" title="Lab" highlight="Test" description="…" actions={<Button/>} />
 * ```
 */
export function PageHeader({
  kicker,
  title,
  highlight,
  highlightTone = "primary",
  description,
  actions,
  icon,
  sticker = "starburst",
  stickerTone = "accent",
  children,
  className,
}: {
  kicker?: string;
  title: ReactNode;
  /** Trecho em destaque, depois do título (ex.: "Lab" + "Test"). */
  highlight?: ReactNode;
  highlightTone?: keyof typeof HIGHLIGHT;
  description?: ReactNode;
  actions?: ReactNode;
  /** Emoji ou ícone antes do título (páginas de item, como uma pasta). */
  icon?: ReactNode;
  sticker?: keyof typeof STICKERS | false;
  stickerTone?: Tone;
  /** Linha extra embaixo (abas, filtros, resumo). */
  children?: ReactNode;
  className?: string;
}) {
  const Sticker = sticker ? STICKERS[sticker] : null;
  return (
    <header className={cn("relative border-b border-base-300 pb-6", className)}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 max-w-2xl">
          {kicker && <p className="stage-kicker text-base-content/45">/ {kicker}</p>}
          <h1 className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 break-words text-3xl font-black leading-[1.05] tracking-tight sm:text-4xl">
            {icon && <span className="shrink-0">{icon}</span>}
            <span>
              {title}
              {highlight && (
                <span className={cn("ml-0.5 inline-block -rotate-1 px-1.5 italic", HIGHLIGHT[highlightTone])}>{highlight}</span>
              )}
            </span>
            {Sticker && (
              <Sticker size={34} tone={stickerTone} motion="spin" className="pointer-events-none ml-1 hidden shrink-0 sm:inline-block" />
            )}
          </h1>
          {description && (
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-base-content/60 sm:text-base">{description}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pb-1">{actions}</div>}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </header>
  );
}

/**
 * HeaderStat — número de resumo para a linha de baixo do cabeçalho.
 * O primeiro pode ir `filled` (tom cheio com sombra dura).
 */
export function HeaderStat({
  label,
  value,
  filled,
}: {
  label: string;
  value: ReactNode;
  filled?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-tl-xl rounded-br-xl border px-4 py-2.5",
        filled ? "stage-noise stage-shadow border-transparent bg-primary text-primary-content" : "border-base-300 bg-base-100",
      )}
    >
      <p className="text-2xl font-black leading-none tracking-tight">{value}</p>
      <p className="stage-label mt-1 opacity-70">{label}</p>
    </div>
  );
}
