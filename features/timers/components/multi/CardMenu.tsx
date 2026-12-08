"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MoreVertical } from "lucide-react";

import { cn } from "@/components/stage";

export type CardMenuItem =
  | { label: string; icon?: ReactNode; danger?: boolean; disabled?: boolean; onSelect: () => void }
  | { custom: ReactNode }
  | "divider";

/**
 * Menu de opções do card: botão redondo que abre uma lista.
 * Fecha com Esc, clique fora ou ao escolher; setas navegam (mesmo padrão do ToolMenu).
 */
export function CardMenu({ label, items, className }: { label: string; items: CardMenuItem[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    list.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const move = (dir: 1 | -1) => {
    const btns = [...(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    btns[(i + dir + btns.length) % btns.length]?.focus();
  };

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full text-base-content/60 transition-colors hover:bg-base-content/10 hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary"
      >
        <MoreVertical size={18} />
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              close();
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              move(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              move(-1);
            } else if (e.key === "Tab") {
              setOpen(false);
            }
          }}
          className="absolute right-0 top-full z-40 mt-1 max-h-[70dvh] min-w-60 overflow-y-auto rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm border-2 border-base-content bg-base-100 p-1 stage-shadow-sm"
        >
          {items.map((it, i) =>
            it === "divider" ? (
              <div key={i} role="separator" className="my-1 h-px bg-base-300" />
            ) : "custom" in it ? (
              <div key={i}>{it.custom}</div>
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  close();
                  it.onSelect();
                }}
                className={cn(
                  "flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
                  it.danger ? "text-error hover:bg-error/10 focus-visible:bg-error/10" : "hover:bg-base-content/[0.06] focus-visible:bg-base-content/[0.06]",
                )}
              >
                <span className={cn(!it.danger && "text-base-content/60")}>{it.icon}</span>
                <span className="flex-1">{it.label}</span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
