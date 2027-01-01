"use client";

import { useState } from "react";
import { ButtonLink, cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { FEELING_THEME, FEELING_WORDS, eetHref, findEmotionTheme, themeQuestionKey } from "../../lib/content";
import { EmotionsMark, ThemeGlyph } from "../Glyphs";

/**
 * "Como você está chegando hoje?": escolher uma palavra leva à leitura certa em
 * um toque. A palavra fica só na tela: não vai para a URL, nem para o servidor,
 * nem para o navegador.
 */
export function Chegada() {
  const [word, setWord] = useState<(typeof FEELING_WORDS)[number] | null>(null);
  const theme = word ? findEmotionTheme(FEELING_THEME[word]) : undefined;

  return (
    <section aria-labelledby="chegada-title" className="stage-paper rounded-tl-[3rem] rounded-br-[3rem] bg-neutral p-6 text-base-content sm:p-9">
      <h2 id="chegada-title" className="stage-display text-3xl sm:text-4xl">Como você está chegando hoje?</h2>
      <div role="group" aria-labelledby="chegada-title" className="mt-6 flex flex-wrap gap-2">
        {FEELING_WORDS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={word === f}
            onClick={() => setWord(word === f ? null : f)}
            className={cn(
              "min-h-11 cursor-pointer rounded-tl-xl rounded-br-xl border-2 border-base-content px-3.5 text-base font-bold transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary",
              word === f ? "bg-base-content text-base-100" : "hover:bg-base-100",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-7 grid min-h-60 items-center gap-6 border-t-2 border-base-content pt-6 sm:grid-cols-[8.5rem_1fr]">
        {theme ? (
          <>
            <ThemeGlyph key={theme.slug} shape={theme.shape} tone={theme.tone} size={136} className="liga-entra hidden sm:block" />
            <div>
              <p className="text-pretty text-xl font-black leading-snug tracking-tight">{theme.highlight}</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                <ButtonLink href={eetHref.emotion(theme.slug)}>Ler sobre isso</ButtonLink>
                <TextLink href={`${eetHref.pause}?pergunta=${themeQuestionKey(theme.slug, 0)}`} variant="action" className="min-h-11">
                  Escrever só para mim
                </TextLink>
              </div>
            </div>
          </>
        ) : (
          <>
            <EmotionsMark size={136} className="hidden sm:block" />
            <p className="text-lg leading-8">Escolha uma palavra e veja um texto curto sobre ela. A sua escolha fica só nesta tela.</p>
          </>
        )}
      </div>
    </section>
  );
}
