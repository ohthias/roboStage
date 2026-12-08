import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import {
  ButtonLink,
  Card,
  Gear,
  Kicker,
  Reveal,
  Sparkle,
  Starburst,
  cn,
  toneSoft,
  toneText,
  type Tone,
} from "@/components/stage";

/* ------------------------------------------------------------------ */
/*  Blocos das páginas institucionais (sobre, apoie, assets, notícias…) */
/*  montados com a Stage UI.                                            */
/* ------------------------------------------------------------------ */

export const isExternal = (href: string) => /^https?:\/\//.test(href);
export const extProps = (href: string) =>
  isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};

/** Seta certa para o destino: externo ↗, âncora ↓, interno →. */
export function LinkArrow({
  href,
  size = 16,
  className,
}: {
  href: string;
  size?: number;
  className?: string;
}) {
  if (isExternal(href))
    return <ArrowUpRight size={size} aria-hidden className={className} />;
  if (href.startsWith("#"))
    return (
      <ArrowDown
        size={size}
        aria-hidden
        className={cn(
          "transition-transform group-hover:translate-y-1",
          className,
        )}
      />
    );
  return (
    <ArrowRight
      size={size}
      aria-hidden
      className={cn(
        "transition-transform group-hover:translate-x-1",
        className,
      )}
    />
  );
}

/** Ícone em caixa de canto recortado que enche no hover do card. */
export function IconTile({
  icon: Icon,
  tone = "primary",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const s = {
    sm: "size-10 rounded-tl-lg rounded-br-lg",
    md: "size-12 rounded-tl-xl rounded-br-xl",
    lg: "size-14 rounded-tl-xl rounded-br-xl",
  }[size];
  const px = { sm: 18, md: 22, lg: 24 }[size];
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center transition-colors duration-300",
        s,
        toneSoft[tone],
        className,
      )}
    >
      <Icon size={px} strokeWidth={1.8} aria-hidden />
    </span>
  );
}

/** Rótulo mono colorido ("CÓDIGO", "PROJETO"). */
export function ToneLabel({
  tone = "primary",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-[10px] font-bold uppercase tracking-[0.18em]",
        toneText[tone],
        className,
      )}
    >
      {children}
    </p>
  );
}

/**
 * Card inteiro clicável: `Card` interativo da Stage UI dentro de um link.
 * `featured` usa o canto recortado + sombra dura.
 */
export function LinkCard({
  href,
  children,
  featured,
  dashed,
  tone,
  className,
  cardClassName,
}: {
  href: string;
  children: ReactNode;
  featured?: boolean;
  dashed?: boolean;
  tone?: Tone;
  className?: string;
  cardClassName?: string;
}) {
  return (
    <a
      href={href}
      {...extProps(href)}
      className={cn(
        "group block h-full rounded-tl-[2rem] rounded-br-[2rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary",
        className,
      )}
    >
      <Card
        interactive
        featured={featured}
        corner={!featured}
        tone={tone}
        className={cn(
          "flex h-full flex-col border",
          dashed ? "border-dashed border-base-content/25" : "border-base-300",
          cardClassName,
        )}
      >
        {children}
      </Card>
    </a>
  );
}

/** Cabeçalho de seção solto, com kicker da Stage UI e título black. */
export function MiniHeading({
  kicker,
  title,
  className,
}: {
  kicker: string;
  title: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Kicker>{kicker.replace(/^\s*\/\s*/, "")}</Kicker>
      <h3 className="stage-display mt-2 text-2xl sm:text-3xl">{title}</h3>
    </div>
  );
}

/**
 * CTA final das páginas institucionais: card azul de canto recortado com
 * sombra dura e stickers. Mesma API do `CtaBlock` das ligas.
 */
export function PublicCta({
  kicker,
  title,
  text,
  actions,
  icon: Icon,
  tone = "secondary",
}: {
  kicker: string;
  title: string;
  text: string;
  icon?: LucideIcon;
  tone?: "secondary" | "primary";
  actions: {
    label: string;
    href: string;
    variant: "accent" | "primary" | "ghost";
    download?: boolean;
  }[];
}) {
  return (
    <section className="px-6 py-24">
      <Card
        tone="secondary"
        featured
        className="stage-grid-on-color relative mx-auto max-w-6xl overflow-hidden rounded-tl-[2.5rem] rounded-br-[2.5rem] px-8 py-14 sm:px-14"
      >
        <Gear
          size={190}
          tone="accent"
          motion="spin"
          className="absolute -right-12 -top-12 hidden sm:inline-block"
        />
        <Starburst
          size={70}
          tone="primary"
          rotate={12}
          className="absolute bottom-8 right-16 hidden md:inline-grid"
        />
        <Sparkle
          size={28}
          tone="paper"
          shadow={false}
          className="absolute bottom-24 right-56 hidden md:inline-block"
        />

        <div className="relative max-w-2xl">
          <p className="stage-kicker inline-flex items-center gap-2 opacity-75">
            {Icon && <Icon size={14} aria-hidden />}/ {kicker}
          </p>
          <h2 className="stage-display mt-4 text-3xl sm:text-5xl">{title}</h2>
          <p className="mt-5 max-w-xl opacity-80">{text}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            {actions.map(({ label, href, variant, download }) =>
              variant === "ghost" ? (
                <ButtonLink
                  key={href}
                  href={href}
                  {...(download
                    ? { download: true, prefetch: false }
                    : extProps(href))}
                  tone="ghost"
                  size="lg"
                  shape="rounded"
                  iconRight={<ArrowRight size={18} aria-hidden />}
                  className="text-current hover:bg-current/10"
                >
                  {label}
                </ButtonLink>
              ) : (
                <ButtonLink
                  key={href}
                  href={href}
                  {...extProps(href)}
                  tone={variant}
                  size="lg"
                >
                  {label}
                </ButtonLink>
              ),
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
