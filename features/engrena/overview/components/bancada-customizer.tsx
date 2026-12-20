"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Loader2, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { useToast } from "@/components/providers/ToastContext";
import { updateBancadaLayout } from "../actions";
import { BANCADA_WIDGETS, DEFAULT_LAYOUT, ZONE_LABEL, type BancadaLayout, type WidgetId } from "../lib/widgets";

const META = new Map(BANCADA_WIDGETS.map((w) => [w.id as WidgetId, w]));

/**
 * Personalizar a Bancada: mostrar/ocultar e reordenar (arrastando ou pelas
 * setas, que também funcionam no teclado). Salvo na conta, vale em qualquer
 * dispositivo.
 */
export function BancadaCustomizer({ layout }: { layout: BancadaLayout }) {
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
      <button type="button" onClick={openDialog} className="btn btn-sm btn-ghost gap-1.5 border border-base-300">
        <SlidersHorizontal size={15} /> Personalizar
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Personalizar a Bancada"
        description="Escolha o que aparece e em que ordem. A ordem vale dentro de cada parte da bancada (largura toda, coluna principal e lateral). Widgets ocultos não são carregados."
        footer={
          <div className="flex w-full items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm gap-1" onClick={() => setDraft(DEFAULT_LAYOUT)} disabled={pending}>
              <RotateCcw size={14} /> Padrão
            </button>
            <span className="flex-1" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={pending}>
              {pending && <Loader2 size={14} className="animate-spin" />} Salvar
            </button>
          </div>
        }
      >
        <ul className="space-y-1.5" aria-label="Widgets da Bancada">
          {draft.order.map((id, i) => {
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
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  onClick={() => move(id, -1)}
                  disabled={i === 0}
                  aria-label={`Subir ${meta.label}`}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  onClick={() => move(id, 1)}
                  disabled={i === draft.order.length - 1}
                  aria-label={`Descer ${meta.label}`}
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  type="button"
                  className={`btn btn-xs btn-square ${hidden ? "btn-ghost" : "btn-ghost text-success"}`}
                  onClick={() => toggle(id)}
                  aria-pressed={!hidden}
                  aria-label={hidden ? `Mostrar ${meta.label}` : `Ocultar ${meta.label}`}
                >
                  {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>
    </>
  );
}
