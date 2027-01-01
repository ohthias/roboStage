"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { toolButton } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";
import type { PublicTrail } from "../../lib/lessons.server";
import { loadProgress } from "../../lib/progress";
import { LessonTrack } from "./LessonTrack";

/** As aulas da trilha, com o que este navegador já concluiu. */
export function TrailList({ trail }: { trail: PublicTrail }) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDone(new Set(trail.lessons.flatMap((l, i) => (loadProgress(l.slug).finished ? [i] : []))));
  }, [trail]);
  const { lessons } = trail;
  const href = (slug: string) => `/aula/${slug}?trilha=${trail.slug}`;
  if (!lessons.length) return <p className="text-lg">As aulas desta trilha ainda não foram publicadas. Volte mais tarde.</p>;
  const now = lessons.findIndex((_, i) => !done.has(i));
  return (
    <>
      {lessons.length > 1 && <LessonTrack titles={lessons.map((l) => l.title)} current={now < 0 ? lessons.length - 1 : now} done={done} className="mb-8" />}
      <ol className="border-t border-neutral-300">
        {lessons.map((l, i) => (
          <li key={l.slug} className="border-b border-neutral-300">
            <Link href={href(l.slug)} className={cn("flex items-center gap-4 py-4 hover:underline", i === now && "font-bold")}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border-2 border-neutral-900 font-bold", done.has(i) && "bg-neutral-900 text-white")}>{done.has(i) ? <Check className="size-5" aria-label="Concluída" /> : i + 1}</span>
              <span className="min-w-0 flex-1 text-lg [overflow-wrap:anywhere]">{l.title}</span>
              {l.minutes && <span className="shrink-0 text-sm font-normal text-neutral-600">{l.minutes} min</span>}
            </Link>
          </li>
        ))}
      </ol>
      {now >= 0 && (
        <Link href={href(lessons[now].slug)} className={toolButton({ variant: "primary", size: "md", className: "mt-6" })}>
          {done.size ? "Continuar" : "Começar"} a trilha <ArrowRight />
        </Link>
      )}
    </>
  );
}
