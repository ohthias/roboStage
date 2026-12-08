"use client";

import { useId, useState } from "react";
import { CircleHelp, Lock, LockOpen } from "lucide-react";
import { cn } from "@/components/stage/lib";
import type { LearnTopicId } from "../lib/learn";

/**
 * Campo numérico que só confirma valores válidos: enquanto o texto não for
 * um número dentro dos limites, mostra o erro e não altera o projeto.
 */
export function NumberField({
  label,
  value,
  onCommit,
  min,
  max,
  step = 0.1,
  integer,
  suffix,
  disabled,
  help,
  onHelp,
  hint,
  locked,
  onToggleLock,
}: {
  label: string;
  value: number;
  onCommit: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  suffix?: string;
  disabled?: boolean;
  help?: LearnTopicId;
  onHelp?: (t: LearnTopicId) => void;
  hint?: string;
  locked?: boolean;
  onToggleLock?: () => void;
}) {
  const id = useId();
  // Rascunho só existe enquanto o campo está em foco; fora dele mostra o valor do projeto.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? format(value);
  const setText = setDraft;

  const parsed = Number(text.replace(",", "."));
  let error: string | null = null;
  if (text.trim() === "" || !Number.isFinite(parsed)) error = "Número inválido";
  else if (integer && !Number.isInteger(parsed)) error = "Use um número inteiro";
  else if (min != null && parsed < min) error = `Mínimo ${format(min)}`;
  else if (max != null && parsed > max) error = `Máximo ${format(max)}`;

  const commit = (t: string) => {
    setText(t);
    const v = Number(t.replace(",", "."));
    if (t.trim() !== "" && Number.isFinite(v) && (!integer || Number.isInteger(v)) && (min == null || v >= min) && (max == null || v <= max) && v !== value) onCommit(v);
  };

  return (
    <div className="grid grid-cols-[7rem_1fr] items-start gap-2 py-1">
      <label htmlFor={id} className="flex min-h-8 items-center gap-1 text-[12px] text-base-content/70">
        <span className="truncate" title={label}>
          {label}
        </span>
        {help && onHelp && (
          <button type="button" onClick={() => onHelp(help)} className="shrink-0 rounded text-base-content/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary" aria-label={`Saiba mais: ${label}`}>
            <CircleHelp size={12} />
          </button>
        )}
      </label>
      <div className="min-w-0">
        <span
          className={cn(
            "flex h-8 items-center gap-1 rounded-md border bg-base-100 px-2 text-[13px] transition-colors focus-within:ring-2",
            error && !disabled ? "border-error focus-within:ring-error/20" : "border-base-300 focus-within:border-primary focus-within:ring-primary/20",
            disabled && "bg-base-200/60 text-base-content/60",
          )}
        >
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={text}
            disabled={disabled}
            aria-invalid={!!error && !disabled}
            aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
            onFocus={() => setDraft(format(value))}
            onBlur={() => setDraft(null)}
            onChange={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                const base = Number.isFinite(parsed) ? parsed : value;
                const s = (e.shiftKey ? 10 : 1) * step;
                let v = base + (e.key === "ArrowUp" ? s : -s);
                v = Math.round(v * 1e6) / 1e6;
                if (min != null) v = Math.max(min, v);
                if (max != null) v = Math.min(max, v);
                commit(format(v));
              } else if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className="h-full min-w-0 flex-1 bg-transparent tabular-nums outline-none disabled:cursor-not-allowed"
          />
          {suffix && <span className="shrink-0 font-mono text-[11px] text-base-content/45">{suffix}</span>}
          {onToggleLock && (
            <button
              type="button"
              onClick={onToggleLock}
              aria-pressed={locked}
              aria-label={locked ? `Desbloquear ${label}` : `Bloquear ${label}`}
              title={locked ? "Bloqueado: preservado nos cálculos" : "Bloquear valor"}
              className={cn("shrink-0 rounded p-0.5", locked ? "text-primary" : "text-base-content/35 hover:text-base-content")}
            >
              {locked ? <Lock size={12} /> : <LockOpen size={12} />}
            </button>
          )}
        </span>
        {error && !disabled ? (
          <p id={`${id}-err`} className="mt-0.5 text-[11px] text-error">
            {error}
          </p>
        ) : hint ? (
          <p id={`${id}-hint`} className="mt-0.5 text-[11px] text-base-content/50">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function format(n: number) {
  if (!Number.isFinite(n)) return "";
  return String(Math.round(n * 1e6) / 1e6);
}

/** Linha somente leitura (valor calculado). */
export function ReadRow({ label, value, help, onHelp }: { label: string; value: React.ReactNode; help?: LearnTopicId; onHelp?: (t: LearnTopicId) => void }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-[12px]">
      <span className="flex items-center gap-1 text-base-content/60">
        {label}
        {help && onHelp && (
          <button type="button" onClick={() => onHelp(help)} className="rounded text-base-content/40 hover:text-primary" aria-label={`Saiba mais: ${label}`}>
            <CircleHelp size={12} />
          </button>
        )}
      </span>
      <span className="text-right font-semibold tabular-nums">{value}</span>
    </div>
  );
}
