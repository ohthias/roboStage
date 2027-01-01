import type { Metadata } from "next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowDown, ArrowUpRight } from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ButtonLink, Code, EmptyState, cn } from "@robostage/stageui";
import { Bloco, Fecho, Topo } from "@/features/institutional/components/site/Blocos";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
import { getChangelog, RELEASES_URL } from "@/features/institutional/lib/changelog";
import { NewTabNote, TextLink } from "@/components/kit/TextLink";

export const metadata: Metadata = {
  title: "Changelog",
  description: "Acompanhe as novidades, melhorias, correções e mudanças do RoboStage.",
};

export const revalidate = 1800;

function formatDate(iso: string | null, style: "long" | "short" = "long") {
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: style === "long" ? "long" : "short",
    year: "numeric",
  });
}

const anchor = (v: string) => `v-${v.replace(/[^a-z0-9]+/gi, "-")}`;

type C = { children?: React.ReactNode };

const md = {
  h1: ({ children }: C) => (
    <h3 className="mb-3 mt-8 break-words text-xl font-black first:mt-0 sm:mb-4 sm:mt-10 sm:text-2xl">{children}</h3>
  ),
  h2: ({ children }: C) => (
    <h3 className="mb-3 mt-8 break-words text-base font-bold first:mt-0 sm:mb-4 sm:mt-10 sm:text-lg">{children}</h3>
  ),
  h3: ({ children }: C) => (
    <h4 className="mb-2 mt-7 break-words text-lg font-black first:mt-0">{children}</h4>
  ),
  p: ({ children }: C) => (
    <p className="my-3 text-sm leading-7 text-base-content/75 [overflow-wrap:anywhere] sm:text-base">{children}</p>
  ),
  ul: ({ children }: C) => <ul className="my-3 space-y-1.5">{children}</ul>,
  ol: ({ children }: C) => <ol className="my-3 list-decimal space-y-1.5 pl-5">{children}</ol>,
  li: ({ children }: C) => (
    <li className="flex gap-3 text-sm leading-6 text-base-content/75 sm:text-[15px] sm:leading-7">
      <span className="mt-2.5 size-1.5 shrink-0 rounded-sm bg-base-content/30" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </li>
  ),
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-primary underline-offset-2 [overflow-wrap:anywhere] hover:underline"
    >
      {children}
    <NewTabNote /></a>
  ),
  code: ({ children }: C) => (
    <span className="[overflow-wrap:anywhere]">
      <Code>{children}</Code>
    </span>
  ),
  pre: ({ children }: C) => (
    <pre tabIndex={0} className="stage-night -mx-5 my-4 overflow-x-auto p-4 text-xs sm:mx-0 sm:rounded-tl-xl sm:rounded-br-xl [&_code]:bg-transparent [&_code]:p-0 [&_code]:[overflow-wrap:normal]">
      {children}
    </pre>
  ),
  blockquote: ({ children }: C) => (
    <blockquote className="my-4 rounded-tl-xl rounded-br-xl border-l-4 border-accent bg-accent/10 px-4 py-2">{children}</blockquote>
  ),
  hr: () => <div className="my-6 border-t border-dashed border-base-300 sm:my-8" />,
  strong: ({ children }: C) => <strong className="font-semibold text-base-content">{children}</strong>,
  img: ({ src, alt }: { src?: string | Blob; alt?: string }) =>
    typeof src === "string" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt ?? ""} loading="lazy" className="my-4 h-auto max-w-full rounded-tl-xl rounded-br-xl border border-base-300" />
    ) : null,
  table: ({ children }: C) => (
    <div className="-mx-5 my-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[480px] border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }: C) => (
    <th className="border-b border-base-300 bg-base-200 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider">{children}</th>
  ),
  td: ({ children }: C) => <td className="border-b border-base-300 px-3 py-2 align-top text-base-content/75">{children}</td>,
};

export default async function ChangelogPage() {
  const { source, entries } = await getChangelog();
  const [latest] = entries;
  const sinceYear = entries.at(-1)?.date?.slice(0, 4);

  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="O que mudou em cada versão"
          lead={
            <>
              São {entries.length} versões{sinceYear && ` desde ${sinceYear}`}. O número é o ano e a ordem: 2026.1 foi a primeira de 2026.
            </>
          }
          actions={
            latest && (
              <ButtonLink href={`#${anchor(latest.version)}`} size="lg">
                Ler a versão {latest.version}
              </ButtonLink>
            )
          }
          aside={
            latest && (
              <div className="rounded-tl-[3.5rem] rounded-br-[3.5rem] bg-primary p-8 text-primary-content sm:p-12">
                <p className="font-bold">A mais recente{latest.date && `, de ${formatDate(latest.date)}`}</p>
                <p className="stage-display mt-4 break-words text-7xl leading-[0.9] sm:text-8xl">{latest.version}</p>
                <p className="mt-5 text-balance text-2xl font-black">{latest.title}</p>
              </div>
            )
          }
          caminhos={[
            { label: "Todas as versões", href: "#versoes" },
            { label: "O que vem depois", href: "/roadmap" },
            { label: "Notícias no NECTA", href: "/news" },
          ]}
        />

        <Bloco id="versoes">
          <div>
            {source === "local" && <p className="mb-10 max-w-2xl leading-7 text-base-content/85">As versões publicadas no GitHub não carregaram agora. Esta lista vem do arquivo que acompanha o site.</p>}
            {entries.length === 0 ? (
              <div className="mt-10 sm:mt-12">
                <EmptyState
                  title="Nenhuma versão encontrada"
                  description="Não foi possível carregar o histórico agora. Veja as releases direto no GitHub."
                  action={
                    <ButtonLink href={RELEASES_URL} target="_blank" rel="noopener noreferrer" tone="outline" size="sm" iconRight={<ArrowUpRight size={15} aria-hidden />}>
                      Abrir releases
                    <NewTabNote /></ButtonLink>
                  }
                />
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-8 sm:mt-14 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
                {/* índice */}
                <nav aria-label="Versões" className="min-w-0 lg:sticky lg:top-[calc(var(--stage-nav-h)+1rem)] lg:self-start">
                  <p className="font-black">Versões</p>
                  <ul
                    className="-mx-4 mt-3 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden
                      lg:mx-0 lg:block lg:max-h-[calc(100vh-9rem)] lg:space-y-1 lg:overflow-y-auto lg:overflow-x-visible lg:px-0 lg:pb-0 lg:pr-1 lg:[scrollbar-width:thin] lg:[&::-webkit-scrollbar]:block"
                  >
                    {entries.map((e, i) => (
                      <li key={e.version} className="shrink-0 snap-start">
                        <a
                          href={`#${anchor(e.version)}`}
                          className={cn(
                            "stage-corner-sm flex min-h-9 items-center justify-between gap-3 whitespace-nowrap border px-3 py-1.5 text-sm font-semibold tabular-nums transition-colors",
                            i === 0
                              ? "border-primary bg-primary text-primary-content"
                              : "border-base-300 bg-base-100 text-base-content/70 hover:border-base-content/40",
                          )}
                        >
                          {e.version}
                          {e.date && <span className="hidden opacity-85 lg:inline">{e.date.slice(0, 7)}</span>}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>

                <ol className="min-w-0 border-t-2 border-base-content">
                  {entries.map((e) => (
                    <li key={e.version} id={anchor(e.version)} className="min-w-0 scroll-mt-20 border-b border-base-content/25 py-10 first:pt-8">
                      <header className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
                        <h2 className="stage-display min-w-0 break-words text-3xl sm:text-4xl">
                          <span className="text-primary">{e.version}</span> {e.title}
                        </h2>
                        {e.date && <time dateTime={e.date} className="text-base-content/80">{formatDate(e.date)}</time>}
                      </header>
                      {e.body ? (
                        <details className="group mt-4">
                          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                            <ArrowDown size={17} aria-hidden className="transition-transform group-open:rotate-180" />
                            {e.changes > 0 ? `Ver ${e.changes === 1 ? "a mudança" : `as ${e.changes} mudanças`}` : "Ver detalhes"}
                          </summary>
                          <div className="mt-4 max-w-3xl">
                            <ReactMarkdown remarkPlugins={[remarkGfm]} components={md}>
                              {e.body}
                            </ReactMarkdown>
                          </div>
                        </details>
                      ) : (
                        <p className="mt-4 text-base-content/80">Esta versão não tem descrição.</p>
                      )}
                      {e.url && (
                        <TextLink href={e.url} variant="action" className="mt-3 min-h-11">
                          Abrir no GitHub
                        </TextLink>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </Bloco>

        <Fecho
          borda="pixel"
          title="Faltou alguma coisa? A próxima versão pode trazer."
          primary={
            <ButtonLink href={OUT.issues} target="_blank" rel="noopener noreferrer" tone="accent" size="lg">
              Sugerir uma melhoria
            </ButtonLink>
          }
          links={[
            { label: "Ver o plano de 2027", href: "/roadmap" },
            { label: "Todas as versões no GitHub", href: RELEASES_URL },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}