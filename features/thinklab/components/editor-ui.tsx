'use client';

import React from 'react';

/**
 * Primitivas visuais compartilhadas pelo editor do ThinkLab.
 * Mantêm o mesmo vocabulário (espaçamentos, rótulos, campos com sufixo)
 * entre a sidebar, o inspetor e os controles do canvas.
 */

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

/** Bloco de seção do inspetor: título à esquerda, ação opcional à direita. */
export function PanelSection({
  title,
  action,
  children,
  className,
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('px-4 py-4 border-b border-base-300/70 last:border-b-0', className)}>
      <div className="flex items-center justify-between gap-2 min-h-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-base-content/55">{title}</h3>
        {action}
      </div>
      {children && <div className="mt-3 space-y-3">{children}</div>}
    </section>
  );
}

/** Rótulo pequeno para sub-grupos dentro de uma seção. */
export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="block text-xs text-base-content/60 mb-1.5">{children}</span>;
}

/**
 * Campo numérico com sufixo (ex.: "100 %", "4 px", "24 L").
 * Usa o `input` do daisyUI 5 como container, com o sufixo como `label`.
 */
export function SuffixInput({
  value,
  suffix,
  onChange,
  min,
  max,
  step = 1,
  disabled,
  ariaLabel,
  className,
}: {
  value: number;
  suffix: string;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'flex h-8 w-full items-center overflow-hidden rounded-md border border-base-300 bg-base-100 pl-2.5 text-[13px] transition-colors',
        'hover:border-base-content/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
        disabled && 'opacity-50',
        className
      )}
    >
      <input
        type="number"
        className="h-full min-w-0 grow bg-transparent tabular-nums outline-none"
        value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isNaN(next)) return;
          const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
          onChange(clamped);
        }}
      />
      <span className="grid h-full w-8 shrink-0 place-items-center border-l border-base-300 bg-base-200/50 font-mono text-[11px] text-base-content/50">
        {suffix}
      </span>
    </label>
  );
}

/** Ícone dentro de um círculo neutro — o "avatar" das linhas de lista. */
export function IconBubble({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={cn(
        'size-9 shrink-0 rounded-full bg-base-200 text-base-content grid place-items-center',
        className
      )}
      style={style}
    >
      {children}
    </span>
  );
}

/** Controle segmentado (estilo "Desktop | Mobile" da referência). */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = 'sm',
  ariaLabel,
  className,
}: {
  options: Array<{ value: T; label: React.ReactNode; title?: string }>;
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm';
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn('flex w-full gap-0.5 rounded-md border border-base-300 bg-base-200/60 p-0.5', className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            role="radio"
            aria-checked={active}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1 rounded-[5px] px-1 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary [&_svg]:size-3.5',
              size === 'xs' ? 'h-6 text-[11px]' : 'h-7 text-xs',
              active ? 'bg-base-100 text-base-content shadow-sm' : 'text-base-content/60 hover:text-base-content'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
