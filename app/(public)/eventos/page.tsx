import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import EventsView from "@/features/events/components/EventsView";
import { brasiliaToday, jsonLdText, readFilters, toJsonLd, upcoming } from "@/features/events/lib/event-core";
import { getEvents } from "@/features/events/lib/events.server";
import { SITE_URL } from "@/features/leagues/shared/lib/site";

const description = "Torneios, etapas, seletivas, festivais e prazos de inscrição da FLL, FTC, OBR e outras ligas de robótica no Brasil.";
export const metadata: Metadata = {
  title: "Calendário de eventos de robótica",
  description,
  // Filtros são a mesma página: um endereço só para os buscadores.
  alternates: { canonical: "/eventos" },
  openGraph: { title: "Calendário de eventos de robótica | RoboStage", description, url: "/eventos", type: "website" },
};

export default async function EventosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { state, events } = await getEvents();
  const today = brasiliaToday();
  const next = upcoming(events, today).slice(0, 30);
  return (
    <>
      <Navbar />
      <main id="conteudo" className="bg-base-200/40 px-4 pb-20 pt-10 md:px-8">
        {next.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(next.map((e) => toJsonLd(e, SITE_URL))) }} />}
        <div className="mx-auto max-w-6xl space-y-10">
          <header className="space-y-3">
            <h1 className="stage-display text-4xl sm:text-5xl">Eventos de robótica</h1>
            <p className="max-w-2xl text-lg text-base-content/75">Etapas, seletivas, festivais e prazos de inscrição em um só calendário. Guarde os seus e receba aviso se a data mudar.</p>
          </header>
          <EventsView
            events={events}
            state={state}
            today={today}
            initial={readFilters({
              get: (k) => {
                const v = sp[k];
                return typeof v === "string" ? v : null;
              },
            })}
          />
          <p className="text-sm text-base-content/65">As datas vêm das publicações do NECTA, no horário de Brasília. Confirme sempre na página oficial antes de viajar.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}
