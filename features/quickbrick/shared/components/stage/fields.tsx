"use client";

import { useState } from "react";

/** campo numérico que aceita digitação livre e só aplica valores válidos */
export function NumField({
  label,
  value,
  onChange,
  onFocus,
  unit,
  step = 1,
  min,
  max,
  className = "",
  digits = 0,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onFocus?: () => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  className?: string;
  digits?: number;
}) {
  const fmt = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 10 ** digits) / 10 ** digits) : "");
  // texto livre só enquanto o campo está em edição; fora disso mostra o valor
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? fmt(value);
  return (
    <label className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      <span className="truncate text-[10px] font-medium uppercase tracking-wide opacity-60">{label}</span>
      <span className="input input-xs flex w-full items-center gap-1 px-1.5">
        <input
          type="number"
          className="w-full min-w-0 grow"
          value={text}
          step={step}
          min={min}
          max={max}
          aria-label={label}
          onFocus={() => {
            setDraft(fmt(value));
            onFocus?.();
          }}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            setDraft(e.target.value);
            const v = parseFloat(e.target.value.replace(",", "."));
            if (Number.isFinite(v)) onChange(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, v)));
          }}
        />
        {unit && <span className="shrink-0 text-[10px] opacity-50">{unit}</span>}
      </span>
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  onFocus,
  multiline = false,
  rows = 3,
  placeholder,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onFocus?: () => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-0.5 ${className}`}>
      <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">{label}</span>
      {multiline ? (
        <textarea className="textarea textarea-xs w-full" rows={rows} value={value} placeholder={placeholder} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      ) : (
        <input className="input input-xs w-full" value={value} placeholder={placeholder} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      )}
    </label>
  );
}

export function ColorField({ label, value, onChange, onFocus }: { label: string; value: string; onChange: (v: string) => void; onFocus?: () => void }) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[10px] font-medium uppercase tracking-wide opacity-60">{label}</span>
      <input type="color" className="h-6 w-full cursor-pointer rounded border border-base-300 bg-transparent" value={value.length === 4 ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}` : value.slice(0, 7)} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    </label>
  );
}

export function Section({ title, children, actions, defaultOpen = true }: { title: string; children: React.ReactNode; actions?: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-base-300 last:border-b-0" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wide opacity-80 hover:opacity-100">
        <span className="transition-transform group-open:rotate-90">›</span>
        <span className="flex-1">{title}</span>
        {actions}
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3">{children}</div>
    </details>
  );
}
