import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@robostage/stageui";
import { eventsHref, dateLabel, daysUntil, placeLabel, type NectaEvent } from "../lib/event-core";

const shortMonth = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");

/** Os próximos eventos no começo da página do NECTA, com a porta para o calendário inteiro. */
export default function NextEvents({ events, today }: { events: NectaEvent[]; today: string }) {
  return (
    <section aria-labelledby="proximos" className="mb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="proximos" className="stage-display text-3xl sm:text-4xl">
          Próximos eventos
        </h2>
        <ButtonLink href={eventsHref()} scroll={false} tone="outline" size="sm" iconRight={<ArrowRight size={16} aria-hidden />}>
          Ver calendário
        </ButtonLink>
      </div>
      <ol className="mt-6 grid gap-4 md:grid-cols-3">
        {events.slice(0, 3).map((e) => {
          const left = e.registrationDeadline ? daysUntil(e.registrationDeadline, today) : -1;
          return (
            <li key={e.slug} className="relative flex gap-4 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5 hover:border-primary">
              <div aria-hidden className="w-12 shrink-0 text-center">
                <span className="block text-3xl font-black leading-none tabular-nums">{Number(e.start.slice(8))}</span>
                <span className="text-sm">{shortMonth(e.start)}</span>
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="break-words font-bold leading-snug">
                  <Link href={`/news/${encodeURIComponent(e.slug)}`} className="after:absolute after:inset-0">
                    {e.title}
                  </Link>
                </h3>
                <p className="text-sm text-base-content/75">
                  <time dateTime={e.start} className="sr-only">
                    {dateLabel(e)}
                  </time>
                  {[e.league, placeLabel(e)].filter(Boolean).join(" · ")}
                </p>
                {e.status === "a_confirmar" && <p className="text-sm font-semibold">Data a confirmar</p>}
                {left >= 0 && left <= 14 && <p className="text-sm font-semibold text-primary">{left === 0 ? "Inscrição termina hoje" : left === 1 ? "Inscrição termina amanhã" : `Inscrição termina em ${left} dias`}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
