"use client";

import { memo, useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@robostage/stageui/lib";
import { THEMES, type Layout, type Look } from "../../lib/slides";
import { LessonHtml } from "./LessonHtml";
import { TrackRobot } from "./LessonTrack";

export type SlideView = { title: string; html: string; layout: Layout | "capa"; /** segunda linha da capa */ sub?: string };
/** Cores e controles do visual escolhido, para a moldura e o slide combinarem. */
export const lookProps = (look: Pick<Look, "theme">) => ({ "data-look": look.theme, "data-theme": THEMES[look.theme].dark ? "darkScheme" : "lightScheme" });

const SMALLEST = 0.55;
/** Um slide, do tamanho da caixa em que está. O que não cabe encolhe; se ainda sobrar, rola. */
export function StageSlide({ slide, big = false, beat = null, onChallenge, heading: Heading = "h1" }: { slide: SlideView; big?: boolean; /** itens já mostrados; nulo = todos */ beat?: number | null; onChallenge?: (href: string) => void; heading?: "h1" | "p" }) {
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const inner = el.firstElementChild!.nextElementSibling ?? el.firstElementChild!;
    const fit = () => {
      let k = 1;
      el.style.setProperty("--fit", "1");
      while (k > SMALLEST && (el.scrollHeight > el.clientHeight + 1 || inner.scrollWidth > inner.clientWidth + 1)) {
        k = Math.max(SMALLEST, k - 0.05);
        el.style.setProperty("--fit", k.toFixed(2));
      }
    };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(el);
    // Imagem carrega depois; resposta aberta aumenta o slide.
    el.addEventListener("load", fit, true);
    el.addEventListener("toggle", fit, true);
    return () => {
      o.disconnect();
      el.removeEventListener("load", fit, true);
      el.removeEventListener("toggle", fit, true);
    };
  }, [slide.html, slide.title, slide.layout, big]);

  const before = useRef<number | null>(null);
  useEffect(() => {
    const items = body.current?.querySelectorAll<HTMLElement>(".aula > :is(ul, ol) > li") ?? [];
    items.forEach((li, i) => {
      li.classList.toggle("later", beat !== null && i >= beat);
      li.classList.toggle("arrived", beat !== null && i === beat - 1 && before.current === beat - 1);
    });
    before.current = beat;
  }, [beat, slide.html]);

  const cover = slide.layout === "capa";
  return (
    <div
      ref={box}
      className="slide"
      data-layout={slide.layout}
      data-big={big ? "" : undefined}
      data-asks={slide.title.trim().endsWith("?") ? "title" : undefined}
      data-flow={slide.layout === "colunas" && !slide.html.includes("sb-columns") ? "" : undefined}
    >
      {cover && (
        <span aria-hidden className="slide-cover-line">
          <svg viewBox="0 0 1280 340" preserveAspectRatio="none" className="absolute inset-0 size-full">
            <path d="M0 250 C160 250 180 90 360 90 S600 260 780 240 S1040 60 1280 110" fill="none" stroke="var(--sl-fg)" strokeWidth={16} />
          </svg>
          <TrackRobot className="absolute left-[28.1%] top-[26.5%] w-[9%] -translate-x-1/2 -translate-y-1/2 text-(--sl-muted)" />
        </span>
      )}
      <div className="slide-in">
        <Heading className="slide-title">{slide.title}</Heading>
        {cover ? slide.sub && <p className="mt-[0.6em] text-[1.3em] font-semibold">{slide.sub}</p> : slide.html && (
          <div ref={body} className="contents">
            <LessonHtml html={slide.html} onCheck={noop} onChallenge={onChallenge} className="aula slide-body" />
          </div>
        )}
      </div>
    </div>
  );
}
const noop = () => {};

/** Miniatura: o slide de verdade, em 1280 × 720, reduzido. */
export const SlideThumb = memo(function SlideThumb({ slide, look, width, className }: { slide: SlideView; look: Pick<Look, "theme" | "big">; width: number; className?: string }) {
  return (
    <span aria-hidden inert className={cn("relative block overflow-hidden", className)} style={{ width, height: (width * 9) / 16 }}>
      <span className="look absolute left-0 top-0 block h-[720px] w-[1280px] origin-top-left" {...lookProps(look)} style={{ transform: `scale(${width / 1280})` }}>
        <StageSlide slide={slide} big={look.big} heading="p" />
      </span>
    </span>
  );
}, (a, b) => a.width === b.width && a.className === b.className && a.look.theme === b.look.theme && a.look.big === b.look.big && a.slide.html === b.slide.html && a.slide.title === b.slide.title && a.slide.layout === b.slide.layout && a.slide.sub === b.slide.sub);
