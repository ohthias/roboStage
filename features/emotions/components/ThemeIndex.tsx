import Link from "@/components/stage/core/StageLink";
import { ArrowRight } from "lucide-react";
import { cn } from "@/components/stage";
import { EMOTION_THEMES, eetHref } from "../lib/content";
import { ThemeGlyph } from "./Glyphs";

/**
 * Os seis temas como blocos editoriais. Grade assimétrica: os cards alternam
 * largura e o glifo muda de lado, para não virar uma grade de dashboard.
 */
export function ThemeIndex({ className, detailed = false }: { className?: string; detailed?: boolean }) {
  return (
    <ol className={cn("grid gap-5 md:grid-cols-6", className)}>
      {EMOTION_THEMES.map((t, i) => {
        const wide = i % 4 === 0 || i % 4 === 3;
        return (
          <li key={t.slug} className={cn(wide ? "md:col-span-4" : "md:col-span-2", "min-w-0")}>
            <article
              className={cn(
                "stage-paper group relative flex h-full flex-col gap-6 overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 p-7 transition-all hover:-translate-y-0.5 hover:border-base-content hover:shadow-[8px_8px_0_0_var(--color-base-content)] sm:p-8",
                wide && "md:flex-row md:items-start md:gap-10",
              )}
            >
              <ThemeGlyph
                shape={t.shape}
                tone={t.tone}
                size={wide ? 132 : 96}
                className={cn("transition-transform duration-500 group-hover:rotate-6 motion-reduce:transition-none", wide && i % 2 === 1 && "md:order-last")}
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-mono text-sm text-primary">{t.number}</span>
                <h3 className="mt-2 text-2xl font-black leading-tight tracking-tight sm:text-[1.7rem]">
                  <Link
                    href={eetHref.emotion(t.slug)}
                    className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-4px] focus-visible:after:outline-primary"
                  >
                    {t.title}
                  </Link>
                </h3>
                <p className="mt-3 leading-7 text-base-content/70">{t.summary}</p>
                {(wide || detailed) && (
                  <ul className="mt-5 grid gap-x-6 gap-y-1.5 text-sm text-base-content/75 sm:grid-cols-2">
                    {t.points.map((p) => (
                      <li key={p} className="flex gap-2">
                        <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-base-content/40" />
                        {p.replace(/\.$/, "")}
                      </li>
                    ))}
                  </ul>
                )}
                <span className="mt-auto inline-flex items-center gap-1 pt-6 text-sm font-bold text-base-content/60 group-hover:text-primary">
                  Ler e refletir <ArrowRight size={15} aria-hidden />
                </span>
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
