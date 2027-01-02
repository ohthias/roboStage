import { asset } from "@/lib/assets";
import { newsHref } from "@/features/institutional/lib/news";
import Image from "next/image";
import Link from "@robostage/stageui/core/StageLink";
import { ArrowRight, History, Newspaper, Sparkles } from "lucide-react";

import { ButtonLink, NewsCard, Reveal, StickerTag, cn, nectaKindOf } from "@robostage/stageui";
import { Section } from "@/components/kit/Section";
import { SeasonCards } from "@/features/leagues/shared/components/SeasonCards";
import type { ScoreSeason } from "@/features/leagues/shared/lib/score-seasons";
import { SectionTitle } from "@/components/kit/SectionTitle";

/*
 * Seções compartilhadas entre a home e as páginas das ligas
 * (FLLHome, FTCHome, OBRHome). A história da home fica em HomeStory.tsx.
 */

/* ============================================================ TEMPORADAS */

const seasons: ScoreSeason[] = [
  { slug: "bioglow", title: "BIOGLOW", period: "2026/2027", accent: "primary", image: asset("/images/seasons/fll/bioglow_logo.png"), description: "A temporada atual, com todas as missões e cronômetro.", current: true },
  { slug: "unearthed", title: "UNEARTHED", period: "2025/2026", accent: "accent", image: asset("/images/seasons/fll/Unearthed.webp"), description: "Arqueologia: as missões completas para treinar." },
  { slug: "submerged", title: "SUBMERGED", period: "2024/2025", accent: "secondary", image: asset("/images/seasons/fll/Submerged.webp"), description: "O fundo do mar: as missões completas para treinar." },
  { slug: "masterpiece", title: "MASTERPIECE", period: "2023/2024", accent: "primary", image: asset("/images/seasons/fll/Masterpiece.png"), description: "Arte e tecnologia: as missões completas para treinar." },
];

export function SeasonsSection() {
  return (
    <Section id="temporadas">
      <div className="mx-auto max-w-7xl">
        <SectionTitle title="Pontue qualquer temporada" description="As missões da temporada atual e das anteriores, para treinar ou rever estratégias." />
        <SeasonCards competicao="fll" seasons={seasons} className="mt-9 sm:mt-12" />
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
      <div className="mx-auto max-w-7xl">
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
