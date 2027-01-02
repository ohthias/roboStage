import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Hash,
  Link2,
  ListTree,
  Map as MapIcon,
  Trophy,
} from "lucide-react";

import {
  ButtonLink,
  Gear,
  Kicker,
  Reveal,
  Section,
  Sparkle,
  Starburst,
  StickerTag,
  cn,
  toneSoft,
  toneText,
  type Tone,
} from "@robostage/stageui";
import DocsSearch from "@/features/leagues/shared/components/DocsSearch";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import { getCompetitionDocs, isCompeticao, type DocItem } from "@/features/leagues/shared/lib/docs";
import { NewTabNote } from "@/components/kit/TextLink";

type Params = { params: Promise<{ competicao: string }> };

const SITE = "https://robostage.com.br";

const GROUP_TONE: Record<string, Tone> = {
  challenge: "primary",
  explore: "accent",
  "future-edition": "secondary",
  regras: "primary",
  campo: "secondary",
  equipe: "accent",
  eventos: "secondary",
  "future-engineers": "secondary",
  robomission: "primary",
  "future-innovators": "accent",
  robosports: "secondary",
  sites: "accent",
};

export function generateStaticParams() {
  return Object.keys(COMPETICOES).map((competicao) => ({ competicao }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { competicao } = await params;
  if (!isCompeticao(competicao)) return {};
  const { nome, full } = COMPETICOES[competicao];
  const seasons = await getCompetitionDocs(competicao);
  const names = seasons.map((s) => s.name).join(", ");
  const description = `Regras, rubricas, cadernos e guias oficiais da ${full} (${nome})${names ? `: temporadas ${names}` : ""}, reunidos em um só lugar.`;

  return {
    // O layout de [competicao] define um título simples, que desliga o template da raiz.
    title: { absolute: `Documentos da ${nome} | RoboStage` },
    description,
    keywords: [nome, full, "regras", "rubricas", "caderno de engenharia", "documentos", ...seasons.map((s) => s.name)],
    alternates: { canonical: `/${competicao}/docs` },
    openGraph: { title: `Documentos da ${nome} | RoboStage`, description, url: `/${competicao}/docs`, type: "website" },
  };
}

/* ----------------------------------------------------------------- card */

const cardHover: Record<string, string> = {
  primary: "hover:border-primary hover:shadow-[6px_6px_0_var(--color-primary)] target:border-primary target:shadow-[6px_6px_0_var(--color-primary)]",
  secondary: "hover:border-secondary hover:shadow-[6px_6px_0_var(--color-secondary)] target:border-secondary target:shadow-[6px_6px_0_var(--color-secondary)]",
  accent: "hover:border-accent hover:shadow-[6px_6px_0_var(--color-accent)] target:border-accent target:shadow-[6px_6px_0_var(--color-accent)]",
};

function DocCard({ doc, tone }: { doc: DocItem; tone: Tone }) {
  return (
    <article
      id={doc.id}
      data-doc={`${doc.title} ${doc.description}`}
      className={cn(
        "stage-paper group relative flex h-full scroll-mt-28 flex-col rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 bg-base-100 p-5 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0",
        cardHover[tone] ?? cardHover.primary,
      )}
    >
      <div className="flex items-start gap-4">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-tl-lg rounded-br-lg transition-colors", toneSoft[tone])}>
          {doc.isPdf ? <FileText size={20} strokeWidth={1.8} /> : <Link2 size={20} strokeWidth={1.8} />}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="pr-6 font-black leading-snug tracking-tight">{doc.title}</h4>
          <p className="mt-1.5 text-sm leading-6 text-base-content/60">{doc.description}</p>
        </div>
        <a
          href={`#${doc.id}`}
          aria-label={`Link para ${doc.title}`}
          title="Link direto para este documento"
          className="absolute right-4 top-4 text-base-content/25 opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Hash size={15} />
        </a>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-dashed border-base-300 pt-4">
        <span className="min-w-0 truncate font-mono text-[11px] text-base-content/45">
          {doc.isPdf && <span className="mr-1.5 rounded bg-base-200 px-1 py-0.5 font-bold text-base-content/60">PDF</span>}
          {doc.source}
        </span>
        {doc.href ? (
          <a
            href={doc.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold transition-colors hover:text-primary"
          >
            Abrir
            <span aria-hidden className={cn("grid size-7 place-items-center rounded-tl-md rounded-br-md transition-colors", toneSoft[tone])}>
              <ArrowUpRight size={14} className="transition-transform duration-200 group-hover:rotate-45" />
            </span>
          <NewTabNote /></a>
        ) : (
          <span className="shrink-0 text-xs text-base-content/40">Sem link</span>
        )}
      </div>
    </article>
  );
}

/* ---------------------------------------------------------------- página */

export default async function DocsPage({ params }: Params) {
  const { competicao } = await params;
  if (!isCompeticao(competicao)) notFound();

  const { nome, full } = COMPETICOES[competicao];
  const seasons = await getCompetitionDocs(competicao);
  const total = seasons.reduce((s, x) => s + x.total, 0);
  const [current] = seasons;
  const exampleId = current?.groups[0]?.docs[0]?.id;

  // Dados estruturados: a lista de documentos como CollectionPage.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Documentos da ${full}`,
    url: `${SITE}/${competicao}/docs`,
    inLanguage: "pt-BR",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: total,
      itemListElement: seasons.flatMap((s) => s.groups.flatMap((g) => g.docs)).map((d, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${SITE}/${competicao}/docs#${d.id}`,
        item: {
          "@type": "DigitalDocument",
          name: d.title,
          description: d.description,
          url: d.external ? d.href : `${SITE}${d.href}`,
          ...(d.isPdf ? { encodingFormat: "application/pdf" } : {}),
        },
      })),
    },
  };

  return (
    <main id="conteudo" className="flex-1 overflow-x-clip bg-base-100 text-base-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Section tone="glow" innerClassName="pb-20 pt-14 sm:pt-20">
        <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_1fr] [&>*]:min-w-0">
          <Reveal>
            <Kicker>{nome} · DOCUMENTAÇÃO</Kicker>
            <h1 className="stage-display mt-5 text-5xl sm:text-7xl">
              Documentos<span className="text-primary">.</span>
            </h1>
            <p className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">
              <span className="inline-block -rotate-1 bg-secondary px-2 italic text-secondary-content">Tudo da {nome}</span> em um só lugar.
            </p>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-base-content/65 sm:text-lg">
              Regras, rubricas, cadernos e guias oficiais da {full}, organizados por temporada. Cada documento tem um link
              próprio para compartilhar com a equipe.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              {current && (
                <ButtonLink href={`#${current.id}`} size="lg" iconLeft={<ArrowDown size={20} />}>
                  Temporada {current.name.toUpperCase()}
                </ButtonLink>
              )}
              {competicao === "fll" && (
                <ButtonLink href="/fll/docs/missions-guide" tone="ghost" size="lg" shape="rounded" iconLeft={<MapIcon size={18} />}>
                  Guia de missões
                </ButtonLink>
              )}
              {competicao === "ftc" && (
                <ButtonLink href="/ftc/arena" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} />}>
                  Arena BIOBUZZ
                </ButtonLink>
              )}
              {competicao === "frc" && (
                <ButtonLink href="/frc#biocore" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} />}>
                  Preparar a BIOCORE
                </ButtonLink>
              )}
              {competicao === "wro" && (
                <ButtonLink href="/wro#categorias" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} />}>
                  Categorias e faixas
                </ButtonLink>
              )}
              {competicao === "obr" && (
                <ButtonLink href="/obr/teorica" tone="ghost" size="lg" shape="rounded" iconLeft={<BookOpen size={18} />}>
                  Prova teórica
                </ButtonLink>
              )}
            </div>
          </Reveal>

          <Reveal delay={100} effect="pop" className="relative">
            <Starburst size={80} tone="accent" motion="spin" rotate={10} className="absolute -right-5 -top-8 z-10 hidden sm:inline-grid">
              <span className="text-lg leading-none">
                {total}
                <span className="block text-[0.5rem] tracking-widest">DOCS</span>
              </span>
            </Starburst>
            <Sparkle size={28} tone="primary" motion="float" className="absolute -bottom-5 -left-4 z-10" />
            <div className="stage-paper relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--color-secondary)]">
              <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/60">
                  <BookOpen size={13} className="text-primary" /> {competicao}/docs
                </span>
                <span className="stage-kicker text-base-content/35">{total} DOCS</span>
              </div>
              <ul className="divide-y divide-base-300">
                {seasons.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-base-200/60">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-black uppercase tracking-tight">
                          {s.name}
                          {i === 0 && (
                            <StickerTag tone="success" size="sm" rotate={-3} shadow={false}>
                              Atual
                            </StickerTag>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-base-content/45">
                          {s.groups.map((g) => g.label.toLowerCase()).join(" · ")}
                        </span>
                      </span>
                      <span className="stage-display text-xl tabular-nums text-base-content/40">{s.total}</span>
                      <ArrowRight size={14} className="text-base-content/30 transition-transform group-hover:translate-x-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
              {exampleId && (
                <div className="stage-night truncate px-5 py-3 font-mono text-[11px] leading-6 sm:text-xs">
                  <span className="opacity-60">/{competicao}/docs</span>
                  <span className="text-accent">#{exampleId}</span>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </Section>

      <Section tone="muted" innerClassName="py-16">
        {seasons.length === 0 ? (
          <div className="stage-paper mx-auto max-w-xl rounded-tl-3xl rounded-br-3xl border-2 border-dashed border-base-content/20 bg-base-100 p-12 text-center">
            <FileText size={32} className="mx-auto text-base-content/30" />
            <p className="mt-4 text-lg font-bold">Nenhum documento publicado ainda.</p>
            <p className="mt-2 text-sm text-base-content/60">Assim que os documentos da {nome} saírem, eles aparecem aqui.</p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
            {/* -------------------------------------------- ÍNDICE */}
            <aside>
              <div className="space-y-5 lg:sticky lg:top-24">
                <DocsSearch total={total} />
                <nav aria-label="Índice dos documentos" className="stage-paper hidden overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 lg:block">
                  <p className="stage-kicker flex items-center gap-2 border-b border-base-300 px-5 py-3 text-base-content/50">
                    <ListTree size={13} className="text-primary" />
                    ÍNDICE
                  </p>
                  <ol className="max-h-[55vh] space-y-3 overflow-y-auto p-3">
                    {seasons.map((s) => (
                      <li key={s.id}>
                        <a href={`#${s.id}`} className="block rounded-tl-md rounded-br-md px-2 py-1 text-sm font-bold uppercase hover:bg-base-200 hover:text-primary">
                          {s.name}
                        </a>
                        {s.groups.length > 1 && (
                          <ol className="mt-1 border-l border-base-300 pl-2">
                            {s.groups.map((g) => (
                              <li key={g.id}>
                                <a href={`#${g.id}`} className="flex items-center justify-between rounded-tl-md rounded-br-md px-2 py-1 text-sm text-base-content/65 hover:bg-base-200 hover:text-primary">
                                  {g.label}
                                  <span className="font-mono text-[10px] text-base-content/35">{g.docs.length}</span>
                                </a>
                              </li>
                            ))}
                          </ol>
                        )}
                      </li>
                    ))}
                  </ol>
                </nav>
              </div>
            </aside>

            {/* ----------------------------------------- TEMPORADAS */}
            <div className="space-y-20">
              {seasons.map((s, i) => (
                <section key={s.id} id={s.id} data-doc-group aria-labelledby={`${s.id}-titulo`} className="scroll-mt-24">
                  <Reveal>
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-base-300 pb-5">
                      <div>
                        <Kicker>TEMPORADA {String(i + 1).padStart(2, "0")}</Kicker>
                        <h2 id={`${s.id}-titulo`} className="stage-display mt-2 text-3xl uppercase sm:text-4xl">
                          <a href={`#${s.id}`} className="group inline-flex items-center gap-3">
                            {i === 0 ? (
                              <span className="inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">{s.name}</span>
                            ) : (
                              s.name
                            )}
                            <Hash size={20} className="text-base-content/20 opacity-0 transition-opacity group-hover:opacity-100" />
                          </a>
                        </h2>
                      </div>
                      <span className="flex items-center gap-2 font-mono text-xs text-base-content/45">
                        {i === 0 && (
                          <StickerTag tone="accent" size="sm" rotate={3}>
                            Atual
                          </StickerTag>
                        )}
                        {s.total} {s.total === 1 ? "documento" : "documentos"}
                      </span>
                    </div>
                  </Reveal>

                  <div className="mt-8 space-y-10">
                    {s.groups.map((g) => {
                      const tone = GROUP_TONE[g.key] ?? "primary";
                      return (
                        <div key={g.id} id={g.id} data-doc-group className="scroll-mt-24">
                          {s.groups.length > 1 && (
                            <h3 className="mb-4 flex items-center gap-3">
                              <a
                                href={`#${g.id}`}
                                className={cn("stage-label shrink-0 rounded-tl-md rounded-br-md bg-base-100 px-2.5 py-1 ring-1 ring-base-300", toneText[tone])}
                              >
                                {g.label.toUpperCase()}
                              </a>
                              <span className="h-px flex-1 border-t border-dashed border-base-300" />
                              <span className="font-mono text-[11px] text-base-content/35">{g.docs.length}</span>
                            </h3>
                          )}
                          <div className="grid gap-4 sm:grid-cols-2">
                            {g.docs.map((doc) => (
                              <DocCard key={doc.id} doc={doc} tone={tone} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}

              <p className="rounded-tl-xl rounded-br-xl border border-dashed border-base-content/25 bg-base-100/60 px-5 py-4 text-sm leading-6 text-base-content/55">
                Os documentos pertencem aos organizadores da {full}. O RoboStage apenas reúne os links; confira sempre a
                versão mais recente no site oficial.
              </p>
            </div>
          </div>
        )}
      </Section>

      <Section tone="secondary" edgeTop="zigzag" innerClassName="stage-grid-on-color relative overflow-hidden">
        <Gear size={180} tone="accent" motion="spin" className="absolute -right-12 -top-10 hidden sm:inline-block" />
        <Reveal>
          <div className="relative mx-auto max-w-6xl">
            <p className="stage-kicker text-secondary-content/70">/ DA REGRA PARA A PRÁTICA</p>
            <h2 className="stage-display mt-4 max-w-3xl text-3xl sm:text-5xl">
              Leu as regras?{" "}
              <span className="mt-2 inline-block -rotate-1 bg-accent px-3 py-1 italic text-accent-content">Hora de treinar.</span>
            </h2>
            <p className="mt-5 max-w-xl text-secondary-content/80">
              Pontuador, timers e as outras ferramentas da {nome} usam as mesmas regras destes documentos.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href={`/${competicao}`} tone="accent" size="lg" iconRight={<ArrowRight size={18} />}>
                Ferramentas da {nome}
              </ButtonLink>
              <ButtonLink href={`/${competicao}/score`} tone="ghost" size="lg" shape="rounded" iconLeft={<Trophy size={18} />} className="text-secondary-content hover:bg-white/10">
                Abrir o pontuador
              </ButtonLink>
              {competicao === "fll" && (
                <ButtonLink href="/fll/docs/missions-guide" tone="ghost" size="lg" shape="rounded" iconLeft={<MapIcon size={18} />} className="text-secondary-content hover:bg-white/10">
                  Guia de missões
                </ButtonLink>
              )}
              {competicao === "ftc" && (
                <ButtonLink href="/ftc/arena" tone="ghost" size="lg" shape="rounded" className="text-secondary-content hover:bg-white/10">
                  Arena BIOBUZZ
                </ButtonLink>
              )}
              {competicao === "obr" && (
                <ButtonLink href="/obr/teorica" tone="ghost" size="lg" shape="rounded" iconLeft={<BookOpen size={18} />} className="text-secondary-content hover:bg-white/10">
                  Prova teórica
                </ButtonLink>
              )}
            </div>
          </div>
        </Reveal>
      </Section>
    </main>
  );
}
