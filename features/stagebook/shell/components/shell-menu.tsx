"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@robostage/stageui/lib";

/**
 * Menu suspenso do painel (Criar, sino, Mais, troca de espaço).
 *
 * O `.dropdown` do daisyUI abre só porque tem foco: o gatilho era um `<div>`, o
 * leitor de tela não sabia se estava aberto e o Esc soltava o foco no começo da
 * página. Aqui o gatilho é um botão com `aria-expanded`, e o foco volta para
 * ele ao fechar. Do daisyUI ficam só as classes de posição. O conteúdo só existe
 * com o menu aberto; as setas dentro dele são do `KeyboardNav`.
 */
export function ShellMenu({
  label,
  title,
  tip,
  trigger,
  triggerClassName,
  className,
  panelClassName,
  children,
}: {
  /** Nome do botão para o leitor de tela. */
  label: string;
  title?: string;
  /** Texto do tooltip da barra recolhida (ver SidebarTooltips). */
  tip?: string;
  trigger: ReactNode;
  triggerClassName?: string;
  className?: string;
  panelClassName?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const buttonId = `${id}-botao`;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const close = () => {
    if (document.getElementById(id)?.contains(document.activeElement)) document.getElementById(buttonId)?.focus({ preventScroll: true });
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      // Sem isto o mesmo Esc fecharia também o menu lateral do celular.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowDown" && (e.target as HTMLElement).id === buttonId) {
      e.preventDefault();
      setOpen(true);
      requestAnimationFrame(() => document.getElementById(id)?.querySelector<HTMLElement>("a[href],button:not([disabled])")?.focus());
    }
  };

  return (
    <div
      ref={root}
      className={cn("dropdown", open && "dropdown-open", className)}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (next && !root.current?.contains(next)) setOpen(false);
      }}
    >
      <button
        id={buttonId}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title={title}
        data-tip={tip}
        onClick={() => setOpen((o) => !o)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div id={id} className={cn("dropdown-content z-50", panelClassName)}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
