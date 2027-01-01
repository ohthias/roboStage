"use client";

import Link from "next/link";
import { cn } from "@robostage/stageui/lib";
import { addDays, addMonths, dayKey, daysBetween, dueDay, formatDay, monthOf } from "@/lib/day";
import { resolveLabelColor } from "@/features/stagebook/lib/label-colors";
import type { MilestoneWithUsage } from "@/features/stagebook/types/labels";

/** As metas no calendário da temporada: onde estão os prazos, o que se amontoa e quanto falta. */
export function GoalTimeline({ goals }: { goals: MilestoneWithUsage[] }) {
  const today = dayKey(new Date());
  const dated = goals.flatMap((g) => (g.dueAt ? [{ goal: g, day: dueDay(g.dueAt) }] : [])).sort((a, b) => a.day.localeCompare(b.day));
  if (!dated.length) return <p className="border-y border-base-300 py-6 text-sm text-base-content/80">Nenhuma meta com prazo. Dê uma data a elas para ver a linha do tempo.</p>;
  const first = `${monthOf([dated[0].day, today].sort()[0])}-01`;
  const last = addDays(addMonths(`${monthOf([dated.at(-1)!.day, today].sort()[1])}-01`, 1), -1);
  const span = daysBetween(first, last) + 1;
  const at = (day: string) => (daysBetween(first, day) / span) * 100;
  const months: string[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) months.push(m);
  // Muitos meses: escreve um a cada tanto, para os nomes não se encostarem.
  const every = Math.ceil(months.length / 12);
  return (
    <div className="overflow-x-auto">
      <div className="relative min-w-[40rem] pb-2">
        <div className="relative h-7 border-b border-base-300 text-[13px] text-base-content/80">
          {months.map(
            (m, i) =>
              i % every === 0 && (
                <span key={m} className="absolute border-l border-base-300 pl-1.5 first-letter:uppercase" style={{ left: `${at(m)}%` }}>
                  {formatDay(m, { month: "short", ...(i === 0 || m.slice(5, 7) === "01" ? { year: "numeric" } : {}) }).replace(/\./g, "")}
                </span>
              ),
          )}
        </div>
        <span className="absolute bottom-0 top-7 border-l-2 border-primary" style={{ left: `${at(today)}%` }} aria-hidden />
        <ul className="pt-2">
          {dated.map(({ goal, day }) => {
            const color = resolveLabelColor(goal.color, goal.name);
            const right = at(day) > 60;
            const total = goal.criteria.length + goal.cards.total;
            const done = goal.criteria.filter((c) => c.done).length + goal.cards.done;
            return (
              <li key={goal.id} className="relative h-9">
                <span className="absolute top-1/2 h-0.5 -translate-y-1/2" style={{ left: `${Math.min(at(today), at(day))}%`, width: `${Math.abs(at(day) - at(today))}%`, backgroundColor: `${color}66` }} aria-hidden />
                <span className={cn("absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2")} style={{ left: `${at(day)}%`, borderColor: color, backgroundColor: goal.completedAt ? color : "var(--color-base-100)" }} aria-hidden />
                <Link
                  href={`/dashboard/labels/meta/${goal.id}`}
                  className="absolute top-1/2 max-w-[55%] -translate-y-1/2 truncate rounded bg-base-100 px-1 text-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                  style={right ? { right: `calc(${100 - at(day)}% + 12px)` } : { left: `calc(${at(day)}% + 12px)` }}
                >
                  <span className={cn("font-semibold", goal.completedAt && "line-through")}>{goal.name}</span>{" "}
                  <span className="text-base-content/80">
                    {formatDay(day, { day: "numeric", month: "short" }).replace(".", "")}
                    {total > 0 && `, ${done} de ${total}`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
