import type { Metadata } from "next";
import { PenLine } from "lucide-react";
import { ButtonLink } from "@/components/stage";
import { PageIntro } from "@/features/emotions/components/PageIntro";
import { StoriesIndex, ThemeFilter } from "@/features/emotions/components/StoriesIndex";
import { STORIES_INTRO, eetHref, isStoryTheme, storyTheme } from "@/features/emotions/lib/content";
import { countPublishedByTheme, listPublishedStories } from "@/features/emotions/lib/queries";

const PAGE_SIZE = 9;

type SearchParams = Promise<{ tema?: string | string[]; pagina?: string | string[] }>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const tema = first((await searchParams).tema);
  const label = isStoryTheme(tema) ? ` · ${storyTheme(tema).label}` : "";
  return {
    title: `Relatos${label} · Faz Parte`,
    description: STORIES_INTRO,
    alternates: { canonical: eetHref.stories },
  };
}

export default async function StoriesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const tema = first(sp.tema);
  const theme = isStoryTheme(tema) ? tema : null;
  const page = Math.max(1, Math.min(500, Number.parseInt(first(sp.pagina) ?? "1", 10) || 1));

  const [list, counts] = await Promise.all([
    listPublishedStories({ theme, page, pageSize: PAGE_SIZE }),
    countPublishedByTheme(),
  ]);

  return (
    <>
      <PageIntro
        label="Relatos"
        title="Histórias que também merecem"
        highlight="ser contadas."
        lead={STORIES_INTRO}
        aside={
          <div className="max-w-xs">
            <p className="text-sm leading-6 text-base-content/65">
              Escritos por competidores, mentores e ex-competidores. Todos passaram pela leitura da equipe RoboStage antes de serem publicados.
            </p>
            <ButtonLink href={eetHref.submit} tone="primary" className="mt-5" iconLeft={<PenLine size={16} aria-hidden />}>
              Envie seu relato
            </ButtonLink>
          </div>
        }
      >
        <div className="mt-10">
          <ThemeFilter active={theme} counts={counts} />
        </div>
      </PageIntro>
      <section aria-label="Lista de relatos" className="px-6 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <StoriesIndex items={list.items} theme={theme} page={list.page} pageSize={list.pageSize} total={list.total} />
        </div>
      </section>
    </>
  );
}
