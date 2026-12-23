"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useDialogBehavior } from "@/components/stage/core/dialog-behavior";
import { DESKTOP_QUERY, SIDEBAR_ID, drawerInput, setDrawer, subscribeDrawer } from "../lib/drawer";

const isOpen = () => !!drawerInput()?.checked;
const isMobileOpen = () => isOpen() && !window.matchMedia(DESKTOP_QUERY).matches;
const closeDrawer = () => setDrawer(false);

/**
 * Botão que abre, fecha ou recolhe o menu lateral. É um <button> (e não o
 * <label> do daisyUI) para o Tab chegar nele, Enter e Espaço funcionarem e o
 * leitor de tela saber se o menu está aberto.
 */
export function SidebarToggle({
  label,
  className,
  children,
  ...rest
}: {
  label: string;
  className?: string;
  children: ReactNode;
  "data-tip"?: string;
}) {
  const open = useSyncExternalStore(subscribeDrawer, isOpen, () => false);
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={open}
      aria-controls={SIDEBAR_ID}
      onClick={() => setDrawer(!isOpen())}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
}

/** No celular o menu aberto se comporta como modal: foco preso e Esc fecha. */
export function MobileDrawerKeyboard() {
  const open = useSyncExternalStore(subscribeDrawer, isMobileOpen, () => false);
  const sidebar = useRef<HTMLElement | null>(null);
  useEffect(() => {
    sidebar.current = document.getElementById(SIDEBAR_ID);
  }, []);
  useDialogBehavior(open, closeDrawer, sidebar);
  return null;
}
