import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Newspaper } from "lucide-react";

import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { ButtonLink, EmptyState, Section, cn } from "@robostage/stageui";
import EventsView from "@/features/events/components/EventsView";
import NextEvents from "@/features/events/components/NextEvents";
import { brasiliaToday, eventsHref, jsonLdText, readFilters, toJsonLd, upcoming } from "@/features/events/lib/event-core";
import { getEvents } from "@/features/events/lib/events.server";
import { NewsArchive } from "@/features/institutional/components/news/NewsArchive";
import { NewsCard } from "@/features/institutional/components/news/NewsUI";
import { Fecho, Topo } from "@/features/institutional/components/site/Blocos";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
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
  const down = state === "error" || state === "off";

  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        {isEvents && next.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(next.slice(0, 30).map((e) => toJsonLd(e, SITE_URL))) }} />}
        <Topo
          title={isEvents ? "Calendário de eventos de robótica" : "NECTA, as notícias da robótica"}
          lead={isEvents ? "Etapas, seletivas, festivais e prazos de inscrição. Guarde os seus e receba aviso se a data mudar." : "O que mudou no RoboStage, as próximas etapas e inscrições, tutoriais e histórias de quem compete."}
          actions={
            <>
              {isEvents ? (
                <ButtonLink href="/news" size="lg" iconLeft={<Newspaper size={19} aria-hidden />}>
                  Ver as notícias
                </ButtonLink>
              ) : (
                <ButtonLink href={eventsHref()} size="lg" iconLeft={<CalendarDays size={19} aria-hidden />}>
                  Ver o calendário
                </ButtonLink>
              )}
              <TextLink href={OUT.necta} variant="action" className="min-h-11">
                Publicar no NECTA
              </TextLink>
            </>
          }
          photo={all.length ? undefined : "resgate"}
          aside={
            all.length > 0 && (
              <div>
                <h2 className="text-xl font-black">Últimas publicações</h2>
                <ul className="mt-4 border-t-2 border-base-content">
                  {all.slice(0, 4).map((n) => (
                    <li key={n.slug} className="border-b border-base-content/25">
                      <Link href={newsHref(n.slug)} className="group flex min-h-16 items-center gap-5 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                        <time dateTime={n.date} className="w-12 shrink-0 font-bold tabular-nums">
                          {n.date ? n.date.slice(8, 10) + "/" + n.date.slice(5, 7) : "s/d"}
                        </time>
                        <span className="min-w-0 flex-1 text-balance font-semibold leading-6 underline-offset-4 group-hover:underline">{n.title}</span>
                        <ArrowRight size={18} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          }
        />

        {/* ========================================================= SEÇÕES */}
        <nav aria-label="Seções do NECTA" className="sticky top-(--stage-nav-h) z-20 border-y border-base-300 bg-base-100/85 px-6 py-2 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto p-1 [scrollbar-width:none]">
            {[{ kind: null, label: "Tudo", count: all.length }, ...sections.map((s) => ({ ...s, label: NECTA_SECTIONS[s.kind].label }))].map(({ kind, label, count: n }) => {
              const on = kind === active;
              return (
                <Link
                  key={label}
                  href={sectionHref(kind)}
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "stage-corner-sm inline-flex min-h-11 shrink-0 items-center gap-2 border px-3 py-1.5 text-sm font-semibold transition-colors",
                    on
                      ? "border-base-content bg-base-content text-base-100"
                      : "border-base-300 bg-base-100 text-base-content/75 hover:border-primary hover:text-primary",
                  )}
                >
                  {label}
                  <span className={cn("text-xs tabular-nums", on ? "text-base-100/75" : "text-base-content/65")}>{n}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <Section id="lista" className="scroll-mt-32" innerClassName="py-16 lg:py-20">
          <div className="mx-auto max-w-7xl">
            {isEvents ? (
              <div className="space-y-16">
                <div className="space-y-8">
                  <h2 className="sr-only">Eventos</h2>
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
                    <div className="mb-12 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
                      <h2 className="stage-display text-4xl sm:text-5xl">{active ? NECTA_SECTIONS[active].label : "Tudo o que já saiu"}</h2>
                      <p className="text-base-content/80">
                        {listed.length} {listed.length === 1 ? "publicação" : "publicações"}
                      </p>
                    </div>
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

        <Fecho
          borda="torn"
          title="Sua equipe tem uma história? Conte aqui."
          text="Eventos, tutoriais e relatos de equipes entram no NECTA depois de uma revisão."
          primary={
            <ButtonLink href={OUT.necta} target="_blank" rel="noopener noreferrer" tone="accent" size="lg">
              Publicar no NECTA
            </ButtonLink>
          }
          links={[
            { label: "Ver o que mudou em cada versão", href: "/changelog" },
            { label: "Acessar um evento com código", href: OUT.event },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
