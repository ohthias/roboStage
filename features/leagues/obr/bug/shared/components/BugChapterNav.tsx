"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ListOrdered } from "lucide-react";
import { cn } from "@/components/stage/lib";

import type { BugChapter } from "../lib/types";
export type { BugChapter };

function useActiveChapter(chapters: readonly BugChapter[]) {
  const [active, setActive] = useState<string>(chapters[0]?.id ?? "");
  useEffect(() => {
    const els = chapters.map((c) => document.getElementById(c.id)).filter((el): el is HTMLElement => !!el);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, number>();
    const order: string[] = chapters.map((c) => c.id);
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        });
        // o capítulo mais abaixo entre os que estão na faixa de leitura
        const ids = [...visible.keys()].sort((a, b) => order.indexOf(a) - order.indexOf(b));
        if (ids.length) setActive(ids[ids.length - 1]);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [chapters]);
  return active;
}

function focusTarget(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const heading = el.querySelector<HTMLElement>("h2, h3") ?? el;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

function Links({ chapters, active, onPick }: { chapters: readonly BugChapter[]; active: string; onPick?: () => void }) {
  return (
    <ul className="space-y-0.5 text-sm">
      {chapters.map((c) => {
        const on = c.id === active;
        const sub = c.depth === 2;
        return (
          <li key={c.id}>
            <a
              href={`#${c.id}`}
              aria-current={on ? "location" : undefined}
              onClick={() => {
                onPick?.();
                // depois do salto nativo, leva o foco ao título (leitores de tela e teclado)
                setTimeout(() => focusTarget(c.id), 0);
              }}
              className={cn(
                "flex items-baseline gap-2 rounded-tl-md rounded-br-md border-l-2 py-1.5 pr-2 transition-colors",
                sub ? "pl-7 text-[13px]" : "pl-3",
                on ? "border-primary bg-primary/10 font-semibold text-primary" : "border-transparent text-base-content/70 hover:border-base-content/30 hover:text-base-content",
              )}
            >
              {!sub && <span className="font-mono text-[10px] text-base-content/45">{c.n}</span>}
              <span>{c.label}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Índice lateral (desktop) e recolhível (mobile) com o capítulo ativo e o progresso de leitura. */
export function BugChapterNav({ chapters, variant, title = "Jornada .BUG" }: { chapters: readonly BugChapter[]; variant: "sidebar" | "mobile"; title?: string }) {
  const active = useActiveChapter(chapters);
  const [open, setOpen] = useState(false);
  const current = chapters.find((c) => c.id === active) ?? chapters[0];
  const top = chapters.filter((c) => c.depth !== 2);
  const idx = Math.max(0, top.findIndex((c) => c.id === active || c.n === current?.n));
  const pct = top.length ? Math.round(((idx + 1) / top.length) * 100) : 0;

  if (variant === "sidebar") {
    return (
      <nav aria-label="Capítulos da jornada" className="stage-paper rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4">
        <p className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-base-content/50">
          <ListOrdered size={12} aria-hidden /> {title}
        </p>
        <div className="mb-3 h-1 overflow-hidden rounded-full bg-base-200" aria-hidden>
          <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
        <Links chapters={chapters} active={active} />
      </nav>
    );
  }

  return (
    <nav aria-label="Capítulos da jornada" className="sticky top-(--stage-nav-h) z-30 -mx-6 border-b border-base-300 bg-base-100/95 px-6 backdrop-blur lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="bug-mobile-index"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-semibold"
      >
        <span className="min-w-0 truncate">
          <span className="font-mono text-[10px] text-base-content/50">{current?.n} · </span>
          {current?.label}
        </span>
        <ChevronDown size={16} className={cn("shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div id="bug-mobile-index" hidden={!open} className="max-h-[60vh] overflow-y-auto pb-3">
        <Links chapters={chapters} active={active} onPick={() => setOpen(false)} />
      </div>
    </nav>
  );
}
