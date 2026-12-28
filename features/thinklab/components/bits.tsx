"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@robostage/stageui/lib";
import { IconButton } from "@robostage/stageui/tool/Tool";
import type { Item, Tone } from "../types";
import { useDrawTheme } from "../hooks/useDrawTheme";
import { boardSvg } from "../lib/render";
import { NAMED_TONES, isNamedTone, toneColors } from "../lib/tones";

/** Peças pequenas que o editor repete. */

/** `ToolMenu` sem a setinha, do tamanho de um botão de ícone. */
export const ICON_MENU = "[&>button>svg:last-child]:hidden [&>button]:size-8 [&>button]:border-transparent [&>button]:px-0";

/** `Segmented` na largura toda, com as opções do mesmo tamanho. */
export const WIDE = "w-full [&>button]:flex-1 [&>button]:justify-center";

export const BarDivider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-base-300" />;

/** Botão que abre uma caixinha com controles. Fecha com Esc ou clique fora. */
export function Pop({ label, icon, children, className, up }: { label: string; icon: ReactNode; children: ReactNode | ((close: () => void) => ReactNode); className?: string; up?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);
  const close = () => setOpen(false);
  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        close();
        e.currentTarget.querySelector("button")?.focus();
      }}
    >
      <IconButton label={label} icon={icon} active={open} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)} />
      {open && (
        <div id={id} role="group" aria-label={label} className={cn("absolute left-1/2 z-40 w-max max-w-[min(20rem,calc(100vw-1rem))] -translate-x-1/2 rounded-lg border border-base-300 bg-base-100 p-2 shadow-lg", up ? "bottom-full mb-2" : "top-full mt-2", className)}>
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}

export function Swatch({ tone, className }: { tone: Tone; className?: string }) {
  const c = toneColors(tone, useDrawTheme());
  return <span aria-hidden className={cn("block size-4 rounded-full border border-base-content/15", className)} style={{ background: c.solid }} />;
}

/** As sete cores da Stage UI e a cor da equipe. */
export function TonePicker({ value, onChange, label = "Cor" }: { value: Tone | null; onChange: (t: Tone) => void; label?: string }) {
  const custom = value && !isNamedTone(value) ? value : null;
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      {NAMED_TONES.map((t) => (
        <button key={t.id} type="button" title={t.label} aria-label={t.label} aria-pressed={value === t.id} onClick={() => onChange(t.id)} className={cn("grid size-7 place-items-center rounded-full outline-offset-1 focus-visible:outline-2 focus-visible:outline-primary", value === t.id ? "ring-2 ring-base-content" : "hover:bg-base-content/[0.06]")}>
          <Swatch tone={t.id} className="size-5" />
        </button>
      ))}
      <label title="Cor da equipe" className={cn("relative grid size-7 cursor-pointer place-items-center rounded-full focus-within:outline-2 focus-within:outline-primary", custom ? "ring-2 ring-base-content" : "hover:bg-base-content/[0.06]")}>
        <span aria-hidden className="grid size-5 place-items-center rounded-full border border-dashed border-base-content/50 text-[13px] leading-none" style={custom ? { background: custom } : undefined}>
          {custom ? "" : "+"}
        </span>
        <input type="color" aria-label="Cor da equipe" value={custom ?? "#7a3fa0"} onChange={(e) => onChange(e.target.value as Tone)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

/** Miniatura de alguns itens, no tema atual. `crop`: desenho alto mostra só o começo, em tamanho que se lê. */
export function Mini({ items, className, padding = 6, crop }: { items: Item[]; className?: string; padding?: number; crop?: boolean }) {
  const theme = useDrawTheme();
  const drawn = boardSvg({ look: "stage", items }, { theme, background: "transparent", padding });
  const svg = crop && drawn.height > drawn.width * 0.8 ? drawn.svg.replace(/viewBox="(\S+) (\S+) (\S+) \S+"/, `viewBox="$1 $2 $3 ${Math.round(drawn.width * 0.62)}"`) : drawn.svg;
  return <span aria-hidden className={cn("block [&>svg]:size-full", className)} dangerouslySetInnerHTML={{ __html: svg }} />;
}
