"use client";

import { useRef, type ReactNode } from "react";
import { useDialogBehavior } from "@/components/stage/core/dialog-behavior";

/**
 * Modal do daisyUI (`modal-box` dentro) com o comportamento da Stage UI: Esc
 * fecha, o Tab fica preso dentro e o foco volta para quem abriu.
 * Substitui o `<dialog open>`, que não é modal: o teclado passeava pela
 * ferramenta atrás dele.
 */
export function InlineDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogBehavior(true, onClose, ref);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className="modal modal-open">
      {children}
      <button type="button" tabIndex={-1} aria-hidden="true" className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
