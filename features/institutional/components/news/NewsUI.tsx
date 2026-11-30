import { CalendarDays, Code2, Megaphone, Newspaper, Server, Sparkles, Users, type LucideIcon } from "lucide-react";

import { NewsCard as StageNewsCard } from "@/components/stage";
import { toneClasses, type Tone } from "@/features/home/components/shared";
import { formatNewsDate, newsHref, type NewsSummary } from "@/features/institutional/lib/news";

/* ------------------------------------------------------------ categorias */

const CATEGORY: Record<string, { icon: LucideIcon; tone: Tone }> = {
  atualizações: { icon: Megaphone, tone: "primary" },
  novidades: { icon: Sparkles, tone: "accent" },
  desenvolvimento: { icon: Code2, tone: "secondary" },
  infraestrutura: { icon: Server, tone: "secondary" },
  comunidade: { icon: Users, tone: "accent" },
};

export function categoryStyle(category?: string) {
  return CATEGORY[(category ?? "").toLowerCase()] ?? { icon: Newspaper, tone: "primary" as Tone };
}

export function categorySlug(category: string) {
  return category
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/* ----------------------------------------------------------------- capa */

/**
 * Capa sem foto = cor da categoria, com as texturas da Stage UI (o NewsCard
 * aplica grão + papel e um jogo de luz e sombra). Nada de padrão ou forma.
 * `onText`: quando o texto fica por cima da cor (card em destaque), o amarelo
 * (accent) não dá contraste com branco, então cai para o primário.
 */
export function newsColor(category?: string, onText = false) {
  const { tone } = categoryStyle(category);
  const t = onText && tone === "accent" ? "primary" : tone;
  return `var(--color-${t})`;
}

const coverBg: Record<Tone, string> = {
  primary: "bg-primary text-primary-content",
  secondary: "bg-secondary text-secondary-content",
  accent: "bg-accent text-accent-content",
};

/** Luz no canto de cima e sombra no de baixo: dá volume à cor sem desenhar nada. */
const coverDepth =
  "absolute inset-0 bg-[radial-gradient(120%_90%_at_15%_0%,rgb(255_255_255/0.22),transparent_55%),radial-gradient(110%_90%_at_100%_100%,rgb(0_0_0/0.28),transparent_60%)]";

/** Capa avulsa (página da notícia): a foto, ou a cor da categoria com o ícone. */
export function NewsCover({
  news,
  className = "",
  big = false,
}: {
  news: NewsSummary;
  className?: string;
  big?: boolean;
}) {
  if (news.cover) {
    return (
      <div className={`overflow-hidden bg-base-200 ${className}`}>
        <img src={news.cover} alt="" loading={big ? "eager" : "lazy"} className="h-full w-full object-cover" />
      </div>
    );
  }

  // Sem foto: cor da categoria + texturas da Stage UI + luz e sombra suaves.
  const { icon: Icon, tone } = categoryStyle(news.category);
  return (
    <div aria-hidden="true" className={`stage-texture relative grid place-items-center overflow-hidden ${coverBg[tone]} ${className}`}>
      <span className={coverDepth} />
      <Icon size={big ? 56 : 36} strokeWidth={1.5} className="relative opacity-70" />
    </div>
  );
}

/* ----------------------------------------------------------------- meta */

export function NewsMeta({ news, className = "" }: { news: NewsSummary; className?: string }) {
  const { tone } = categoryStyle(news.category);
  return (
    <div className={`flex flex-wrap items-center gap-3 font-mono text-[11px] text-base-content/50 ${className}`}>
      {news.category && (
        <span className={`rounded-tl-md rounded-br-md bg-base-200 px-2 py-0.5 font-bold tracking-wider ${toneClasses[tone].tag}`}>
          {news.category.toUpperCase()}
        </span>
      )}
      {news.date && (
        <span className="inline-flex items-center gap-1">
          <CalendarDays size={12} />
          <time dateTime={news.date}>{formatNewsDate(news.date)}</time>
        </span>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- card */

/** NewsCard da Stage UI alimentado por uma `NewsSummary`. */
export function NewsCard({
  news,
  layout = "vertical",
  className,
}: {
  news: NewsSummary;
  layout?: "featured" | "vertical" | "horizontal";
  className?: string;
}) {
  return (
    <StageNewsCard
      layout={layout}
      title={news.title}
      excerpt={layout === "horizontal" ? undefined : news.description}
      image={news.cover}
      color={newsColor(news.category, layout === "featured")}
      tag={news.category}
      date={news.date ? formatNewsDate(news.date) : "Sem data"}
      href={newsHref(news.slug)}
      className={className}
    />
  );
}