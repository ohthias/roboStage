import Link from "next/link";
import { ArrowRight, Newspaper } from "lucide-react";
import { NewsCard } from "@/components/stage/platform/MoreCards";
import { nectaKindOf } from "@/components/stage/platform/necta";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { formatNewsDate, getPublishedNews, newsHref, type NewsSummary } from "@/features/institutional/lib/news";
import { competitionNewsTerms, type CompetitionKey } from "../lib/implemented";

/**
 * Banner de notícias do NECTA em "Ligas e competições".
 *
 * Lê as publicações do NECTA (Supabase, cache com a tag "news") e põe na frente
 * as das competições que a pessoa participa ou acompanha, pela tag ou pela
 * categoria. O resto completa a lista pelas mais recentes. Sem NECTA
 * configurado (ou sem publicações), mostra só o convite para o NECTA.
 */

type Ranked = { news: NewsSummary; league: CompetitionKey | null };

function rankNews(all: NewsSummary[], followed: CompetitionKey[], limit: number): Ranked[] {
  const termsByLeague = followed.map((key) => ({ key, terms: competitionNewsTerms(key) }));
  const leagueOf = (n: NewsSummary) => {
    const marks = [...(n.tags ?? []), n.category ?? ""].map((t) => String(t).toLowerCase().trim());
    return termsByLeague.find(({ terms }) => marks.some((m) => terms.includes(m)))?.key ?? null;
  };
  const tagged: Ranked[] = [];
  const rest: Ranked[] = [];
  for (const news of all) {
    const league = leagueOf(news);
    (league ? tagged : rest).push({ news, league });
  }
  // Destaque do NECTA (featured) sobe dentro de cada grupo; a ordem por data se mantém.
  const byFeatured = (a: Ranked, b: Ranked) => Number(Boolean(b.news.featured)) - Number(Boolean(a.news.featured));
  return [...tagged.sort(byFeatured), ...rest.sort(byFeatured)].slice(0, limit);
}

export async function LeagueNewsBanner({ followed }: { followed: CompetitionKey[] }) {
  const all = await getPublishedNews();
  const items = rankNews(all, followed, 3);

  return (
    <section aria-labelledby="necta-banner-title" className="space-y-4 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="necta-banner-title" className="mt-1 text-2xl font-black leading-tight tracking-tight">
            O que está rolando{" "}
            {followed.length > 0 ? (
              <>
                nas suas <span className="inline-block -rotate-1 bg-primary px-1.5 italic text-primary-content">ligas</span>
              </>
            ) : (
              <>
                nas <span className="inline-block -rotate-1 bg-primary px-1.5 italic text-primary-content">competições</span>
              </>
            )}
          </h2>
        </div>
        <Link href="/news" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary underline-offset-4 hover:underline">
          Ver tudo no NECTA <ArrowRight size={15} />
        </Link>
      </div>

      {items.length === 0 ? (
        <Link
          href="/news"
          className="stage-noise stage-shadow group flex items-center gap-4 rounded-tl-[26px] rounded-br-[26px] bg-primary p-5 text-primary-content"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-primary-content/15">
            <Newspaper size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-black leading-tight tracking-tight">Ainda sem publicações por aqui</span>
            <span className="block text-sm opacity-80">
              No NECTA as equipes também publicam. Conte o que a sua equipe aprendeu na temporada.
            </span>
          </span>
          <ArrowRight size={18} className="shrink-0 transition-transform group-hover:translate-x-1" />
        </Link>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <NewsCard
            layout="featured"
            title={items[0].news.title}
            excerpt={items[0].news.description}
            image={items[0].news.cover}
            tag={labelFor(items[0])}
            kind={nectaKindOf(items[0].news.category, items[0].news.tags)}
            date={formatNewsDate(items[0].news.date)}
            dateTime={items[0].news.date}
            href={newsHref(items[0].news.slug)}
            className="min-h-[18rem]"
          />
          {items.length > 1 && (
            <div className="flex flex-col gap-3">
              {items.slice(1).map((item) => (
                <NewsCard
                  key={item.news.slug}
                  layout="horizontal"
                  title={item.news.title}
                  image={item.news.cover}
                  tag={labelFor(item)}
                  kind={nectaKindOf(item.news.category, item.news.tags)}
                  date={formatNewsDate(item.news.date)}
                  dateTime={item.news.date}
                  href={newsHref(item.news.slug)}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Selo do card: a liga quando a notícia é de uma liga seguida; senão, a categoria do NECTA. */
function labelFor({ news, league }: Ranked) {
  if (league) return COMPETICOES[league].nome;
  return news.category || "NECTA";
}
