"use client";

import { useEffect } from "react";
import { nextIndex, type Orientation } from "./keyboard";

/* ------------------------------------------------------------------ */
/*  KeyboardNav — um ouvinte só, no layout raiz, para o que os papéis  */
/*  ARIA prometem e o navegador não faz sozinho:                       */
/*                                                                     */
/*  · role="tablist" / "radiogroup" / "menu" (feitos com <button>):    */
/*    setas, Home e End levam o foco; Enter ou Espaço escolhem. As     */
/*    setas não escolhem de propósito: em várias telas a escolha salva */
/*    no servidor ou troca de página.                                  */
/*  · .dropdown do daisyUI: seta para baixo entra na lista, setas      */
/*    andam por ela e Esc fecha.                                       */
/*                                                                     */
/*  Quem já trata a tecla (preventDefault) continua mandando.          */
/* ------------------------------------------------------------------ */

const GROUPS: { item: string; group: string; orientation: Orientation }[] = [
  { item: '[role="tab"]', group: '[role="tablist"]', orientation: "horizontal" },
  { item: '[role="radio"]', group: '[role="radiogroup"]', orientation: "both" },
  {
    item: '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]',
    group: '[role="menu"]',
    orientation: "vertical",
  },
];

const LINKS = "a[href],button:not([disabled]),[tabindex]:not([tabindex='-1'])";

const isVisible = (el: Element) => el.getClientRects().length > 0;
const isEnabled = (el: Element) => !el.matches(":disabled,[aria-disabled='true']");
/** Campos em que as setas já têm função própria. */
const usesArrows = (el: Element) => el.matches("input,textarea,select,[contenteditable='true'],[contenteditable='true'] *");

function moveInGroup(e: KeyboardEvent, target: HTMLElement): boolean {
  for (const { item, group: groupSel, orientation } of GROUPS) {
    if (!target.matches(item)) continue;
    const group = target.closest<HTMLElement>(groupSel);
    if (!group) return false;
    const items = [...group.querySelectorAll<HTMLElement>(item)].filter(
      (el) => el.closest(groupSel) === group && isEnabled(el) && isVisible(el),
    );
    const vertical = group.getAttribute("aria-orientation") === "vertical";
    const next = nextIndex(e.key, items.indexOf(target), items.length, vertical ? "vertical" : orientation);
    if (next === null) return false;
    items[next].focus();
    return true;
  }
  return false;
}

function moveInDropdown(e: KeyboardEvent, target: HTMLElement): boolean {
  const dropdown = target.closest<HTMLElement>(".dropdown");
  if (!dropdown) return false;
  const details = dropdown instanceof HTMLDetailsElement ? dropdown : null;
  const list = dropdown.querySelector<HTMLElement>(".dropdown-content");
  if (!list || !isVisible(list)) return false;

  if (e.key === "Escape") {
    if (details) {
      details.open = false;
      details.querySelector<HTMLElement>("summary")?.focus();
    } else {
      // O dropdown do daisyUI abre com :focus-within; sem foco, ele fecha. O
      // navegador lembra a posição, então o próximo Tab segue daqui.
      target.blur();
    }
    return true;
  }

  const inside = list.contains(target);
  if (!inside && e.key !== "ArrowDown") return false;
  const items = [...list.querySelectorAll<HTMLElement>(LINKS)].filter(isVisible);
  const next = nextIndex(e.key, inside ? items.indexOf(target) : -1, items.length, "vertical");
  if (next === null) return false;
  items[next].focus();
  return true;
}

export function KeyboardNav() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (e.key !== "Escape" && usesArrows(target)) return;
      if (moveInGroup(e, target) || moveInDropdown(e, target)) {
        e.preventDefault();
        // Os modais escutam na window: o Esc que fechou o menu não pode
        // fechar também o modal em volta.
        e.stopPropagation();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
