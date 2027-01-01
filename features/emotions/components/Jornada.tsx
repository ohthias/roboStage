"use client";

import { useRef } from "react";
import { cn } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { useParte } from "@/features/institutional/components/site/useParte";
import { EMOTION_THEMES, eetHref, themeQuestionKey } from "../lib/content";
import { ThemeGlyph } from "./Glyphs";

/**
 * Os seis temas. No desktop a forma fica parada ao lado e muda com a leitura: o
 * aperto da pressão, a quebra da frustração, a trama da convivência. No celular
 * cada tema traz a própria forma.
 */
export function Jornada({ level = 3 }: { level?: 2 | 3 }) {
  const list = useRef<HTMLOListElement>(null);
  const on = useParte(list);
  const H = `h${level}` as "h2" | "h3";

  return (
    <div className="grid gap-x-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div aria-hidden className="hidden lg:block">
        <div className="sticky top-36 grid h-[calc(100svh-12rem)] max-h-[34rem] place-items-center rounded-tl-[4rem] rounded-br-[4rem] bg-neutral text-base-content">
          {EMOTION_THEMES.map((t, i) => (
            <ThemeGlyph
              key={t.slug}
              shape={t.shape}
              tone={t.tone}
              size={360}
              className={cn("col-start-1 row-start-1 max-w-[78%] transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none", on === i ? "opacity-100" : i < on ? "-rotate-30 scale-75 opacity-0" : "rotate-30 scale-125 opacity-0")}
            />
          ))}
        </div>
      </div>
      <ol ref={list}>
        {EMOTION_THEMES.map((t, i) => (
          <li key={t.slug} data-parte={i} className="flex flex-col justify-center border-t-2 border-base-content/25 py-12 first:border-t-0 first:pt-0 lg:min-h-[56vh] lg:first:pt-12">
            <ThemeGlyph shape={t.shape} tone={t.tone} size={104} className="mb-6 lg:hidden" />
            <H className="stage-display text-balance text-4xl sm:text-5xl">{t.title}</H>
            <p className="mt-4 max-w-xl text-lg leading-8">{t.summary}</p>
            <p className="mt-4 max-w-xl text-xl font-black leading-snug tracking-tight">{t.questions[0]}</p>
            <div className="mt-5 flex flex-wrap gap-x-7">
              <TextLink href={eetHref.emotion(t.slug)} variant="action" className="min-h-11" aria-label={`Ler o texto: ${t.title}`}>Ler o texto</TextLink>
              <TextLink href={`${eetHref.pause}?pergunta=${themeQuestionKey(t.slug, 0)}`} variant="action" className="min-h-11" aria-label={`Responder só para mim: ${t.questions[0]}`}>
                Responder só para mim
              </TextLink>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
