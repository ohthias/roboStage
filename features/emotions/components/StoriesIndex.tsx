import Link from "@robostage/stageui/core/StageLink";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ButtonLink, cn } from "@robostage/stageui";
import { STORY_THEMES, eetHref, storyTheme } from "../lib/content";
import type { PublicStoryCard } from "../types";
import { toneVarOf } from "./Glyphs";
import { StoryCard } from "./StoryCard";

const pageHref = (theme: string | null, page: number) => {
  const q = new URLSearchParams();
  if (theme) q.set("tema", theme);
  if (page > 1) q.set("pagina", String(page));
  const s = q.toString();
  return s ? `${eetHref.stories}?${s}` : eetHref.stories;
};

/** Filtro por tema: links (funciona sem JS e mantém a URL compartilhável). */
export function ThemeFilter({ active, counts }: { active: string | null; counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const pill = (on: boolean) =>
    cn(
      "inline-flex items-center gap-2 whitespace-nowrap rounded-tl-lg rounded-br-lg border px-4 min-h-11 font-semibold transition-colors",
      on ? "border-base-content bg-base-content text-base-100" : "border-base-content/40 bg-base-100 hover:border-base-content",
    );
  return (
    <nav aria-label="Filtrar relatos por tema" className="-mx-6 overflow-x-auto px-6 [scrollbar-width:none]">
      <ul className="flex gap-2 pb-1 lg:flex-wrap">
        <li>
          <Link href={eetHref.stories} aria-current={!active ? "page" : undefined} className={pill(!active)}>
            Todos <span className="tabular-nums opacity-85">{total}</span>
          </Link>
        </li>
        {STORY_THEMES.map((t) => (
          <li key={t.key}>
            <Link href={pageHref(t.key, 1)} aria-current={active === t.key ? "page" : undefined} className={pill(active === t.key)}>
              <span aria-hidden="true" className="size-3 rounded-tl-sm rounded-br-sm" style={{ background: toneVarOf[t.tone] }} />
              {t.label}
              <span className="tabular-nums opacity-85">{counts[t.key] ?? 0}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function StoriesIndex({
  items,
  theme,
  page,
  pageSize,
  total,
}: {
  items: PublicStoryCard[];
  theme: string | null;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (items.length === 0) {
    return (
      <div className="max-w-2xl border-l-4 border-primary py-2 pl-7">
        <p className="stage-display text-3xl">
          {theme ? `Ainda não há relatos sobre ${storyTheme(theme).label.toLowerCase()}.` : "Ainda não há relatos publicados."}
        </p>
        <p className="mt-3 max-w-xl text-lg leading-8">
          Cada história passa pela leitura da equipe RoboStage antes de aparecer aqui. Talvez a próxima seja a sua.
        </p>
        <ButtonLink href={eetHref.submit} size="lg" className="mt-7">
          Enviar meu relato
        </ButtonLink>
      </div>
    );
  }

  const [lead, ...rest] = items;
  return (
    <div>
      {page === 1 ? (
        <>
          <StoryCard story={lead} variant="feature" />
          {rest.length > 0 && (
            <div className="mt-16 grid gap-x-12 gap-y-16 border-t border-base-300 pt-14 md:grid-cols-2">
              {rest.map((s) => (
                <StoryCard key={s.slug} story={s} />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-x-12 gap-y-16 md:grid-cols-2">
          {items.map((s) => (
            <StoryCard key={s.slug} story={s} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Páginas" className="mt-20 flex items-center justify-between gap-4 border-t border-base-300 pt-8">
          {page > 1 ? (
            <Link href={pageHref(theme, page - 1)} className="inline-flex items-center gap-2 min-h-11 font-bold hover:text-primary">
              <ArrowLeft size={16} aria-hidden /> Mais recentes
            </Link>
          ) : (
            <span />
          )}
          <span className="tabular-nums">
            Página {page} de {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(theme, page + 1)} className="inline-flex items-center gap-2 min-h-11 font-bold hover:text-primary">
              Anteriores <ArrowRight size={16} aria-hidden />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
