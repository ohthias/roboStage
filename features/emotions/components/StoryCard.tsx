import Link from "@/components/stage/core/StageLink";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/components/stage";
import { eetHref, storyTheme } from "../lib/content";
import type { PublicStoryCard } from "../types";
import { toneVarOf } from "./Glyphs";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

export const formatStoryDate = (iso: string) => dateFmt.format(new Date(iso));

/** Linha de metadados: papel · equipe · modalidade · temporada. */
export function StoryMeta({ story, className }: { story: Pick<PublicStoryCard, "role" | "team" | "modality" | "season">; className?: string }) {
  const parts = [story.role, story.team, story.modality, story.season].filter(Boolean);
  return <p className={cn("text-sm text-base-content/60", className)}>{parts.join(" · ")}</p>;
}

/**
 * Relato em lista: tipografia em primeiro lugar, como o índice de uma revista.
 * Sem curtidas, contadores ou qualquer métrica de popularidade.
 */
export function StoryCard({ story, variant = "row" }: { story: PublicStoryCard; variant?: "row" | "feature" }) {
  const theme = storyTheme(story.theme);
  const feature = variant === "feature";
  return (
    <article
      className={cn(
        "group relative grid gap-5",
        feature && story.coverUrl && "md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-center",
        feature && !story.coverUrl && "max-w-4xl",
      )}
    >
      {story.coverUrl && (
        <div
          className={cn(
            "relative overflow-hidden rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-200",
            feature ? "aspect-[4/3]" : "aspect-[16/9]",
          )}
        >
          {/* A capa passa pela rota que confere permissão; next/image não otimiza redirecionamentos para o R2. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={story.coverUrl}
            alt={story.coverAlt ?? ""}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none"
          />
        </div>
      )}
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-base-content/55">
          <span aria-hidden="true" className="inline-block size-2.5 rounded-full" style={{ background: toneVarOf[theme.tone] }} />
          {theme.label}
        </p>
        <h3 className={cn("mt-3 font-black leading-[1.05] tracking-tight", feature ? "text-3xl sm:text-5xl" : "text-2xl")}>
          <Link
            href={eetHref.story(story.slug)}
            className="underline-offset-[6px] after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-primary"
          >
            {story.title}
          </Link>
        </h3>
        <p className={cn("mt-3 leading-7 text-base-content/70", feature ? "max-w-3xl text-lg sm:text-xl sm:leading-8" : "line-clamp-3")}>{story.excerpt}</p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="font-bold">{story.author}</p>
            <StoryMeta story={story} />
          </div>
          <p className="flex items-center gap-1 text-sm font-semibold text-base-content/60 group-hover:text-primary">
            {story.readingMinutes} min de leitura <ArrowUpRight size={16} aria-hidden />
          </p>
        </div>
      </div>
    </article>
  );
}
