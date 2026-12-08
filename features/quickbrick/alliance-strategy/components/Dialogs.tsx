"use client";

import { useState } from "react";
import { Check, LayoutTemplate } from "lucide-react";
import { ToolButton, ToolDialog, ToolInput, cn } from "@/components/stage";
import { TEMPLATES, type TemplateKey } from "../lib/templates";

export type TemplateTarget = "new-plan" | "scenario" | "new-scenario";

export function TemplatesDialog({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (key: TemplateKey, target: TemplateTarget) => void }) {
  const [key, setKey] = useState<TemplateKey>("balanced");
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Modelos de estratégia"
      description="Cada modelo traz posições, trajetórias, funções e metas iniciais. Tudo continua editável."
      footer={
        <>
          <ToolButton onClick={() => (onPick(key, "scenario"), onClose())}>Aplicar ao cenário atual</ToolButton>
          <ToolButton onClick={() => (onPick(key, "new-scenario"), onClose())}>Novo cenário</ToolButton>
          <ToolButton variant="primary" icon={<LayoutTemplate />} onClick={() => (onPick(key, "new-plan"), onClose())} data-autofocus>
            Novo planejamento
          </ToolButton>
        </>
      }
    >
      <div role="radiogroup" aria-label="Modelos" className="grid gap-2 sm:grid-cols-2">
        {TEMPLATES.map((t) => {
          const on = t.key === key;
          return (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setKey(t.key)}
              className={cn(
                "flex items-start gap-2 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                on ? "border-primary bg-primary/[0.06]" : "border-base-300 hover:border-base-content/30",
              )}
            >
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-content" : "border-base-300")}>
                {on && <Check size={12} />}
              </span>
              <span>
                <span className="block text-[13px] font-bold">{t.label}</span>
                <span className="block text-[12px] text-base-content/60">{t.description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </ToolDialog>
  );
}

const SCENARIO_SUGGESTIONS = ["Estratégia principal", "Parceiro com capacidade limitada", "Falha no Autonomous", "Alteração de prioridades", "Adaptação ao adversário"];

export function ScenarioNameDialog({
  open,
  title,
  initial,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  initial: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <ToolButton onClick={onClose}>Cancelar</ToolButton>
          <ToolButton variant="primary" disabled={!name.trim()} onClick={() => (onConfirm(name.trim().slice(0, 60)), onClose())}>
            {confirmLabel}
          </ToolButton>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onConfirm(name.trim().slice(0, 60));
          onClose();
        }}
        className="space-y-2"
      >
        <ToolInput value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Nome do cenário" data-autofocus />
        <div className="flex flex-wrap gap-1">
          {SCENARIO_SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => setName(s)} className="rounded-full border border-base-300 px-2 py-0.5 text-[11px] hover:border-primary hover:text-primary">
              {s}
            </button>
          ))}
        </div>
      </form>
    </ToolDialog>
  );
}
