"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { setBoardCustomFields } from "../actions/card-extras";
import { FIELD_TYPE_LABEL, MAX_FIELDS, type CustomFieldDef } from "../lib/board-extras";
import { IconButton, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox } from "@/components/kit";

/** Definir os campos personalizados do quadro (valem para todos os cards). */
export function BoardFieldsDialog({
  open,
  boardId,
  initial,
  onClose,
  onSaved,
}: {
  open: boolean;
  boardId: string;
  initial: CustomFieldDef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fields, setFields] = useState<CustomFieldDef[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recomeça do estado salvo a cada abertura
    if (open) setFields(initial);
  }, [open, initial]);
  const patch = (id: string, p: Partial<CustomFieldDef>) => setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...p } : f)));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Campos personalizados"
      description="Valem para todos os cards deste quadro. Remover um campo apaga os valores dele."
      footer={
        <div className="flex w-full justify-end gap-2">
          <ToolButton type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </ToolButton>
          <ToolButton
            type="button"
            variant="primary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await setBoardCustomFields(boardId, fields);
                if (!r.ok) setError(r.error);
                else onSaved();
              })
            }
          >
            {pending && <Loader2 size={14} className="animate-spin" />} Salvar
          </ToolButton>
        </div>
      }
    >
      {error && <p className="mb-2 text-xs text-error">{error}</p>}
      <ul className="space-y-2">
        {fields.map((f) => (
          <li key={f.id} className="rounded-xl border border-base-300 p-2">
            <div className="flex gap-2">
              <ToolInput className="flex-1" value={f.name} maxLength={40} onChange={(e) => patch(f.id, { name: e.target.value })} placeholder="Nome do campo" aria-label="Nome do campo" />
              <ToolSelectBox className="w-40" value={f.type} onChange={(e) => patch(f.id, { type: e.target.value as CustomFieldDef["type"] })} aria-label="Tipo">
                {Object.entries(FIELD_TYPE_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </ToolSelectBox>
              <IconButton label={`Remover ${f.name}`} icon={<X size={14} />} type="button" onClick={() => setFields((fs) => fs.filter((x) => x.id !== f.id))} />
            </div>
            {f.type === "select" && (
              <ToolInput
                className="h-7 text-xs mt-2 w-full"
                defaultValue={(f.options ?? []).join(", ")}
                onBlur={(e) => patch(f.id, { options: e.target.value.split(",").map((o) => o.trim()).filter(Boolean) })}
                placeholder="Opções separadas por vírgula"
                aria-label="Opções"
              />
            )}
          </li>
        ))}
      </ul>
      {fields.length < MAX_FIELDS && (
        <ToolButton type="button" className="mt-2 gap-1" onClick={() => setFields((fs) => [...fs, { id: crypto.randomUUID(), name: "", type: "text" }])}>
          <Plus size={14} /> Campo
        </ToolButton>
      )}
    </Modal>
  );
}
