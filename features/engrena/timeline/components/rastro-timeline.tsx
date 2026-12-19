import Link from "next/link";
import { Gavel } from "lucide-react";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { EmptyHint, timeOf } from "../../shared/components/ui";
import { RASTRO_TOOL_LABEL, type RastroEntry } from "../lib/rastro.server";

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hoje";
  if (d.toDateString() === y.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
}

/** Linha do tempo agrupada por dia. */
export function RastroTimeline({ entries }: { entries: RastroEntry[] }) {
  if (!entries.length) {
    return <EmptyHint>Nada registrado com esses filtros. Aumente o período ou limpe os filtros.</EmptyHint>;
  }
  const groups: Array<{ day: string; items: RastroEntry[] }> = [];
  for (const e of entries) {
    const day = dayLabel(e.at);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(e);
    else groups.push({ day, items: [e] });
  }
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <section key={g.day} aria-label={g.day}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-base-content/45 first-letter:uppercase">{g.day}</h2>
          <ol className="relative space-y-2 border-l border-base-300 pl-6">
            {g.items.map((e) => (
              <li key={e.id} className={`relative rounded-xl px-3 py-2 text-sm ${e.decision ? "border border-[#D96936]/40 bg-[#D96936]/5" : ""}`}>
                <span className="absolute -left-[37px] top-2">
                  <ResourceIcon kind={e.kind} size="size-6" iconSize={12} />
                </span>
                <p className="leading-snug">
                  {e.decision && (
                    <span className="mr-1.5 inline-flex items-center gap-1 rounded-full bg-[#D96936] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                      <Gavel size={10} /> decisão
                    </span>
                  )}
                  <span className="font-semibold">{e.actorName ?? (e.actorId ? "Alguém" : "Sem autor")}</span> {e.verb}{" "}
                  {e.resource && (
                    <Link href={e.resource.href} className="font-medium hover:text-primary hover:underline">
                      {e.resource.title}
                    </Link>
                  )}
                  {e.target && (
                    <>
                      {" "}
                      {e.verb === "pôs no projeto" ? "→" : "a"}{" "}
                      <Link href={e.target.href} className="font-medium hover:text-primary hover:underline">
                        {e.target.title}
                      </Link>
                    </>
                  )}
                </p>
                {e.detail && <p className="mt-0.5 line-clamp-3 text-xs text-base-content/60">{e.detail}</p>}
                <p className="mt-0.5 text-[11px] text-base-content/40">
                  {timeOf(e.at)} · {RASTRO_TOOL_LABEL[e.tool]}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
