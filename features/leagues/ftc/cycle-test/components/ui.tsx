"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CheckCircle2, CircleDashed, Crown, Target, XCircle } from "lucide-react";

import { cn } from "@/components/stage";

import type { AttemptStatus } from "../types";

type BigTone = "primary" | "success" | "error" | "neutral" | "ghost";

const bigTone: Record<BigTone, string> = {
  primary: "border-base-content bg-primary text-primary-content shadow-[4px_4px_0_0_var(--color-base-content)] hover:bg-primary/90",
  success: "border-base-content bg-success text-success-content shadow-[4px_4px_0_0_var(--color-base-content)] hover:bg-success/90",
  error: "border-error bg-base-100 text-error shadow-[4px_4px_0_0_var(--color-error)] hover:bg-error hover:text-error-content",
  neutral: "border-base-300 bg-base-100 text-base-content hover:border-base-content/40 hover:bg-base-200/70",
  ghost: "border-transparent bg-transparent text-base-content/70 hover:bg-base-content/[0.06] hover:text-base-content",
};

const bigSize = {
  md: "min-h-12 px-4 text-sm gap-2 [&_svg]:size-4",
  lg: "min-h-16 px-5 text-base gap-2.5 [&_svg]:size-5",
  xl: "min-h-20 px-3 text-lg gap-2 [&_svg]:size-6 sm:min-h-24 sm:gap-3 sm:px-6 sm:text-xl",
  bench: "min-h-24 px-4 text-xl gap-3 [&_svg]:size-7 sm:min-h-[min(9rem,18vh)] sm:px-6 sm:text-3xl",
};

/**
 * Botão de ação da bancada: alvo grande para toque, canto recortado da
 * Stage UI e sombra dura nos principais. Depois de um clique com mouse/toque
 * o foco sai do botão, para o Espaço voltar a registrar ciclos (pelo
 * teclado, o foco fica onde está).
 */
export function BigButton({
  tone = "neutral",
  size = "md",
  icon,
  kbd,
  className,
  children,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: BigTone; size?: keyof typeof bigSize; icon?: ReactNode; kbd?: string }) {
  return (
    <button
      type="button"
      {...rest}
      onClick={(e) => {
        if (e.detail > 0) e.currentTarget.blur();
        onClick?.(e);
      }}
      className={cn(
        "stage-press relative inline-flex select-none items-center justify-center rounded-tl-2xl rounded-br-2xl rounded-tr-md rounded-bl-md border-2 font-black tracking-tight transition-[background-color,color,border-color,transform,box-shadow] duration-150 [touch-action:manipulation] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:pointer-events-none disabled:opacity-35 motion-reduce:transition-none motion-reduce:active:translate-x-0 motion-reduce:active:translate-y-0",
        bigTone[tone],
        bigSize[size],
        className,
      )}
    >
      {icon}
      <span className="min-w-0 truncate">{children}</span>
      {kbd && (
        <kbd aria-hidden className="ml-1 hidden rounded border border-current/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold opacity-70 lg:inline">
          {kbd}
        </kbd>
      )}
    </button>
  );
}

/** Indicador compacto do cronômetro. */
export function Metric({
  label,
  value,
  hint,
  className,
  tone,
  size = "md",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
  tone?: "success" | "error" | "primary";
  size?: "md" | "lg";
}) {
  return (
    <div className={cn("min-w-0 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-3 py-2", size === "lg" && "py-3", className)}>
      <p className="truncate font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-base-content/50">{label}</p>
      <p
        className={cn(
          "mt-0.5 truncate font-mono font-bold tabular-nums tracking-tight",
          size === "lg" ? "text-2xl sm:text-4xl" : "text-lg sm:text-xl",
          tone === "success" && "text-success",
          tone === "error" && "text-error",
          tone === "primary" && "text-primary",
        )}
      >
        {value}
      </p>
      {hint && <p className="truncate text-[11px] text-base-content/50">{hint}</p>}
    </div>
  );
}

export const STATUS_META: Record<AttemptStatus, { label: string; icon: ReactNode; cls: string; dot: string }> = {
  success: { label: "Sucesso", icon: <CheckCircle2 />, cls: "text-success", dot: "bg-success" },
  failure: { label: "Falha", icon: <XCircle />, cls: "text-error", dot: "bg-error" },
  incomplete: { label: "Incompleta", icon: <CircleDashed />, cls: "text-warning", dot: "bg-warning" },
};

export function StatusMark({ status, className }: { status: AttemptStatus; className?: string }) {
  const m = STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-bold [&>svg]:size-3.5", m.cls, className)}>
      {m.icon}
      {m.label}
    </span>
  );
}

export function BestMark({ className }: { className?: string }) {
  return (
    <span title="Melhor tempo" className={cn("inline-flex items-center gap-0.5 rounded bg-accent/30 px-1 text-[10px] font-black uppercase tracking-wide text-base-content", className)}>
      <Crown className="size-3" aria-hidden />
      Melhor
    </span>
  );
}

export function GoalMark({ className }: { className?: string }) {
  return (
    <span title="Meta atingida" className={cn("inline-flex items-center gap-0.5 rounded bg-success/12 px-1 text-[10px] font-black uppercase tracking-wide text-success", className)}>
      <Target className="size-3" aria-hidden />
      Meta
    </span>
  );
}
