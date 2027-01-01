"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolSpinner } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { copyDiagram, listCopyTargets } from "@/features/quickbrick/shared/actions";

/** Copia o diagrama aqui ou para outro caderno do mesmo espaço. Monte só quando for abrir. */
export function CopyDiagramDialog({ diagram, notebookId, onClose }: { diagram: { id: string; title: string }; notebookId: string; onClose: () => void }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [targets, setTargets] = useState<{ id: string; name: string }[] | null>(null);
  const [target, setTarget] = useState(notebookId);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let off = false;
    void listCopyTargets(diagram.id).then((res) => {
      if (off) return;
      if (res.ok) setTargets(res.data);
      else setError(res.error);
    });
    return () => {
      off = true;
    };
  }, [diagram.id]);

  const submit = () =>
    start(async () => {
      const res = await copyDiagram(diagram.id, target);
      if (!res.ok) return setError(res.error);
      addToast(target === notebookId ? "Cópia criada neste caderno." : "Diagrama copiado.", "success");
      onClose();
      router.push(`/dashboard/quickbrick/${res.data.notebookId}/diagramas/${res.data.id}`);
    });

  return (
    <ToolDialog
      open
      onClose={() => !pending && onClose()}
      title={`Copiar “${diagram.title}”`}
      description="O original continua como está. As duas versões seguem separadas."
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </ToolButton>
          <ToolButton variant="primary" icon={pending ? <ToolSpinner size="xs" /> : <Copy />} onClick={submit} disabled={pending}>
            Copiar e abrir
          </ToolButton>
        </>
      }
    >
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">Para qual caderno?</span>
        <ToolSelectBox className="w-full" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value={notebookId}>Este caderno</option>
          {(targets ?? []).map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </ToolSelectBox>
      </label>
      {targets?.length === 0 && <p className="mt-2 text-sm text-base-content/80">Nenhum outro caderno deste espaço aceita este diagrama.</p>}
      {error && (
        <InlineAlert className="mt-3" type="error" title="Não deu para copiar">
          {error}
        </InlineAlert>
      )}
    </ToolDialog>
  );
}
