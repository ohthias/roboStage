"use client";
import React, { useRef } from "react";
import { X } from "lucide-react";
import { useDialogBehavior } from "@/components/stage/core/dialog-behavior";

interface BottomSheetMobileProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Optional element rendered next to the close button (e.g. an action button). */
  headerRight?: React.ReactNode;
}

const BottomSheetMobile: React.FC<BottomSheetMobileProps> = ({
  open,
  title,
  onClose,
  children,
  headerRight,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(open, onClose, panelRef);

  return (
    <>
      {/* Backdrop: só para o mouse e o toque; no teclado, Esc fecha. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-200 ${
          open
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />
      {/* Sheet */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`fixed bottom-0 left-0 right-0 z-50 flex max-h-[80vh] flex-col rounded-t-2xl border-t border-base-content/10 bg-base-100 shadow-2xl transition-transform duration-250 ease-out ${
          open
            ? "translate-y-0 pointer-events-auto"
            : "translate-y-full pointer-events-none"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        inert={!open}
      >
        <div className="flex items-center justify-center pt-2">
          <div className="w-10 h-1.5 rounded-full bg-base-content/20" />
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-b border-base-content/10 shrink-0">
          <h3 className="text-sm font-bold uppercase tracking-wide">{title}</h3>
          <div className="flex items-center gap-2">
            {headerRight}
            <button
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-40 border-transparent text-base-content/75 hover:bg-base-content/[0.06] hover:text-base-content size-9 rounded-full px-0"
              aria-label="Fechar"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-4">{children}</div>
      </div>
    </>
  );
};

export default BottomSheetMobile;
