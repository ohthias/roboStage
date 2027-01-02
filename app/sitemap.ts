import type { MetadataRoute } from "next";
import { describeError } from "@/lib/security/log";

import { getAllLegalDocuments } from "@/features/institutional/lib/legal";
import { getPublishedNews, newsHref, type NewsSummary } from "@/features/institutional/lib/news";
import { publicSitemapPaths } from "@/features/leagues/shared/lib/routes";
import { SITE_URL } from "@/features/leagues/shared/lib/site";
import { CONVERSATIONS, EMOTION_THEMES, eetHref } from "@/features/emotions/lib/content";
import { listPublishedSlugs } from "@/features/emotions/lib/queries";

/**
 * As notícias vêm do Supabase (editor RoboStage News). O sitemap é regerado a
 * cada 5 minutos e também na hora em que o editor publica, edita ou exclui uma
 * notícia (POST /api/revalidate/news → revalidatePath("/sitemap.xml")).
 */
export const revalidate = 300;

type Entry = MetadataRoute.Sitemap[number];

// As URLs estáticas vêm da lista única de rotas (features/leagues/shared/lib/routes.ts),
// conferida contra as pastas do app/ em tests/routes.test.ts. A versão anterior
// montava a lista a partir dos menus e publicava URLs que davam 404
// (/docs/quickdoc, /obr/anatix, /obr/begins, /ftc/quickbrick/na-mao,
// /ftc/quickbrick/simulador-de-engrenagens…).

/** Prioridade por profundidade: hubs pesam mais que páginas internas. */
function priorityFor(pathname: string): number {
  if (pathname === "/") return 1;
  const depth = pathname.split("/").filter(Boolean).length;
  if (depth === 1) return 0.9;
  if (depth === 2) return 0.7;
  return 0.5;
}

function toEntry(pathname: string, overrides: Partial<Entry> = {}): Entry {
  return {
    url: `${SITE_URL}${pathname === "/" ? "" : pathname}`,
    changeFrequency: pathname === "/" ? "daily" : "weekly",
    priority: priorityFor(pathname),
    ...overrides,
  };
}

function validDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  // Datas "AAAA-MM-DD": meio-dia evita voltar um dia por fuso.
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00` : raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Última mudança da notícia: edição no editor, senão a data de publicação. */
function newsModified(n: NewsSummary): Date | undefined {
  return validDate(n.updatedAt) ?? validDate(n.date);
}

/** Cover em URL absoluta (as do Supabase já são; as antigas começam com "/"). */
function absoluteUrl(src?: string): string | undefined {
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  return src.startsWith("/") ? `${SITE_URL}${src}` : undefined;
}

function newsEntry(n: NewsSummary): Entry[] {
  const href = newsHref(n.slug);
  if (href === "/news") return [];
  const cover = absoluteUrl(n.cover);
  return [
    toEntry(href, {
      lastModified: newsModified(n),
      changeFrequency: "monthly",
      priority: n.featured ? 0.7 : 0.6,
      ...(cover ? { images: [cover] } : {}),
    }),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [news, legalDocs] = await Promise.all([getPublishedNews(), getAllLegalDocuments()]);

  // A listagem /news muda sempre que qualquer notícia muda.
  const latestNewsDate = news
    .map(newsModified)
    .filter((d): d is Date => !!d)
    .reduce<Date | undefined>((max, d) => (!max || d > max ? d : max), undefined);

  // Set elimina duplicatas.
  const staticPaths = [...new Set(publicSitemapPaths())];

  const staticEntries = staticPaths.map((pathname) =>
    toEntry(
      pathname,
      pathname === "/news" && latestNewsDate ? { lastModified: latestNewsDate, changeFrequency: "daily" } : {},
    ),
  );

  // O calendário tem endereço próprio para os buscadores, dentro de /news.
  staticEntries.push(toEntry("/news?categoria=eventos", { changeFrequency: "daily" }));

  // Mesmo slug não pode aparecer duas vezes.
  const seen = new Set<string>();
  const newsEntries = news
    .filter((n) => !n.draft && !seen.has(n.slug) && seen.add(n.slug))
    .flatMap(newsEntry);

  const legalEntries = legalDocs.map(({ slug }) =>
    toEntry(`/legal/${encodeURIComponent(slug)}`, { changeFrequency: "yearly", priority: 0.3 }),
  );

  return [...staticEntries, ...newsEntries, ...legalEntries, ...(await emotionsEntries())];
}

/** Faz Parte: temas, textos curtos e relatos publicados. */
async function emotionsEntries(): Promise<Entry[]> {
  const stories = await listPublishedSlugs().catch((error) => {
    console.error("[sitemap] relatos indisponíveis:", describeError(error));
    return [];
  });
  return [
    ...EMOTION_THEMES.map((t) => toEntry(eetHref.emotion(t.slug), { changeFrequency: "monthly", priority: 0.6 })),
    ...CONVERSATIONS.map((c) => toEntry(eetHref.conversation(c.slug), { changeFrequency: "yearly", priority: 0.4 })),
    ...stories
      .flatMap((st) => (st.slug ? [{ slug: st.slug, updatedAt: st.updatedAt }] : []))
      .map((st) => toEntry(eetHref.story(st.slug), { lastModified: st.updatedAt, changeFrequency: "monthly", priority: 0.5 })),
  ];
}