"use client";

import { useEffect, useRef } from "react";

export type CycleShortcutHandlers = {
  /** Espaço: iniciar ou registrar ciclo bem-sucedido. */
  onPrimary: () => void;
  /** F: registrar falha. */
  onFail: () => void;
  /** P: pausar ou retomar. */
  onTogglePause: () => void;
  /** Ctrl/Cmd + Z: desfazer último registro. */
  onUndo: () => void;
  /** Esc: sair do modo bancada. */
  onEscape?: () => void;
};

const TYPING = "input, textarea, select, [contenteditable=''], [contenteditable='true']";
/** Componentes que já usam Espaço/Enter/letras (botões, abas, menus, sliders…). */
const KEY_CONSUMERS =
  "button, a[href], summary, [role='button'], [role='tab'], [role='radio'], [role='checkbox'], [role='switch'], [role='menuitem'], [role='option'], [role='slider'], [role='spinbutton'], [role='combobox'], [role='listbox']";

/**
 * Atalhos de teclado do Cycle Test. Não captura nada enquanto a pessoa
 * digita, com um diálogo aberto (fora o modo bancada) ou com o foco num
 * componente que usa a mesma tecla (Espaço num botão continua clicando o
 * botão). Ignora repetição de tecla segurada.
 */
export function useCycleShortcuts(enabled: boolean, handlers: CycleShortcutHandlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(TYPING)) return;
      const modal = document.querySelector("[role='dialog'][aria-modal='true']:not([data-cycle-bench])");
      if (modal) return;

      const h = ref.current;
      const key = e.key;

      if (key === "Escape") {
        if (h.onEscape) {
          e.preventDefault();
          h.onEscape();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key.toLowerCase() === "z") {
        e.preventDefault();
        if (!e.repeat) h.onUndo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (target?.closest(KEY_CONSUMERS)) return;

      if (key === " " || e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) h.onPrimary();
      } else if (key === "f" || key === "F") {
        e.preventDefault();
        if (!e.repeat) h.onFail();
      } else if (key === "p" || key === "P") {
        e.preventDefault();
        if (!e.repeat) h.onTogglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
