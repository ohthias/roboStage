"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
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

/** Setas, Home e End andam pelos botões de uma barra, como `role="toolbar"` promete. O Tab segue normal. */
export function toolbarKeys(e: KeyboardEvent<HTMLElement>) {
  const at = e.target as HTMLElement;
  // Dentro de uma caixinha, de um menu ou de um campo, as setas são deles.
  if (e.ctrlKey || e.metaKey || e.altKey || at.closest("[data-pop],[role=menu],[role=radiogroup],input,textarea")) return;
  const step = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
  if (!step && e.key !== "Home" && e.key !== "End") return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter((b) => !b.closest("[data-pop],[role=menu]") && b.offsetParent);
  const i = all.indexOf(at);
  if (i < 0) return;
  e.preventDefault();
  e.stopPropagation();
  all[e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + step + all.length) % all.length].focus();
}

/** Botão que abre uma caixinha com controles. Fecha com Esc, clique fora ou quando o foco sai. */
export function Pop({ label, icon, children, className, up }: { label: string; icon: ReactNode; children: ReactNode | ((close: () => void) => ReactNode); className?: string; up?: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);
  // Presa à janela, e não ao botão: no celular ela sairia pela borda ou seria cortada pela barra que rola.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const [b, r] = [box.current, root.current?.getBoundingClientRect()];
      if (!b || !r) return;
      const left = Math.max(8, Math.min(window.innerWidth - b.offsetWidth - 8, r.left + r.width / 2 - b.offsetWidth / 2));
      b.style.left = `${left}px`;
      if (up) b.style.bottom = `${window.innerHeight - r.top + 8}px`;
      else b.style.top = `${r.bottom + 8}px`;
      b.style.maxHeight = `${Math.max(120, (up ? r.top : window.innerHeight - r.bottom) - 16)}px`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, up]);
  // Fechou com o foco lá dentro (Esc ou escolha): ele volta para o botão, a menos que alguém já o tenha levado.
  useEffect(() => {
    if (!open) return;
    const trigger = root.current?.querySelector("button");
    return () => void requestAnimationFrame(() => document.activeElement === document.body && trigger?.focus());
  }, [open]);
  const close = () => setOpen(false);
  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        close();
      }}
    >
      <IconButton label={label} icon={icon} active={open} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)} />
      {open && (
        <div ref={box} id={id} role="group" aria-label={label} data-pop="" style={{ ["--from" as string]: up ? "6px" : "-6px", ["--grow" as string]: 0.98 }} className={cn("thinklab-in fixed z-40 w-max max-w-[min(20rem,calc(100vw-1rem))] overflow-auto rounded-lg border border-base-300 bg-base-100 p-2 shadow-lg", className)}>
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
