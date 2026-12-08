"use client";

import { useState } from "react";
import { Check, Palette } from "lucide-react";
import { Field, Input } from "@/components/stage/core/Form";
import { ToolButton, ToolDialog } from "@/components/stage/tool/Tool";

export const COLUMN_COLORS = [
  { value: "#64748b", label: "Ardósia" },
  { value: "#2563eb", label: "Azul" },
  { value: "#0891b2", label: "Ciano" },
  { value: "#16a34a", label: "Verde" },
  { value: "#ca8a04", label: "Mostarda" },
  { value: "#ea580c", label: "Laranja" },
  { value: "#dc2626", label: "Vermelho" },
  { value: "#9333ea", label: "Roxo" },
  { value: "#db2777", label: "Rosa" },
];

/** Renomear a coluna e escolher a cor da faixa (substitui o prompt do navegador). */
export function ColumnDialog({
  column,
  onClose,
  onSave,
}: {
  column: { name: string; color: string | null };
  onClose: () => void;
  onSave: (name: string, color: string | null) => void;
}) {
  const [name, setName] = useState(column.name);
  const [color, setColor] = useState<string | null>(column.color);
  const clean = name.trim();
  const unchanged = clean === column.name && color === column.color;
  const submit = () => clean && !unchanged && onSave(clean, color);

  return (
    <ToolDialog
      open
      onClose={onClose}
      size="sm"
      icon={<Palette />}
      title="Editar coluna"
      description="Nome e cor da faixa no topo da coluna."
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose}>
            Cancelar
          </ToolButton>
          <ToolButton variant="primary" icon={<Check />} onClick={submit} disabled={!clean || unchanged}>
            Salvar
          </ToolButton>
        </>
      }
    >
      <form
        className="space-y-4 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Nome da coluna">
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-base-content/80">Cor</p>
          <div role="radiogroup" aria-label="Cor da coluna" className="flex flex-wrap gap-2">
            <button
              type="button"
              role="radio"
              aria-checked={color === null}
              onClick={() => setColor(null)}
              className={`h-8 rounded-md border px-2.5 text-xs font-semibold transition-colors ${color === null ? "border-primary/40 bg-primary/10 text-primary" : "border-base-300 text-base-content/60 hover:border-base-content/25"}`}
            >
              Sem cor
            </button>
            {COLUMN_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={color === c.value}
                aria-label={c.label}
                title={c.label}
                onClick={() => setColor(c.value)}
                className="grid size-8 place-items-center rounded-md ring-offset-2 ring-offset-base-100 transition-transform duration-[var(--duration-fast)] hover:scale-105 aria-checked:ring-2 aria-checked:ring-base-content/50"
                style={{ background: c.value }}
              >
                {color === c.value && <Check className="size-4 text-white" />}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" hidden />
      </form>
    </ToolDialog>
  );
}
