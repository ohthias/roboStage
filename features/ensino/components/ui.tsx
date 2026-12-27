"use client";

import type { ReactNode } from "react";
import { ToolProgress, ToolTag, type ToolTagTone } from "@/components/kit";
import { pct, PHASE_LABEL, type ExamPhase, type ThemeScore } from "../lib/exam-core";

const PHASE_TONE: Record<ExamPhase, ToolTagTone> = { rascunho: "outline", agendada: "info", aberta: "success", encerrada: "paper" };
export const PhaseTag = ({ phase }: { phase: ExamPhase }) => <ToolTag tone={PHASE_TONE[phase]}>{PHASE_LABEL[phase]}</ToolTag>;

export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : null);

export function Labeled({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs font-semibold text-base-content/75">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-base-content/60">{hint}</span>}
    </label>
  );
}

export function ThemeBars({ themes }: { themes: readonly ThemeScore[] }) {
  return (
    <ul className="space-y-2.5">
      {themes.map((t) => {
        const p = pct(t.correct, t.total);
        return (
          <li key={t.theme}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              <span>{t.theme}</span>
              <span className="font-mono text-xs tabular-nums">{p}%</span>
            </div>
            <ToolProgress className="h-2" tone={p < 60 ? "warning" : "success"} value={p} max={100} aria-label={`${t.theme}: ${p}% de acerto`} />
          </li>
        );
      })}
    </ul>
  );
}

/** Código ou dados em bloco. Rola sozinho, sem empurrar a página no celular. */
export const CodeBox = ({ children }: { children: string }) => (
  <pre tabIndex={0} className="my-3 overflow-x-auto rounded-lg border border-base-300 bg-base-200 p-3 font-mono text-[13px] leading-relaxed">
    {children}
  </pre>
);
export const LETTERS = ["A", "B", "C", "D", "E"] as const;
