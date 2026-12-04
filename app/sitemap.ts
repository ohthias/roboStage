import type { MetadataRoute } from "next";

import { getAllLegalDocuments } from "@/features/institutional/lib/legal";
import { getPublishedNews, newsHref, type NewsSummary } from "@/features/institutional/lib/news";
import { NAVIGATION } from "@/features/leagues/shared/lib/navigation";
import { TIMERS_BY_COMPETITION } from "@/features/timers/lib/config";
import { SITE_URL } from "@/features/leagues/shared/lib/site";

/**
 * As notícias vêm do Supabase (editor RoboStage News). O sitemap é regerado a
 * cada 5 minutos e também na hora em que o editor publica, edita ou exclui uma
 * notícia (POST /api/revalidate/news → revalidatePath("/sitemap.xml")).
 */
export const revalidate = 300;

type Entry = MetadataRoute.Sitemap[number];
type Competition = keyof typeof NAVIGATION;

/** Páginas institucionais (fora das competições). */
const INSTITUTIONAL_ROUTES = [
  "/about",
  "/anatix",
  "/roboticar",
  "/news",
  "/help",
  "/robostage-canopy",
  "/wro",
  "/changelog",
  "/assets",
  "/licences",
  "/sponsors",
  "/engrena",
  "/labtest",
  "/equipe",
  "/showlive",
  "/legal",
  "/docs/quickdoc",
];

/**
 * Ferramentas do QuickBrick por competição (espelha `ferramentasPorCompeticao`
 * em features/quickbrick/shared/lib/ferramentas.data.tsx). Cada competição só lista as
 * ferramentas que de fato oferece.
 */
const QUICKBRICK_TOOLS: Record<Competition, string[]> = {
  fll: [
    "estrategia",
    "heatmap",
    "sharks-simulator",
    "matriz-de-risco",
    "matriz-swot",
    "tabela-de-missoes",
  ],
  ftc: ["simulador-de-engrenagens", "matriz-de-risco", "matriz-swot", "na-mao", "debug-deck", "alliance-strategy", "tatic-studio"],
  obr: ["criador-de-arenas", "design-de-palcos", "mapa-de-palco", "matriz-de-risco", "matriz-swot", "simulador-de-engrenagens", "reflectlab"],
};

/** Rotas por temporada (só a FLL tem temporadas). */
const SEASON_TOOLS = ["score", "quickbrick/matriz-swot", "quickbrick/tabela-de-missoes"];

/**
 * Links do menu que ainda não têm página (geravam 404 no sitemap).
 * Remova daqui quando a página existir.
 */
const MISSING_PAGES = new Set(["/fll/docs/missions-guide"]);

/** Páginas exclusivas da FLL que não estão no menu. */
const FLL_EXTRA_ROUTES = ["/fll/future-edition/score", "/fll/future-edition/rubric"];

function competitionRoutes(competition: Competition): string[] {
  const nav = NAVIGATION[competition];
  const base = `/${competition}`;

  const fromNav = [
    // FTC não tem pontuador (scorePath vazio).
    ...(nav.scorePath ? [nav.scorePath] : []),
    ...nav.options.map((o) => o.path),
    ...nav.menus.flatMap((m) => m.items.map((i) => i.path)),
  ].map((p) => `${base}/${p}`);

  const quickbrick = QUICKBRICK_TOOLS[competition].map((t) => `${base}/quickbrick/${t}`);

  const timers = (TIMERS_BY_COMPETITION[competition] ?? []).map((t) => `${base}/timers/${t.slug}`);

  const seasons =
    "seasons" in nav
      ? nav.seasons.flatMap((s) => SEASON_TOOLS.map((tool) => `${base}/${tool}/${s.key}`))
      : [];

  const extras = competition === "fll" ? FLL_EXTRA_ROUTES : [];

  return [base, ...fromNav, ...quickbrick, ...timers, ...seasons, ...extras];
}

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

  // Set elimina duplicatas (a lista antiga repetia todas as rotas da FLL).
  const staticPaths = [
    ...new Set([
      "/",
      ...INSTITUTIONAL_ROUTES,
      ...(Object.keys(NAVIGATION) as Competition[]).flatMap(competitionRoutes),
    ]),
  ].filter((p) => !MISSING_PAGES.has(p));

  const staticEntries = staticPaths.map((pathname) =>
    toEntry(
      pathname,
      pathname === "/news" && latestNewsDate ? { lastModified: latestNewsDate, changeFrequency: "daily" } : {},
    ),
  );

  // Mesmo slug não pode aparecer duas vezes.
  const seen = new Set<string>();
  const newsEntries = news
    .filter((n) => !n.draft && !seen.has(n.slug) && seen.add(n.slug))
    .flatMap(newsEntry);

  const legalEntries = legalDocs.map(({ slug }) =>
    toEntry(`/legal/${encodeURIComponent(slug)}`, { changeFrequency: "yearly", priority: 0.3 }),
  );

  return [...staticEntries, ...newsEntries, ...legalEntries];
}