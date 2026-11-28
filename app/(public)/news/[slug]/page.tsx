import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { compileMDX } from "next-mdx-remote/rsc";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock,
  Github,
  Hash,
  ListTree,
  Newspaper,
} from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import {
  AnimatedBackground,
  ButtonLink,
  Card,
  Chip,
  Kicker,
  Reveal,
  Section,
  SectionTitle,
  StickerTag,
  TeamAvatar,
  buttonClasses,
  cn,
} from "@/components/stage";
import { NewsCard, NewsCover, categorySlug, categoryStyle } from "@/features/institutional/components/news/NewsUI";
import { ReadingProgress, ShareArticle } from "@/features/institutional/components/news/ArticleClient";
import {
  extractHeadings,
  formatNewsDate,
  getAdjacentNews,
  getNews,
  getPublishedNews,
  getRelatedNews,
  headingId,
  newsHref,
  readingMinutes,
} from "@/features/institutional/lib/news";

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getPublishedNews()).map((n) => ({ slug: n.slug }));
}

async function load(slug: string) {
  const article = await getNews(decodeURIComponent(slug));
  if (!article || article.data.draft) return null;
  return article;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const article = await load(slug);
  if (!article) return { title: "Notícia não encontrada" };
  const { data } = article;
  return {
    title: data.title,
    description: data.description,
    alternates: { canonical: newsHref(slug) },
    openGraph: {
      type: "article",
      title: data.title,
      description: data.description,
      publishedTime: data.date,
      authors: data.author ? [data.author] : undefined,
      tags: data.tags,
      images: data.cover ? [data.cover] : undefined,
    },
  };
}

/* --------------------------------------------------------- componentes MDX */

const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : Array.isArray(node)
      ? node.map(textOf).join("")
      : node && typeof node === "object" && "props" in node
        ? textOf((node as { props: { children?: ReactNode } }).props.children)
        : "";

function Heading({ as: Tag, children }: { as: "h2" | "h3"; children?: ReactNode }) {
  const id = headingId(textOf(children));
  return (
    <Tag id={id} className="group scroll-mt-28">
      <a href={`#${id}`} className="!font-[inherit] !text-base-content no-underline">
        {children}
        <Hash size={16} aria-hidden="true" className="ml-2 inline align-baseline text-base-content/20 opacity-0 transition-opacity group-hover:opacity-100" />
      </a>
    </Tag>
  );
}

const mdx = {
  h1: ({ children }: { children?: ReactNode }) => <Heading as="h2">{children}</Heading>,
  h2: ({ children }: { children?: ReactNode }) => <Heading as="h2">{children}</Heading>,
  h3: ({ children }: { children?: ReactNode }) => <Heading as="h3">{children}</Heading>,
  a: ({ href = "", children }: { href?: string; children?: ReactNode }) =>
    href.startsWith("http") ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
        <ArrowUpRight size={13} aria-hidden="true" className="ml-0.5 inline align-text-top" />
      </a>
    ) : (
      <a href={href}>{children}</a>
    ),
  blockquote: ({ children }: { children?: ReactNode }) => (
    <blockquote className="not-italic rounded-tl-xl rounded-br-xl border-l-4 border-accent bg-accent/10 px-5 py-1 [&_p]:before:content-none [&_p]:after:content-none">
      {children}
    </blockquote>
  ),
  pre: ({ children }: { children?: ReactNode }) => (
    <pre className="stage-night rounded-tl-xl rounded-br-xl rounded-tr-none rounded-bl-none">{children}</pre>
  ),
  img: ({ src = "", alt = "" }: { src?: string; alt?: string }) => (
    <img src={src} alt={alt} loading="lazy" className="rounded-tl-2xl rounded-br-2xl border border-base-300" />
  ),
  table: ({ children }: { children?: ReactNode }) => (
    <div className="not-prose my-6 overflow-x-auto rounded-tl-xl rounded-br-xl border border-base-300">
      <table className="table table-sm">{children}</table>
    </div>
  ),
  hr: () => <hr className="border-dashed border-base-300" />,
};

/**
 * Renderiza o corpo como MDX. Se o texto não for MDX válido (ex.: um "{" ou "<"
 * solto escrito no editor), cai para Markdown puro em vez de quebrar a página.
 */
async function renderBody(source: string) {
  try {
    const { content } = await compileMDX({
      source,
      components: mdx,
      options: { mdxOptions: { remarkPlugins: [remarkGfm] } },
    });
    return content;
  } catch (err) {
    console.warn("[news] Conteúdo não é MDX válido, exibindo como Markdown.", err);
    return (
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdx as Components}>
        {source}
      </ReactMarkdown>
    );
  }
}

/* ------------------------------------------------------------------- página */

export default async function Article({ params }: Params) {
  const { slug } = await params;
  const article = await load(slug);
  if (!article) notFound();

  const { content, data } = article;
  const all = await getPublishedNews();
  const body = await renderBody(content);
  const minutes = readingMinutes(content);
  const headings = extractHeadings(content);
  const { newer, older } = getAdjacentNews(all, data.slug);
  const related = getRelatedNews(all, data);
  const { tone, icon: CatIcon } = categoryStyle(data.category);

  return (
    <>
      <ReadingProgress targetId="artigo" />
      <Navbar />
      <main className="overflow-x-clip bg-base-100 text-base-content">
        {/* ======================================================== TOPO */}
        <header className="relative isolate overflow-hidden px-6 pb-14 pt-10 sm:pt-14">
          <AnimatedBackground />
          <div className="mx-auto max-w-6xl">
            <nav aria-label="Trilha" className="flex flex-wrap items-center gap-2 font-mono text-xs text-base-content/45">
              <Link href="/" className="hover:text-primary">início</Link>
              <span>/</span>
              <Link href="/news" className="hover:text-primary">notícias</Link>
              {data.category && (
                <>
                  <span>/</span>
                  <Link href={`/news?categoria=${categorySlug(data.category)}#lista`} className="hover:text-primary">
                    {data.category.toLowerCase()}
                  </Link>
                </>
              )}
            </nav>

            <div className="mt-8 max-w-4xl">
              {data.category && (
                <StickerTag tone={tone} size="lg" rotate={-3}>
                  <CatIcon size={13} aria-hidden />
                  {data.category}
                </StickerTag>
              )}
              <h1 className="stage-display mt-5 text-4xl leading-[1.1] sm:text-5xl lg:text-6xl">
                {data.title}
                <span className="text-primary">.</span>
              </h1>
              {data.description && (
                <p className="mt-6 max-w-3xl text-lg leading-8 text-base-content/65 sm:text-xl">{data.description}</p>
              )}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-dashed border-base-300 pt-6 text-sm text-base-content/60">
              {data.author && (
                <span className="inline-flex items-center gap-3">
                  <TeamAvatar name={String(data.author)} size={36} tone="ink" />
                  <span className="font-semibold text-base-content">{data.author}</span>
                </span>
              )}
              {data.date && (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                  <CalendarDays size={14} />
                  <time dateTime={data.date}>{formatNewsDate(data.date, "long")}</time>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                <Clock size={14} />
                {minutes} min de leitura
              </span>
              <ShareArticle
                title={data.title}
                className={buttonClasses({ tone: "outline", size: "sm", className: "ml-auto" })}
              />
            </div>
          </div>
        </header>

        {data.cover && (
          <div className="px-6">
            <div className="mx-auto max-w-6xl">
              <Reveal effect="pop">
                <NewsCover news={data} big className="stage-shadow-lg aspect-[16/7] rounded-tl-[2rem] rounded-br-[2rem] border border-base-300" />
              </Reveal>
            </div>
          </div>
        )}

        {/* ====================================================== CORPO */}
        <Section innerClassName="py-16">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <article
              id="artigo"
              className="prose prose-base max-w-none sm:prose-lg prose-headings:font-bold prose-headings:tracking-tight prose-h2:mt-14 prose-h2:border-b prose-h2:border-base-300 prose-h2:pb-3 prose-a:font-semibold prose-a:text-primary prose-a:underline-offset-4 prose-strong:text-base-content prose-code:rounded prose-code:bg-base-200 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none prose-li:marker:text-primary"
            >
              {body}

              {Array.isArray(data.tags) && data.tags.length > 0 && (
                <div className="not-prose mt-14 flex flex-wrap items-center gap-2 border-t border-dashed border-base-300 pt-6">
                  <Kicker className="mr-1 text-[10px]">TAGS</Kicker>
                  {data.tags.map((tag) => (
                    <Chip key={tag} className="bg-base-200 text-base-content/70">
                      #{String(tag).toLowerCase()}
                    </Chip>
                  ))}
                </div>
              )}
            </article>

            {/* ------------------------------------------------ LATERAL */}
            <aside className="order-first lg:order-none">
              <div className="space-y-4 lg:sticky lg:top-24">
                {headings.length > 1 && (
                  <details open className="stage-paper group rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 lg:[&>summary]:pointer-events-none">
                    <summary className="stage-kicker flex cursor-pointer list-none items-center justify-between border-b border-base-300 px-5 py-3 text-[10px] text-base-content/50">
                      <span className="inline-flex items-center gap-2">
                        <ListTree size={13} className="text-primary" />
                        NESTA NOTÍCIA
                      </span>
                      <span className="text-base-content/30 lg:hidden">{headings.length}</span>
                    </summary>
                    <ol className="max-h-[50vh] space-y-0.5 overflow-y-auto p-2">
                      {headings.map((h) => (
                        <li key={h.id}>
                          <a
                            href={`#${h.id}`}
                            className={`block rounded-tl-md rounded-br-md px-3 py-1.5 text-sm leading-5 text-base-content/65 transition-colors hover:bg-base-200 hover:text-primary ${h.level === 3 ? "pl-6 text-xs" : ""}`}
                          >
                            {h.text}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}

                <Card corner className="hidden border border-dashed border-base-content/25 bg-transparent p-5 lg:block">
                  <Kicker className="text-[10px]">ACHOU ALGO?</Kicker>
                  <p className="mt-2 text-sm leading-6 text-base-content/60">
                    Sugestões e problemas viram issues no GitHub e guiam as próximas versões.
                  </p>
                  <a
                    href="https://github.com/ohthias/roboStage/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:text-primary"
                  >
                    <Github size={15} />
                    Abrir issue
                    <ArrowUpRight size={13} />
                  </a>
                </Card>
              </div>
            </aside>
          </div>
        </Section>

        {/* =================================================== ANTERIOR / PRÓXIMA */}
        {(older || newer) && (
          <nav aria-label="Outras notícias" className="px-6 pb-16">
            <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2">
              {older ? (
                <Link href={newsHref(older.slug)} className="group block rounded-tl-[2rem] rounded-br-[2rem]">
                  <Card corner interactive className="flex h-full flex-col border border-base-300">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.2em] text-base-content/45">
                    <ArrowLeft size={13} className="transition-transform group-hover:-translate-x-1" />
                    ANTERIOR
                  </span>
                  <span className="mt-3 font-bold leading-snug group-hover:text-primary">{older.title}</span>
                  </Card>
                </Link>
              ) : (
                <span className="hidden sm:block" />
              )}
              {newer && (
                <Link href={newsHref(newer.slug)} className="group block rounded-tl-[2rem] rounded-br-[2rem]">
                  <Card corner interactive className="flex h-full flex-col border border-base-300 text-right">
                  <span className="inline-flex items-center justify-end gap-1.5 font-mono text-[10px] font-bold tracking-[0.2em] text-base-content/45">
                    PRÓXIMA
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
                  </span>
                  <span className="mt-3 font-bold leading-snug group-hover:text-primary">{newer.title}</span>
                  </Card>
                </Link>
              )}
            </div>
          </nav>
        )}

        {/* ========================================================= RELACIONADAS */}
        {related.length > 0 && (
          <Section tone="muted" edgeTop="torn" innerClassName="py-20">
            <div className="mx-auto max-w-6xl">
              <Reveal>
                <div className="flex flex-wrap items-end justify-between gap-6">
                  <SectionTitle kicker="/ CONTINUE LENDO" title="Sobre o" highlight="mesmo assunto." highlightTone="secondary" />
                  <ButtonLink href="/news" tone="outline" iconLeft={<Newspaper size={16} aria-hidden />}>
                    Todas as notícias
                  </ButtonLink>
                </div>
              </Reveal>
              <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {related.map((n, i) => (
                  <Reveal key={n.slug} delay={i * 60} className="h-full">
                    <NewsCard news={n} />
                  </Reveal>
                ))}
              </div>
            </div>
          </Section>
        )}
      </main>
      <Footer />
    </>
  );
}
