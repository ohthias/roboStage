import { CalendarDays, type LucideIcon } from "lucide-react";

import { NECTA, NewsCard as StageNewsCard, nectaKindOf } from "@robostage/stageui";
import { toneClasses, type Tone } from "@/features/home/components/shared";
import { dateLabel, type NectaEvent } from "@/features/events/lib/event-core";
import { formatNewsDate, newsHref, type NewsSummary } from "@/features/institutional/lib/news";

/* ------------------------------------------------------------ categorias */

/*
 * A categoria do editor vira um dos 5 tipos do NECTA (Notícia, Evento,
 * Comunidade, Tutorial, Atualização) por `nectaKindOf`; ícone e tom saem do
 * tipo. Assim a capa, o selo e o card falam a mesma língua.
 */
const TONES = ["primary", "secondary", "accent"] as const;

export function categoryStyle(category?: string, tags?: string[]): { icon: LucideIcon; tone: Tone } {
  const k = NECTA[nectaKindOf(category, tags)];
  // As peças antigas (capa avulsa, meta) só conhecem três tons: tutorial e
  // atualização usam o secundário e o primário.
  const tone = (TONES as readonly string[]).includes(k.tone) ? (k.tone as Tone) : k.tone === "success" ? "secondary" : "primary";
  return { icon: k.icon, tone };
}

/* ----------------------------------------------------------------- capa */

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
  const { icon: Icon, tone } = categoryStyle(news.category, news.tags);
  return (
    <div aria-hidden="true" className={`stage-texture relative grid place-items-center overflow-hidden ${coverBg[tone]} ${className}`}>
      <span className={coverDepth} />
      <Icon size={big ? 56 : 36} strokeWidth={1.5} className="relative opacity-70" />
    </div>
  );
}

/* ----------------------------------------------------------------- meta */

export function NewsMeta({ news, className = "" }: { news: NewsSummary; className?: string }) {
  const { tone } = categoryStyle(news.category, news.tags);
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
  event,
  layout = "vertical",
  className,
}: {
  news: NewsSummary;
  /** Datas do evento, quando a publicação está no calendário. */
  event?: Pick<NectaEvent, "start" | "end">;
  layout?: "featured" | "vertical" | "horizontal";
  className?: string;
}) {
  const kind = nectaKindOf(news.category, news.tags);
  return (
    <StageNewsCard
      layout={layout}
      title={news.title}
      excerpt={layout === "horizontal" ? undefined : news.description}
      image={news.cover}
      kind={kind}
      tag={news.category}
      // O canhoto do ingresso é o dia do evento. A data da publicação ali seria lida como a do evento.
      date={event ? dateLabel(event) : news.date ? `${kind === "evento" ? "Publicado em " : ""}${formatNewsDate(news.date)}` : "Sem data"}
      dateTime={event ? event.start : kind === "evento" ? undefined : news.date}
      href={newsHref(news.slug)}
      className={className}
    />
  );
}