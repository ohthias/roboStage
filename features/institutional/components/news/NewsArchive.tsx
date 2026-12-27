import { Star } from "lucide-react";
import { Kicker, Reveal, StickerTag, cn } from "@robostage/stageui";
import type { NectaEvent } from "@/features/events/lib/event-core";
import type { NewsSummary } from "@/features/institutional/lib/news";
import { NewsCard } from "./NewsUI";

const monthLabel = (date?: string) => {
  if (!date) return "Sem data";
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return "Sem data";
  return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
};

function groupByMonth(list: NewsSummary[]) {
  const groups: { label: string; items: NewsSummary[] }[] = [];
  for (const n of list) {
    const label = monthLabel(n.date);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }
  return groups;
}

/** Destaque, três recentes e o resto por mês. A lista já chega da mais nova para a mais antiga. */
export function NewsArchive({ news, events }: { news: NewsSummary[]; events: ReadonlyMap<string, NectaEvent> }) {
  // Destaque: a marcada como featured ou, sem ela, a mais recente.
  const highlight = news.find((n) => n.featured) ?? news[0];
  if (!highlight) return null;
  const rest = news.filter((n) => n !== highlight);
  const recent = rest.slice(0, 3);
  const archive = rest.slice(3);
  return (
    <>
      {/* ------------------------------------ DESTAQUE + RECENTES */}
      <div className={cn("grid gap-6", recent.length > 0 && "lg:grid-cols-[1.55fr_1fr]")}>
        <Reveal effect="pop" className="relative h-full">
          <StickerTag
            tone="accent"
            size="sm"
            rotate={-4}
            className="pointer-events-none absolute -top-3 left-5 z-20"
          >
            <Star size={12} className="fill-current" aria-hidden />
            {highlight.featured ? "Em destaque" : "Mais recente"}
          </StickerTag>
          <NewsCard news={highlight} event={events.get(highlight.slug)} layout="featured" className="h-full min-h-[26rem] lg:min-h-[30rem]" />
        </Reveal>

        {recent.length > 0 && (
          <div className="flex flex-col">
            <Kicker className="text-base-content/50">RECENTES</Kicker>
            <ul className="mt-4 flex flex-1 flex-col gap-4">
              {recent.map((n, i) => (
                <li key={n.slug}>
                  <Reveal delay={i * 60}>
                    <NewsCard news={n} event={events.get(n.slug)} layout="horizontal" />
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* -------------------------------------------- POR MÊS */}
      {groupByMonth(archive).map(({ label, items }) => (
        <section key={label} className="mt-20" aria-label={label}>
          <Reveal>
            <div className="flex items-center gap-4">
              <h2 className="stage-kicker shrink-0 text-base-content/50">/ {label}</h2>
              <div className="h-px flex-1 border-t border-dashed border-base-300" />
              <span className="shrink-0 font-mono text-xs text-base-content/35">
                {items.length} {items.length === 1 ? "post" : "posts"}
              </span>
            </div>
          </Reveal>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((n, i) => (
              <Reveal key={n.slug} delay={(i % 3) * 60} className="h-full">
                <NewsCard news={n} event={events.get(n.slug)} className="h-full" />
              </Reveal>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
