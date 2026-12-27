import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Newspaper, Sparkles } from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import { ButtonLink, EmptyState, Reveal, Section, StatusBadge, TextBlock, cn } from "@robostage/stageui";
import EventsView from "@/features/events/components/EventsView";
import NextEvents from "@/features/events/components/NextEvents";
import { brasiliaToday, eventsHref, jsonLdText, readFilters, toJsonLd, upcoming } from "@/features/events/lib/event-core";
import { getEvents } from "@/features/events/lib/events.server";
import { NewsArchive } from "@/features/institutional/components/news/NewsArchive";
import { NewsCard } from "@/features/institutional/components/news/NewsUI";
import { PublicCta } from "@/features/institutional/components/public/PublicKit";
import { NECTA_ORDER, NECTA_SECTIONS, nectaKindOfNews, sectionFromParam, sectionHref } from "@/features/institutional/lib/necta-sections";
import { getPublishedNews, newsHref } from "@/features/institutional/lib/news";
import { SITE_URL } from "@/features/leagues/shared/lib/site";

type Search = Promise<Record<string, string | string[] | undefined>>;
const reader = (sp: Awaited<Search>) => ({
  get: (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : null;
  },
});

/** Eventos tem título e endereço próprios para os buscadores; as outras seções são a mesma página. */
export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const events = sectionFromParam(reader(await searchParams).get("categoria") ?? undefined) === "evento";
  const title = events ? "Calendário de eventos de robótica" : "NECTA: notícias e eventos de robótica";
  const description = events
    ? "Torneios, etapas, seletivas, festivais e prazos de inscrição da FLL, FTC, OBR e outras ligas de robótica no Brasil."
    : "Notícias, calendário de eventos, tutoriais, histórias da comunidade e atualizações do RoboStage, em um lugar só.";
  const url = events ? "/news?categoria=eventos" : "/news";
  return { title, description, alternates: { canonical: url }, openGraph: { title: `${title} | RoboStage`, description, url, type: "website" } };
}

/**
 * Página do NECTA: todas as publicações, por tipo. A seção Eventos é o
 * calendário, com as publicações de evento ainda sem data logo abaixo.
 */
export default async function NectaPage({ searchParams }: { searchParams: Search }) {
  const sp = reader(await searchParams);
  const active = sectionFromParam(sp.get("categoria") ?? undefined);
  const [all, { state, events }] = await Promise.all([getPublishedNews(), getEvents()]);

  const today = brasiliaToday();
  const next = upcoming(events, today);
  const inCalendar = new Map(events.map((e) => [e.slug, e]));
  const count = (kind: (typeof NECTA_ORDER)[number]) => all.filter((n) => nectaKindOfNews(n) === kind).length;
  // Seção sem nada não vira botão, menos Eventos e a que está aberta.
  const sections = NECTA_ORDER.map((kind) => ({ kind, count: count(kind) })).filter((s) => s.count > 0 || s.kind === "evento" || s.kind === active);

  const isEvents = active === "evento";
  const listed = active ? all.filter((n) => nectaKindOfNews(n) === active) : all;
  const undated = listed.filter((n) => !inCalendar.has(n.slug));
  const filters = readFilters(sp);
  const latest = all[0];
  const down = state === "error" || state === "off";

  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        {isEvents && next.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(next.slice(0, 30).map((e) => toJsonLd(e, SITE_URL))) }} />}
        <PageHero
          kicker="NOTÍCIAS E EVENTOS"
          title="NECTA"
          highlight="notícias e eventos da robótica."
          description="O que mudou no RoboStage, as próximas etapas e inscrições, tutoriais e histórias de quem compete."
          actions={
            <>
              <ButtonLink href={eventsHref()} size="lg" iconLeft={<CalendarDays size={20} aria-hidden />}>
                Ver calendário
              </ButtonLink>
              {latest && (
                <ButtonLink href={newsHref(latest.slug)} tone="ghost" size="lg" shape="rounded" iconLeft={<Sparkles size={18} aria-hidden />}>
                  Ler a mais recente
                </ButtonLink>
              )}
            </>
          }
          aside={
            latest && (
              <>
                <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
                  <span className="inline-flex items-center gap-2 font-mono text-xs text-base-content/70">
                    <Newspaper size={13} className="text-primary" aria-hidden /> Últimas publicações
                  </span>
                  <StatusBadge status="live" />
                </div>
                <ul className="divide-y divide-base-300">
                  {all.slice(0, 4).map((n) => (
                    <li key={n.slug}>
                      <Link href={newsHref(n.slug)} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-base-200/60">
                        <time dateTime={n.date} className="w-10 shrink-0 font-mono text-xs text-base-content/70">
                          {n.date ? n.date.slice(8, 10) + "/" + n.date.slice(5, 7) : "s/d"}
                        </time>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold group-hover:text-primary">{n.title}</span>
                        <ArrowRight size={14} aria-hidden className="shrink-0 text-base-content/40 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )
          }
        />

        {/* ========================================================= SEÇÕES */}
        <nav aria-label="Seções do NECTA" className="sticky top-(--stage-nav-h) z-20 border-y border-base-300 bg-base-100/85 px-6 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto p-1 [scrollbar-width:none]">
            {[{ kind: null, label: "Tudo", count: all.length }, ...sections.map((s) => ({ ...s, label: NECTA_SECTIONS[s.kind].label }))].map(({ kind, label, count: n }) => {
              const on = kind === active;
              return (
                <Link
                  key={label}
                  href={sectionHref(kind)}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "stage-corner-sm inline-flex shrink-0 items-center gap-2 border px-3 py-1.5 text-sm font-semibold transition-colors",
                    on
                      ? "stage-noise stage-shadow-sm border-base-content bg-base-content text-base-100"
                      : "border-base-300 bg-base-100 text-base-content/75 hover:border-primary hover:text-primary",
                  )}
                >
                  {label}
                  <span className={cn("font-mono text-xs", on ? "text-base-100/75" : "text-base-content/65")}>{n}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <Section id="lista" className="scroll-mt-32" innerClassName="py-16">
          <div className="mx-auto max-w-6xl">
            {isEvents ? (
              <div className="space-y-16">
                <div className="space-y-8">
                  <header className="space-y-3">
                    <h2 className="stage-display text-4xl sm:text-5xl">Calendário de eventos</h2>
                    <p className="max-w-2xl text-lg text-base-content/75">Etapas, seletivas, festivais e prazos de inscrição. Guarde os seus e receba aviso se a data mudar.</p>
                  </header>
                  {/* A chave refaz a tela quando um link traz outros filtros (ex.: menu de outra liga). */}
                  <EventsView key={JSON.stringify(filters)} events={events} state={state} today={today} initial={filters} />
                  {events.length > 0 && <p className="text-sm text-base-content/70">Datas no horário de Brasília. Confirme sempre na página oficial antes de viajar.</p>}
                </div>
                {undated.length > 0 && (
                  <section aria-labelledby="sem-data">
                    <h2 id="sem-data" className="text-2xl font-bold">
                      {events.length ? "Outras publicações de eventos" : "Publicações de eventos"}
                    </h2>
                    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {undated.map((n) => (
                        <NewsCard key={n.slug} news={n} className="h-full" />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <>
                {!active && next.length > 0 && <NextEvents events={next} today={today} />}
                {listed.length ? (
                  <>
                    <Reveal>
                      <TextBlock
                        kicker={active ? "SEÇÃO" : "PUBLICAÇÕES"}
                        title={active ? "Publicações em" : "Tudo o que"}
                        highlight={active ? NECTA_SECTIONS[active].label : "já saiu."}
                        lead={`${listed.length} ${listed.length === 1 ? "publicação" : "publicações, da mais recente para a mais antiga"}.`}
                        width="wide"
                        className="mb-12"
                      />
                    </Reveal>
                    <NewsArchive news={listed} events={inCalendar} />
                  </>
                ) : (
                  <EmptyState
                    title={down ? "Não conseguimos carregar as publicações agora." : "Nada publicado aqui ainda."}
                    description={down ? "O NECTA não respondeu. Tente de novo em alguns minutos." : "Volte em breve ou veja as outras seções."}
                    action={
                      <ButtonLink href="/news" tone="outline" size="sm">
                        {down ? "Tentar de novo" : "Ver tudo"}
                      </ButtonLink>
                    }
                  />
                )}
              </>
            )}
          </div>
        </Section>

        <PublicCta
          kicker="ACOMPANHE"
          icon={ArrowUpRight}
          title="Quer os detalhes técnicos de cada versão?"
          text="O changelog lista tudo o que mudou, versão por versão. As releases e o código ficam abertos no GitHub."
          actions={[
            { label: "Ver changelog", href: "/changelog", variant: "accent" },
            { label: "Releases no GitHub", href: "https://github.com/ohthias/roboStage/releases", variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
