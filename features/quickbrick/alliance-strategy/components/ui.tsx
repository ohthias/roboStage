"use client";

import { useId, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, X } from "lucide-react";
import { IconButton, cn, useDialogBehavior } from "@/components/stage";

/** Contador compacto (− n +) para metas. */
export function NumberStepper({ label, value, onChange, max = 20, hint }: { label: string; value: number; onChange: (v: number) => void; max?: number; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <span className="min-w-0 text-[12px] text-base-content/70" title={hint}>
        {label}
        {hint && <span className="ml-1 font-mono text-[10px] text-base-content/40">{hint}</span>}
      </span>
      <div className="flex shrink-0 items-center gap-0.5">
        <IconButton size="xs" variant="outline" label={`Menos ${label}`} icon={<Minus />} onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0} />
        <span className="w-7 text-center font-mono text-[13px] font-bold tabular-nums" aria-live="polite">
          {value}
        </span>
        <IconButton size="xs" variant="outline" label={`Mais ${label}`} icon={<Plus />} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} />
      </div>
    </div>
  );
}

/** Painel que sobe de baixo no celular e no tablet. */
export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useDialogBehavior(open, onClose, ref);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[65] bg-black/35 lg:hidden" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            className="absolute inset-x-0 bottom-0 flex max-h-[78dvh] flex-col rounded-t-2xl border-t border-base-300 bg-base-100 shadow-2xl outline-none"
          >
            <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-base-300" aria-hidden />
            <header className="flex items-center justify-between gap-2 px-4 pb-2 pt-1">
              <h2 id={titleId} className="text-[15px] font-bold">
                {title}
              </h2>
              <IconButton size="sm" label="Fechar" icon={<X />} onClick={onClose} />
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Swatches({ value, onChange, colors, label }: { value: string; onChange: (c: string) => void; colors: readonly string[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c.toLowerCase()}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn(
            "size-6 rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:scale-110",
            value.toLowerCase() === c.toLowerCase() ? "border-base-content" : "border-base-100 ring-1 ring-base-300",
          )}
          style={{ background: c }}
        />
      ))}
      <label className="relative size-6 cursor-pointer overflow-hidden rounded-full border border-dashed border-base-content/40" title="Outra cor">
        <span className="sr-only">Outra cor</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
    </div>
  );
}
