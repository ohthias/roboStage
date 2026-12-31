"use client";

import Link from "next/link";
import { useState } from "react";
import { Printer } from "lucide-react";
import { Segmented, ToolButton } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolCheckbox, ToolSelectBox, toolButton } from "@/components/kit";
import type { Presentation } from "../../lib/lessons.server";
import { LAYOUTS, layoutOf, slideKey, THEMES, type Layout, type Look, type Pos, type Slide, type Theme } from "../../lib/slides";
import { lookProps, SlideThumb, StageSlide, type SlideView } from "./StageSlide";

/** A parte com os slides que o telão mostra: a capa, se houver, é o primeiro da primeira parte. */
export type StagePart = { title: string; minutes: number | null; slides: (Slide & { cover?: true })[] };
const COVER: Slide & { cover: true } = { html: "", auto: "titulo", options: [], items: 0, cover: true };
export const partsOf = (lesson: Presentation, look: Look): StagePart[] => lesson.sections.map((s, i) => (i === 0 && look.cover ? { ...s, slides: [COVER, ...s.slides] } : s));
/** A página do conteúdo, sem contar a capa: é ela que guarda o desenho escolhido. */
export const pageOf = (step: number, page: number, look: Look) => (step === 0 && look.cover ? page - 1 : page);

export function viewOf(lesson: Presentation, parts: StagePart[], look: Look, step: number, page: number): SlideView {
  const s = parts[step].slides[page];
  if (s.cover) return { title: lesson.title || "Aula", html: "", layout: "capa", sub: lesson.className ?? undefined };
  return { title: parts[step].title, html: s.html, layout: layoutOf(look, parts[step].title, pageOf(step, page, look), s) };
}

export function LookPanel({ look, slide, slideId, onChange, saved }: { look: Look; slide: Slide & { cover?: true }; slideId: string; onChange: (l: Look) => void; saved: boolean }) {
  const sample: SlideView = { title: "Título", html: "<p>Aa</p><p>O texto da aula</p>", layout: "numero" };
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-sm font-bold">Visual</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {(Object.keys(THEMES) as Theme[]).map((t) => (
            <label key={t} title={THEMES[t].hint} className="cursor-pointer text-sm font-semibold">
              <input type="radio" name="visual" value={t} checked={look.theme === t} onChange={() => onChange({ ...look, theme: t })} className="peer sr-only" />
              <SlideThumb slide={sample} look={{ theme: t, big: false }} width={158} className="border border-base-content/30 peer-checked:outline-3 peer-checked:outline-primary peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-base-content" />
              <span className="mt-1 block">{THEMES[t].label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {!slide.cover && slide.options.length > 1 && (
        <label className="block text-sm font-bold">
          Desenho deste slide
          <ToolSelectBox
            className="mt-1.5 w-full font-normal"
            value={look.layouts[slideId] && slide.options.includes(look.layouts[slideId]) ? look.layouts[slideId] : ""}
            onChange={(e) => {
              const { [slideId]: _old, ...layouts } = look.layouts;
              onChange({ ...look, layouts: e.target.value ? { ...layouts, [slideId]: e.target.value as Layout } : layouts });
            }}
          >
            <option value="">Automático ({LAYOUTS[slide.auto].toLowerCase()})</option>
            {slide.options.map((l) => <option key={l} value={l}>{LAYOUTS[l]}</option>)}
          </ToolSelectBox>
        </label>
      )}
      <div>
        <p className="mb-1.5 text-sm font-bold">Letra</p>
        <Segmented label="Letra" value={look.big ? "grande" : "normal"} onChange={(v) => onChange({ ...look, big: v === "grande" })} options={[{ value: "normal", label: "Normal" }, { value: "grande", label: "Maior" }]} />
      </div>
      <div className="space-y-3 text-sm">
        <label className="flex items-start gap-2.5">
          <ToolCheckbox className="mt-0.5" checked={look.reveal} onChange={(e) => onChange({ ...look, reveal: e.target.checked })} />
          <span><strong className="block">Mostrar um item por vez</strong>Cada avanço traz o próximo item da lista.</span>
        </label>
        <label className="flex items-start gap-2.5">
          <ToolCheckbox className="mt-0.5" checked={look.cover} onChange={(e) => onChange({ ...look, cover: e.target.checked })} />
          <span><strong className="block">Começar com a capa</strong>Título da aula e turma.</span>
        </label>
      </div>
      <p className="border-t border-base-300 pt-4 text-sm">{saved ? "Fica guardado nesta aula." : "Vale só nesta tela. Técnico e mentor podem guardar."}</p>
    </div>
  );
}

/** Todos os slides de uma vez, por parte. Tocar em um vai para ele. */
export function SlideGrid({ lesson, parts, look, at, onPick }: { lesson: Presentation; parts: StagePart[]; look: Look; at: Pos; onPick: (step: number, page: number) => void }) {
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-base-100 px-4 py-6 text-base-content sm:px-8" role="region" aria-label="Todos os slides">
      <div className="mx-auto max-w-7xl space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-black tracking-tight">{parts.reduce((n, p) => n + p.slides.length, 0)} slides</h2>
          <Link href={`/apresentar/${lesson.id}?visao=slides`} target="_blank" className={toolButton({ size: "md" })}>
            <Printer /> Imprimir ou salvar em PDF
          </Link>
        </div>
        {parts.map((p, step) => (
          <section key={step} aria-label={p.title}>
            <h3 className="border-b border-base-300 pb-1.5 font-bold">
              {step + 1}. {p.title}
              {p.minutes && <span className="font-normal">, {p.minutes} min</span>}
            </h3>
            <ul className="mt-3 flex flex-wrap gap-4">
              {p.slides.map((s, page) => {
                const here = at.step === step && at.page === page;
                return (
                  <li key={page}>
                    <button type="button" aria-current={here ? "true" : undefined} aria-label={`${s.cover ? "Capa" : `${p.title}, slide ${page + 1}`}`} onClick={() => onPick(step, page)} className={cn("block border border-base-content/30 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-base-content", here && "outline-4 outline-primary")}>
                      <SlideThumb slide={viewOf(lesson, parts, look, step, page)} look={look} width={256} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Um slide por folha, para imprimir ou salvar em PDF. */
export function SlideSheet({ lesson }: { lesson: Presentation }) {
  const [saver, setSaver] = useState(true);
  const [answers, setAnswers] = useState(false);
  const hasAnswers = lesson.sections.some((s) => s.slides.some((x) => x.html.includes("<details>")));
  const look: Look = saver ? { ...lesson.look, theme: "claro" } : lesson.look;
  const parts = partsOf(lesson, look);
  const open = (v: SlideView): SlideView => (answers ? { ...v, html: v.html.replaceAll("<details>", "<details open>") } : v);
  return (
    <main id="conteudo" className="min-h-dvh bg-base-300 px-4 py-6 print:bg-white print:p-0">
      <style>{`@page { size: 1280px 720px; margin: 0; } @media print { html, body { background: #fff !important; } a[href="#conteudo"] { display: none !important; } }`}</style>
      <div className="mx-auto mb-6 flex max-w-[1280px] flex-wrap items-center justify-between gap-4 print:hidden">
        <h1 className="text-2xl font-black">{lesson.title || "Aula"}</h1>
        <div className="flex flex-wrap items-center gap-4">
          {lesson.look.theme !== "claro" && (
            <label className="flex items-center gap-2 text-sm font-semibold">
              <ToolCheckbox checked={saver} onChange={(e) => setSaver(e.target.checked)} />
              Fundo branco, para gastar menos tinta
            </label>
          )}
          {hasAnswers && (
            <label className="flex items-center gap-2 text-sm font-semibold">
              <ToolCheckbox checked={answers} onChange={(e) => setAnswers(e.target.checked)} />
              Com as respostas
            </label>
          )}
          <ToolButton variant="primary" size="md" icon={<Printer />} onClick={() => window.print()}>
            Imprimir ou salvar em PDF
          </ToolButton>
        </div>
      </div>
      <div className="space-y-5 overflow-x-auto print:space-y-0 print:overflow-visible">
        {parts.flatMap((p, step) =>
          p.slides.map((s, page) => (
            <div key={`${step}-${page}`} className="look mx-auto h-[720px] w-[1280px] break-inside-avoid not-last:break-after-page overflow-hidden" {...lookProps(look)}>
              <StageSlide key={String(answers)} slide={open(viewOf(lesson, parts, look, step, page))} big={look.big} heading="p" />
            </div>
          )),
        )}
      </div>
    </main>
  );
}
export { slideKey };
