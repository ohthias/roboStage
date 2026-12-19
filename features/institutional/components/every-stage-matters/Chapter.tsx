import type { ReactNode } from "react";
import { Reveal, Section, SectionTitle, cn } from "@/components/stage";
import { ESM_CHAPTERS, ESM_CHAPTER_BY_ID, type EsmChapter } from "@/features/institutional/lib/every-stage-matters";

/**
 * Um capítulo da história do Every Stage Matters.
 *
 * Cabeçalho: "Capítulo 01 de 04", a pergunta que o capítulo responde e o
 * título no padrão da Stage UI (SectionTitle). No fim, um link para o
 * próximo capítulo, para quem lê em sequência não precisar voltar à barra.
 * Fundo alternado (base / muted) e uma única borda, a mesma em todos:
 * a página fica calma e a mudança de capítulo continua clara.
 */
export function Chapter({
  id,
  tone = "base",
  children,
  className,
}: {
  id: EsmChapter["id"];
  tone?: "base" | "muted";
  children: ReactNode;
  className?: string;
}) {
  const ch = ESM_CHAPTER_BY_ID[id];
  const index = ESM_CHAPTERS.findIndex((c) => c.id === id);
  const next = ESM_CHAPTERS[index + 1];

  return (
    <Section
      id={id}
      tone={tone}
      edgeTop={tone === "muted" ? "torn" : undefined}
      className={cn("scroll-mt-28", className)}
      innerClassName="py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <header className="grid gap-6 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-end">
            <div>
              <SectionTitle
                kicker={`/ CAPÍTULO ${ch.number} DE ${String(ESM_CHAPTERS.length).padStart(2, "0")} · ${ch.label.toUpperCase()}`}
                title={ch.title}
                highlight={ch.highlight}
                highlightTone={ch.tone}
                description={ch.lead}
              />
            </div>
            <p className="hidden border-l-2 border-base-content/15 pl-4 text-lg font-bold italic leading-snug text-base-content/70 lg:block">
              {ch.question}
            </p>
          </header>
        </Reveal>

        <div className="mt-14">{children}</div>
      </div>
    </Section>
  );
}
