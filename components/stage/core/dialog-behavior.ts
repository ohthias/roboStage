"use client";

import { useEffect, useRef, type RefObject } from "react";

/* ------------------------------------------------------------------ */
/*  Comportamento de modal: foco preso, Esc, rolagem travada e foco    */
/*  de volta em quem abriu. Usado por todos os modais da Stage UI.     */
/* ------------------------------------------------------------------ */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "audio[controls]",
  "video[controls]",
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function focusables(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && el.getClientRects().length > 0,
  );
}

/* Últimos elementos focados. Um `autoFocus` dentro do modal rouba o foco antes
   do efeito rodar, e um item de menu some ao abrir o modal: nos dois casos o
   `document.activeElement` já não diz quem abriu. */
const recent: HTMLElement[] = [];
if (typeof document !== "undefined") {
  document.addEventListener(
    "focusin",
    (e) => {
      if (!(e.target instanceof HTMLElement)) return;
      recent.unshift(e.target);
      recent.length = Math.min(recent.length, 12);
    },
    true,
  );
}

/* Modais abertos, do mais antigo ao mais novo: só o de cima ouve o teclado. */
const stack: symbol[] = [];

export type DialogBehaviorOptions = {
  /** false: Esc não fecha (ex.: um popover interno está usando a tecla). */
  closeOnEscape?: boolean;
};

/** Trava a rolagem da página, prende o Tab no painel e devolve o foco ao fechar. */
export function useDialogBehavior(
  open: boolean,
  onClose: () => void,
  panelRef: RefObject<HTMLElement | null>,
  { closeOnEscape = true }: DialogBehaviorOptions = {},
) {
  const live = useRef({ onClose, closeOnEscape });
  useEffect(() => {
    live.current = { onClose, closeOnEscape };
  });

  useEffect(() => {
    if (!open) return;
    const id = Symbol("dialog");
    stack.push(id);

    const inPanel = (el: Element | null) => !!el && !!panelRef.current?.contains(el);
    const active = document.activeElement as HTMLElement | null;
    const opener =
      active && active !== document.body && !inPanel(active)
        ? active
        : (recent.find((el) => el.isConnected && !inPanel(el)) ?? null);

    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Painéis que entram com transição de `visibility` só aceitam foco depois
    // de alguns quadros, por isso a segunda e a terceira tentativas.
    const focusIn = () => {
      const panel = panelRef.current;
      if (!panel || stack.at(-1) !== id || inPanel(document.activeElement)) return;
      const first = panel.querySelector<HTMLElement>("[data-autofocus]") ?? focusables(panel)[0];
      (first ?? panel).focus({ preventScroll: true });
    };
    const timers = [30, 160, 360].map((ms) => setTimeout(focusIn, ms));

    const onKey = (e: KeyboardEvent) => {
      const panel = panelRef.current;
      if (stack.at(-1) !== id || !panel || e.defaultPrevented) return;
      // Popover em portal ou <dialog> nativo aberto por cima: a tecla é dele.
      const other = e.target instanceof Element ? e.target.closest('[role="dialog"],dialog') : null;
      if (other && !panel.contains(other) && !other.contains(panel)) return;

      if (e.key === "Escape") {
        if (live.current.closeOnEscape) live.current.onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const els = focusables(panel);
      const current = document.activeElement;
      if (!els.length) {
        e.preventDefault();
        panel.focus();
      } else if (!panel.contains(current)) {
        e.preventDefault();
        els[e.shiftKey ? els.length - 1 : 0].focus();
      } else if (e.shiftKey && (current === els[0] || current === panel)) {
        e.preventDefault();
        els[els.length - 1].focus();
      } else if (!e.shiftKey && current === els[els.length - 1]) {
        e.preventDefault();
        els[0].focus();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
      document.body.style.overflow = overflow;
      // Não rouba o foco se a ação do modal já o levou para outro lugar.
      const now = document.activeElement;
      if (opener?.isConnected && (!now || now === document.body || inPanel(now))) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open, panelRef]);
}
