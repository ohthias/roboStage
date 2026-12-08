"use client";

import { Bug, CircleHelp, CircleX, Info, MessageSquareText, OctagonX, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/components/stage";
import { SEVERITY_LABEL } from "../lib/severity";
import type { Severity } from "../types";

/** Ícone + cor + rótulo: a severidade nunca depende só da cor. */
export const SEVERITY_META: Record<Severity, { icon: typeof Info; text: string; soft: string; bar: string }> = {
  fatal: { icon: OctagonX, text: "text-error", soft: "bg-error text-error-content", bar: "bg-error" },
  error: { icon: CircleX, text: "text-error", soft: "bg-error/12 text-error", bar: "bg-error" },
  warning: {
    icon: TriangleAlert,
    text: "text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]",
    soft: "bg-warning/20 text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-base-content))]",
    bar: "bg-warning",
  },
  info: { icon: Info, text: "text-info", soft: "bg-info/10 text-info", bar: "bg-info" },
  debug: { icon: Bug, text: "text-base-content/60", soft: "bg-base-content/[0.07] text-base-content/70", bar: "bg-base-content/40" },
  verbose: { icon: MessageSquareText, text: "text-base-content/45", soft: "bg-base-content/[0.05] text-base-content/55", bar: "bg-base-content/25" },
  unknown: { icon: CircleHelp, text: "text-base-content/45", soft: "bg-base-200 text-base-content/60", bar: "bg-base-content/20" },
};

export function SeverityIcon({ severity, className }: { severity: Severity; className?: string }) {
  const { icon: Icon, text } = SEVERITY_META[severity];
  return <Icon aria-hidden className={cn("size-3.5 shrink-0", text, className)} />;
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const { icon: Icon, soft } = SEVERITY_META[severity];
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-semibold", soft, className)}>
      <Icon aria-hidden className="size-3" />
      {SEVERITY_LABEL[severity]}
    </span>
  );
}

/** Texto técnico em monoespaçada, sempre renderizado como texto (nunca HTML). */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-mono text-[12px]", className)}>{children}</span>;
}

export const fmtInt = (n: number) => n.toLocaleString("pt-BR");
export const fmtNum = (n: number, digits = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
export const fmtBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/** Cores das séries do gráfico (validadas para daltonismo); a 2ª e a 3ª também mudam o traço. */
export const SERIES_COLORS = ["#257de0", "#f47230", "#00b894"] as const;
export const SERIES_DASH = [undefined, "7 3", "2 3"] as const;

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
