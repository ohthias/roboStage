"use client";

import { useEffect, useRef, useState } from "react";

/** Abre/fecha um popover; fecha ao clicar fora ou apertar Esc. */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Os modais escutam na window: o Esc do popover não fecha o modal em volta.
      e.stopPropagation();
      setOpen(false);
      if (ref.current?.contains(document.activeElement)) {
        ref.current.querySelector<HTMLElement>("button,[tabindex]")?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, ref };
}
