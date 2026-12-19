import { asset } from "@/lib/assets";
import { newsHref } from "@/features/institutional/lib/news";
import Image from "next/image";
import Link from "@/components/stage/core/StageLink";
import { ArrowRight, History, Newspaper, Sparkles } from "lucide-react";

import {
  ButtonLink,
  NewsCard,
  Reveal,
  Section,
  SectionTitle,
  StickerTag,
  cn,
  nectaKindOf,
} from "@/components/stage";

/*
 * Seções compartilhadas entre a home e as páginas das ligas
 * (FLLHome, FTCHome, OBRHome). A história da home fica em HomeStory.tsx.
 */

/* ============================================================ TEMPORADAS */

const seasons = [
  { key: "bioglow", name: "BIOGLOW", period: "2026/2027", logo: asset("/images/seasons/fll/bioglow_logo.png"), current: true },
  { key: "unearthed", name: "UNEARTHED", period: "2025/2026", logo: asset("/images/seasons/fll/Unearthed.webp") },
  { key: "submerged", name: "SUBMERGED", period: "2024/2025", logo: asset("/images/seasons/fll/Submerged.webp") },
  { key: "masterpiece", name: "MASTERPIECE", period: "2023/2024", logo: asset("/images/seasons/fll/Masterpiece.png") },
];

export function SeasonsSection() {
  return (
    <Section tone="muted">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionTitle
              kicker="/ TEMPORADAS DA FLL"
              title="Pontue qualquer"
              highlight="temporada."
              description="Missões da temporada atual e das anteriores, prontas para treinar ou rever estratégias."
            />
            <ButtonLink href="/fll/future-edition" tone="outline" iconLeft={<Sparkles size={17} />}>
              Future Edition
            </ButtonLink>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {seasons.map(({ key, name, period, logo, current }, i) => (
            <Reveal key={key} delay={i * 60} className="h-full">
              <Link
                href={`/fll/score/${key}`}
                className={cn(
                  "stage-paper group relative flex h-full flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl border bg-base-100 p-4 transition-all duration-300 hover:-translate-y-1 sm:p-5",
                  current
                    ? "border-primary shadow-[6px_6px_0_0_var(--color-primary)]"
                    : "border-base-300 hover:border-secondary/40",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-base-content/45">
                    {period}
                  </span>
                  {current && (
                    <StickerTag tone="primary" size="sm" rotate={3}>
                      Atual
                    </StickerTag>
                  )}
                </div>
                <div className="my-5 grid h-28 place-items-center rounded-tl-xl rounded-br-xl bg-[#f7f4ec] p-2">
                  <Image
                    src={logo}
                    alt={`Logo da temporada ${name}`}
                    width={192}
                    height={96}
                    className="max-h-24 w-auto object-contain transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <h3 className="text-sm font-black tracking-tight sm:text-base">{name}</h3>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-base-content/55 transition-colors group-hover:text-primary">
                    Pontuar
                    <ArrowRight
                      size={14}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ============================================================= NOVIDADES */

export type HomeNews = {
  slug: string;
  title: string;
  description?: string;
  date?: string;
  category?: string;
  tags?: string[];
  cover?: string;
};

function formatDate(date?: string) {
  if (!date) return "";
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type NewsSectionProps = {
  news: HomeNews[];
  /** Âncora da seção (a home usa "novidades"). */
  id?: string;
  kicker?: string;
  title?: string;
  highlight?: string;
};

export function NewsSection(props: NewsSectionProps) {
  return <NewsSectionContent {...props} />;
}

function NewsSectionContent({
  news,
  id,
  kicker = "/ NOVIDADES",
  title = "O que mudou",
  highlight = "por aqui.",
}: NewsSectionProps) {
  if (news.length === 0) return null;
  const [first, ...rest] = news;
  const sideNews = rest.slice(0, 3);
  const bottomNews = rest.slice(3);

  return (
    <Section id={id} tone="muted" className="scroll-mt-32 [&>div]:border-b-0">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionTitle kicker={kicker} title={title} highlight={highlight} />
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/news" tone="outline" size="sm" iconLeft={<Newspaper size={16} />}>
                Todas as notícias
              </ButtonLink>
              <ButtonLink
                href="/changelog"
                tone="outline"
                size="sm"
                iconLeft={<History size={16} />}
                className="hover:border-secondary hover:text-secondary"
              >
                Changelog
              </ButtonLink>
            </div>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <Reveal className="h-full">
            <NewsCard
              title={first.title}
              href={newsHref(first.slug)}
              excerpt={first.description}
              image={first.cover ?? ""}
              tag={first.category}
              kind={nectaKindOf(first.category, first.tags)}
              date={formatDate(first.date)}
              dateTime={first.date}
              layout="featured"
              className="h-full min-h-[27rem]"
            />
          </Reveal>

          <div className="flex flex-col gap-5">
            {sideNews.map((n, i) => (
              <Reveal key={n.slug} delay={(i + 1) * 80} className="flex-1">
                <NewsCard
                  title={n.title}
                  href={newsHref(n.slug)}
                  image={n.cover ?? ""}
                  tag={n.category}
                  kind={nectaKindOf(n.category, n.tags)}
                  date={formatDate(n.date)}
                  dateTime={n.date}
                  layout="horizontal"
                  className="h-full min-h-[8.25rem]"
                />
              </Reveal>
            ))}
          </div>
        </div>

        {bottomNews.length > 0 && (
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {bottomNews.slice(0, 3).map((n, i) => (
              <Reveal key={n.slug} delay={(i + 1) * 80}>
                <NewsCard
                  title={n.title}
                  excerpt={n.description}
                  href={newsHref(n.slug)}
                  image={n.cover ?? ""}
                  tag={n.category}
                  kind={nectaKindOf(n.category, n.tags)}
                  date={formatDate(n.date)}
                  dateTime={n.date}
                  layout="vertical"
                />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}
