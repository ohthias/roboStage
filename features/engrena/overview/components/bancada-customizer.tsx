"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Loader2, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { useToast } from "@/components/providers/ToastContext";
import { updateBancadaLayout } from "../actions";
import { useAccountCapabilities } from "@/features/account/components/AccountAccess";
import { BANCADA_WIDGETS, DEFAULT_LAYOUT, ZONE_LABEL, type BancadaLayout, type WidgetId } from "../lib/widgets";
import { IconButton, ToolButton } from "@robostage/stageui/tool/Tool";

const META = new Map(BANCADA_WIDGETS.map((w) => [w.id as WidgetId, w]));

/**
 * Personalizar a Bancada: mostrar/ocultar e reordenar (arrastando ou pelas
 * setas, que também funcionam no teclado). Salvo na conta, vale em qualquer
 * dispositivo.
 */
export function BancadaCustomizer({ layout }: { layout: BancadaLayout }) {
  const caps = useAccountCapabilities();
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<BancadaLayout>(layout);
  const [dragging, setDragging] = useState<WidgetId | null>(null);
  const [pending, start] = useTransition();

  const openDialog = () => {
    setDraft(layout);
    setOpen(true);
  };

  const move = (id: WidgetId, delta: number) =>
    setDraft((d) => {
      const order = [...d.order];
      const i = order.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= order.length) return d;
      [order[i], order[j]] = [order[j], order[i]];
      return { ...d, order };
    });

  const dropOn = (target: WidgetId) =>
    setDraft((d) => {
      if (!dragging || dragging === target) return d;
      const order = d.order.filter((id) => id !== dragging);
      order.splice(order.indexOf(target), 0, dragging);
      return { ...d, order };
    });

  const toggle = (id: WidgetId) =>
    setDraft((d) => ({ ...d, hidden: d.hidden.includes(id) ? d.hidden.filter((h) => h !== id) : [...d.hidden, id] }));

  const save = () =>
    start(async () => {
      const result = await updateBancadaLayout(draft);
      if (!result.ok) {
        addToast(result.error, "error");
        return;
      }
      setOpen(false);
      addToast("Bancada atualizada.", "success");
      router.refresh();
    });

  return (
    <>
      <ToolButton type="button" onClick={openDialog} className="gap-1.5">
        <SlidersHorizontal size={15} /> Personalizar
      </ToolButton>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Personalizar a Bancada"
        description="Escolha o que aparece e em que ordem. A ordem vale dentro de cada parte da bancada (largura toda, coluna principal e lateral). Widgets ocultos não são carregados."
        footer={
          <div className="flex w-full items-center gap-2">
            <ToolButton type="button" variant="ghost" className="gap-1" onClick={() => setDraft(DEFAULT_LAYOUT)} disabled={pending}>
              <RotateCcw size={14} /> Padrão
            </ToolButton>
            <span className="flex-1" />
            <ToolButton type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </ToolButton>
            <ToolButton type="button" variant="primary" onClick={save} disabled={pending}>
              {pending && <Loader2 size={14} className="animate-spin" />} Salvar
            </ToolButton>
          </div>
        }
      >
        <ul className="space-y-1.5" aria-label="Widgets da Bancada">
          {draft.order.map((id, i) => {
            if (id === "tests" && !caps.labtest) return null;
            const meta = META.get(id);
            if (!meta) return null;
            const hidden = draft.hidden.includes(id);
            return (
              <li
                key={id}
                draggable
                onDragStart={() => setDragging(id)}
                onDragEnd={() => setDragging(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropOn(id)}
                className={`flex items-center gap-2 rounded-xl border px-2 py-2 transition-colors ${
                  dragging === id ? "border-[#D96936] bg-[#D96936]/5" : "border-base-300"
                } ${hidden ? "opacity-55" : ""}`}
              >
                <GripVertical size={16} className="shrink-0 cursor-grab text-base-content/35" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate font-medium">
                    {meta.label}
                    <span className="stage-label shrink-0 text-[9px] text-base-content/40">{ZONE_LABEL[meta.zone]}</span>
                  </p>
                  <p className="truncate text-xs text-base-content/50">{meta.description}</p>
                </div>
                <IconButton label={`Subir ${meta.label}`} icon={<ArrowUp size={14} />} size="xs" type="button" onClick={() => move(id, -1)} disabled={i === 0} />
                <IconButton label={`Descer ${meta.label}`} icon={<ArrowDown size={14} />} size="xs" type="button" onClick={() => move(id, 1)} disabled={i === draft.order.length - 1} />
                <IconButton label={hidden ? `Mostrar ${meta.label}` : `Ocultar ${meta.label}`} icon={hidden ? <EyeOff size={14} /> : <Eye size={14} />} size="xs" className={hidden ? "" : "text-success"} type="button" onClick={() => toggle(id)} aria-pressed={!hidden} />
              </li>
            );
          })}
        </ul>
      </Modal>
    </>
  );
}
