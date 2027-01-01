"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { parseSheet, sheetJson } from "../lib/sheet";
import { SLIDE_MODELS } from "../lib/slide-models";
import { LAYOUTS, slidesOf, type Theme } from "../lib/slides";
import { SlideThumb, type SlideView } from "./class/StageSlide";

const viewsOf = (title: string, sheet: string): SlideView[] => slidesOf(title, sheetJson(parseSheet(sheet))).map((s) => ({ title, html: s.html, layout: s.auto }));

export function ThemeSample({ theme, title, className }: { theme: Theme; title: string; className: string }) {
  return <SlideThumb slide={{ title: title || "Título da aula", html: "", layout: "capa", sub: className || undefined }} look={{ theme, big: false }} width={276} className="mt-2 border border-base-content/30" />;
}

/** Como o momento fica no telão, e os modelos que se somam ao texto dele. */
export function MomentSlides({ title, sheet, theme, onSheet }: { title: string; sheet: string; theme: Theme; onSheet: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  const text = useDeferredValue(sheet);
  const slides = useMemo(() => viewsOf(title || "Sem nome", text), [title, text]);
  const models = useMemo(() => (open ? SLIDE_MODELS.map((m) => ({ m, view: viewsOf(m.heading, m.sheet)[0] })) : []), [open]);
  return (
    <div>
      <p className="text-sm font-bold">{slides.length === 1 ? "O slide" : `${slides.length} slides`}</p>
      <ul className="mt-2 flex flex-wrap gap-4">
        {slides.map((s, i) => (
          <li key={i}>
            <SlideThumb slide={s} look={{ theme, big: false }} width={240} className="border border-base-content/30" />
            <span className="mt-1 block text-[13px]">{LAYOUTS[s.layout as keyof typeof LAYOUTS]}</span>
          </li>
        ))}
      </ul>
      <ToolButton className="mt-4" icon={<Plus />} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Fechar os modelos" : "Modelos de slide"}
      </ToolButton>
      {open && (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
          {models.map(({ m, view }) => (
            <li key={m.id}>
              <button
                type="button"
                title={m.hint}
                onClick={() => {
                  onSheet(sheet.trim() ? `${sheet.trimEnd()}\n---\n${m.sheet}` : m.sheet);
                  setOpen(false);
                }}
                className="block text-left hover:underline"
              >
                <SlideThumb slide={view} look={{ theme, big: false }} width={160} className="border border-base-content/30" />
                <span className="mt-1 block text-sm font-semibold">{m.title}</span>
                <span className="block text-[13px]">{m.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
