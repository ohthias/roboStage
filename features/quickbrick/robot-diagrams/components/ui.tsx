"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Copy, Printer, Trash2 } from "lucide-react";
import { IconButton, ToolButton, ToolInput, ToolScope } from "@robostage/stageui/tool/Tool";
import { PrintSheet } from "@/components/kit/PrintSheet";
import type { RobotDiagramKind } from "../lib";
import { RobotDiagramView } from "./diagram-views";
import { cn } from "@robostage/stageui/lib";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import type { Issue } from "../lib/shared";

/** Edição à esquerda; o que ela rende, sempre à vista, à direita. */
export function EditorLayout({ title, kind, data, children, aside }: { title: string; kind: RobotDiagramKind; data: unknown; children: ReactNode; aside: ReactNode }) {
  return (
    <ToolScope className="bg-transparent">
    <div className="grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-9">{children}</div>
      <aside className="space-y-5 rounded-xl border border-base-300 bg-base-100 p-5 xl:sticky xl:top-20" aria-label="Resultado">
        {aside}
        <ToolButton icon={<Printer />} onClick={() => window.print()} className="w-full">
          Imprimir
        </ToolButton>
      </aside>
    </div>
      <PrintSheet id="diagrama-do-robo">
        <div data-theme="lightScheme" className="bg-white text-black">
          <h1 className="mb-4 text-2xl font-black">{title}</h1>
          <RobotDiagramView kind={kind} data={data} />
        </div>
      </PrintSheet>
    </ToolScope>
  );
}

export function Block({ title, text, action, children }: { title: string; text?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-black tracking-tight">{title}</h2>
          {text && <p className="max-w-prose text-sm leading-relaxed text-base-content/80">{text}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Issues({ issues, ok }: { issues: Issue[]; ok: string }) {
  return (
    <div role="status">
      <h2 className="text-base font-bold">{issues.length ? "Para acertar" : "Conferido"}</h2>
      {issues.length ? (
        <ul className="mt-2 space-y-2.5 text-sm leading-relaxed">
          {issues.map((i) => (
            <li key={i.id} className={cn("border-l-2 pl-3", i.level === "error" ? "border-error font-medium" : "border-warning")}>
              {i.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-base-content/80">{ok}</p>
      )}
    </div>
  );
}

/** Número grande do resultado. */
export const Result = ({ value, label }: { value: ReactNode; label: ReactNode }) => (
  <p>
    <span className="block text-3xl font-black leading-tight tracking-tight tabular-nums">{value}</span>
    <span className="text-sm text-base-content/80">{label}</span>
  </p>
);

export function RowTools({ name, index, total, onMove, onRemove }: { name: string; index: number; total: number; onMove?: (step: -1 | 1) => void; onRemove: () => void }) {
  return (
    <span className="flex shrink-0 items-center">
      {onMove && (
        <>
          <IconButton size="xs" label={`Subir ${name}`} icon={<ArrowUp />} disabled={index === 0} onClick={() => onMove(-1)} />
          <IconButton size="xs" label={`Descer ${name}`} icon={<ArrowDown />} disabled={index === total - 1} onClick={() => onMove(1)} />
        </>
      )}
      <IconButton size="xs" label={`Tirar ${name}`} icon={<Trash2 />} className="hover:text-error" onClick={onRemove} />
    </span>
  );
}

/**
 * Campo de número que aceita vírgula e pode ficar vazio enquanto se digita. Um
 * `type="number"` trocaria "1,5" por nada em parte dos navegadores.
 */
export function NumberField({ value, onChange, label, suffix, min = 0, max = 1e6, className, blank = false }: { value: number | undefined; onChange: (v: number | undefined) => void; label: string; suffix?: string; min?: number; max?: number; className?: string; /** vazio é um valor ("não medido") */ blank?: boolean }) {
  const show = (v: number | undefined) => (v === undefined ? "" : String(v).replace(".", ","));
  const [draft, setDraft] = useState(show(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (Number(draft.replace(",", ".")) !== value) setDraft(show(value));
  }
  return (
    <ToolInput
      inputMode="decimal"
      aria-label={label}
      value={draft}
      suffix={suffix}
      className={cn("tabular-nums", className)}
      onChange={(e) => {
        const text = e.target.value.replace(/[^\d.,-]/g, "");
        setDraft(text);
        const v = text.trim() === "" ? undefined : Number(text.replace(",", "."));
        const next = v === undefined ? (blank ? undefined : min > 0 ? min : 0) : Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : value;
        setSeen(next);
        if (next !== value) onChange(next);
      }}
      onBlur={() => setDraft(show(value))}
    />
  );
}

/** Estado do diagrama: lê o que está salvo com segurança e avisa o caderno a cada mudança. */
export function useDiagram<T>(read: (raw: unknown) => T, initial: unknown, onChange: (data: unknown) => void) {
  const [value, set] = useState<T>(() => read(initial));
  useChangeNotifier<T>(value, onChange);
  return [value, set] as const;
}
export type EditorProps = { title: string; initial: unknown; onChange: (data: unknown) => void };
/** Campo largo com rótulo visível. */
export const Labeled = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <label className={cn("block min-w-0 text-sm", className)}>
    <span className="mb-1 block font-semibold">{label}</span>
    {children}
  </label>
);
/** Linha editável de uma lista. */
export const Row = ({ children, className }: { children: ReactNode; className?: string }) => <li className={cn("border-b border-base-300 py-3 first:pt-0 last:border-0", className)}>{children}</li>;
export const EmptyList = ({ children }: { children: ReactNode }) => <p className="rounded-lg border border-dashed border-base-content/30 px-4 py-6 text-center text-sm text-base-content/80">{children}</p>;

/** Código para levar ao programa, com botão de copiar. */
export function CodeBlock({ title = "Começo do código", text, code }: { title?: string; text: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Block
      title={title}
      text={text}
      action={
        <ToolButton
          icon={copied ? <Check /> : <Copy />}
          onClick={async () => {
            await navigator.clipboard.writeText(code).catch(() => undefined);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copiado" : "Copiar"}
        </ToolButton>
      }
    >
      <pre className="max-h-96 overflow-auto rounded-xl border border-base-300 bg-base-200 p-4 font-mono text-[13px] leading-relaxed" tabIndex={0} aria-label="Código">
        {code}
      </pre>
    </Block>
  );
}
