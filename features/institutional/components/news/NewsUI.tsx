import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Code2,
  Megaphone,
  Newspaper,
  Server,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Card, CoverArt, StickerTag, cn, coverFromSeed, type CoverPattern, type Tone } from "@/components/stage";
import { formatNewsDate, newsHref, type NewsSummary } from "@/features/institutional/lib/news";

/* ------------------------------------------------------------ categorias */

type CategoryTone = "primary" | "secondary" | "accent";

const CATEGORY: Record<string, { icon: LucideIcon; tone: CategoryTone; pattern: CoverPattern }> = {
  atualizações: { icon: Megaphone, tone: "primary", pattern: "confetti" },
  novidades: { icon: Sparkles, tone: "accent", pattern: "orbit" },
  desenvolvimento: { icon: Code2, tone: "secondary", pattern: "circuit" },
  infraestrutura: { icon: Server, tone: "secondary", pattern: "blocks" },
  comunidade: { icon: Users, tone: "accent", pattern: "halftone" },
};

export function categoryStyle(category?: string): { icon: LucideIcon; tone: CategoryTone; pattern?: CoverPattern } {
  return CATEGORY[(category ?? "").toLowerCase()] ?? { icon: Newspaper, tone: "primary" };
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

const coverInk: Record<CategoryTone, string> = {
  primary: "text-primary-content",
  secondary: "text-secondary-content",
  accent: "text-accent-content",
};

const hoverShadow: Record<CategoryTone, string> = {
  primary: "hover:border-primary hover:shadow-[8px_8px_0_0_var(--color-primary)]",
  secondary: "hover:border-secondary hover:shadow-[8px_8px_0_0_var(--color-secondary)]",
  accent: "hover:border-accent hover:shadow-[8px_8px_0_0_var(--color-accent)]",
};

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
        <img
          src={news.cover}
          alt=""
          loading={big ? "eager" : "lazy"}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </div>
    );
  }

  // Sem capa: arte gerada da Stage UI, na cor da categoria e estável pelo slug.
  const { icon: Icon, tone, pattern } = categoryStyle(news.category);
  return (
    <div aria-hidden="true" className={cn("relative isolate overflow-hidden", coverInk[tone], className)}>
      <CoverArt
        pattern={pattern ?? coverFromSeed(news.slug).pattern}
        tone={tone as Tone}
        seed={news.slug}
        className="absolute inset-0 -z-10 h-full w-full transition-transform duration-700 group-hover:scale-105"
      />
      <Icon
        size={big ? 64 : 40}
        strokeWidth={1.4}
        className="absolute bottom-5 left-5 opacity-90 drop-shadow transition-transform duration-500 group-hover:-rotate-6"
      />
      {news.category && (
        <StickerTag tone="ink" size="sm" shadow={false} className="absolute right-5 top-5">
          {news.category}
        </StickerTag>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- meta */

export function NewsMeta({ news, className = "" }: { news: NewsSummary; className?: string }) {
  const { tone } = categoryStyle(news.category);
  return (
    <div className={`flex flex-wrap items-center gap-3 font-mono text-[11px] text-base-content/50 ${className}`}>
      {news.category && (
        <StickerTag tone={tone} size="sm" shadow={false}>
          {news.category}
        </StickerTag>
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

export function NewsCard({ news, index }: { news: NewsSummary; index?: number }) {
  const { tone } = categoryStyle(news.category);
  return (
    <Link
      href={newsHref(news.slug)}
      className="group block h-full rounded-tl-[2rem] rounded-br-[2rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <Card corner padded={false} className={cn("flex h-full flex-col overflow-hidden border border-base-300 transition-all duration-300 hover:-translate-y-1", hoverShadow[tone])}>
      <NewsCover news={news} className="aspect-[16/8]" />
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <NewsMeta news={news} />
          {index !== undefined && (
            <span className="font-mono text-xs text-base-content/30">/{String(index + 1).padStart(2, "0")}</span>
          )}
        </div>
        <h3 className="mt-3 text-lg font-black leading-snug tracking-tight transition-colors group-hover:text-primary">
          {news.title}
        </h3>
        {news.description && (
          <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-base-content/60">{news.description}</p>
        )}
        <span className="mt-5 inline-flex items-center gap-1 border-t border-base-300 pt-4 text-sm font-bold">
          Ler notícia
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" aria-hidden />
        </span>
      </div>
      </Card>
    </Link>
  );
}
