"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const never = () => () => {};

/**
 * Folha que só existe na impressão. Vai direto no `body`, e o resto da página
 * sai do papel: assim ela não herda a altura da tela nem gera páginas em branco.
 */
export function PrintSheet({ id, page = "A4", children }: { id: string; page?: "A4" | "A5"; children: ReactNode }) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  if (!ready) return null;
  return createPortal(
    <div id={id} className="hidden bg-white text-black print:block" aria-hidden>
      <style>{`@media print { @page { size: ${page}; margin: 12mm; } html { color-scheme: light !important; } html, body { background: #fff !important; height: auto !important; } body > *:not(#${id}) { display: none !important; } }`}</style>
      {children}
    </div>,
    document.body,
  );
}
