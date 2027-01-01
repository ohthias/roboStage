"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FolderKanban, FolderOpen, KanbanSquare, Share2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { InlineAlert, ToolButton, ToolDialog, ToolInput, ToolMenu } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolSpinner } from "@/components/kit";
import { connectResources } from "@/features/engrena/connections/actions";
import { ResourcePicker } from "@/features/engrena/connections/components/resource-picker";
import { finishAssetUpload, requestAssetUpload } from "@/features/engrena/assets/actions";
import { createPageWithBoard, createTaskFromBoard, listTaskBoards } from "../actions/integrations";
import { boardPng, fileName } from "../lib/export";
import type { Board } from "../types";

/** Leva o quadro para o resto do Engrena: página, tarefa, projeto ou Acervo. */
export function UseMenu({ boardId, name, board, save, onLinked }: { boardId: string; name: string; board: Board; /** Garante que o que está na tela já foi salvo. */ save: () => Promise<boolean>; onLinked: () => void }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState<"task" | "project" | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      if (!(await save())) throw new Error("O quadro ainda não foi salvo. Tente de novo em instantes.");
      await fn();
    } catch (e) {
      addToast(e instanceof Error && e.message ? e.message : "Não foi possível concluir.", "error");
    } finally {
      setBusy(false);
    }
  };

  const page = () =>
    run(async () => {
      const r = await createPageWithBoard(boardId);
      if (!r.ok) throw new Error(r.error);
      router.push(r.data.href);
    });

  const asset = () =>
    run(async () => {
      const { blob } = await boardPng(board, { theme: "light", background: "paper", title: name }, 2);
      const file = fileName(name, "png");
      const prep = await requestAssetUpload({ fileName: file, size: blob.size });
      if (!prep.ok) throw new Error(prep.error);
      const put = await fetch(prep.data.uploadUrl, { method: "PUT", body: blob, headers: { "Content-Type": "image/png" } });
      if (!put.ok) throw new Error("O envio ao Acervo falhou. Tente de novo.");
      const done = await finishAssetUpload({ key: prep.data.key, fileName: file, contentType: "image/png" });
      if (!done.ok) throw new Error(done.error);
      await connectResources({ sourceKind: "thinklab", sourceId: boardId, targetKind: "asset", targetId: done.data.id, relation: "origina" });
      onLinked();
      addToast("Imagem guardada no Acervo.", "success");
    });

  return (
    <>
      <ToolMenu
        align="end"
        title="Usar em página, tarefa, projeto ou Acervo"
        icon={busy ? <ToolSpinner size="xs" /> : <Share2 />}
        label={<span className="hidden sm:inline">Usar em</span>}
        items={[
          { label: "Página nova com o quadro", icon: <FilePlus2 />, disabled: busy, onSelect: () => void page() },
          { label: "Tarefa no Kanban", icon: <KanbanSquare />, disabled: busy, onSelect: () => setOpen("task") },
          { label: "Projeto", icon: <FolderKanban />, disabled: busy, onSelect: () => setOpen("project") },
          { label: "Imagem no Acervo", icon: <FolderOpen />, disabled: busy, onSelect: () => void asset() },
        ]}
      />
      {open === "task" && (
        <TaskDialog
          name={name}
          onClose={() => setOpen(null)}
          onCreate={async (input) => {
            const r = await createTaskFromBoard(boardId, input);
            if (!r.ok) return r.error;
            onLinked();
            setOpen(null);
            addToast("Tarefa criada e ligada ao quadro.", "success");
            return null;
          }}
        />
      )}
      <ResourcePicker
        open={open === "project"}
        title="Colocar num projeto"
        kinds={["project"]}
        pending={busy}
        onClose={() => setOpen(null)}
        onPick={({ resource }) =>
          void run(async () => {
            const r = await connectResources({ sourceKind: "project", sourceId: resource.id, targetKind: "thinklab", targetId: boardId, relation: "contem" });
            if (!r.ok) throw new Error(r.error);
            onLinked();
            setOpen(null);
            addToast(`Agora faz parte de “${resource.title}”.`, "success");
          })
        }
      />
    </>
  );
}

function TaskDialog({ name, onClose, onCreate }: { name: string; onClose: () => void; onCreate: (input: { kanbanId: string; title: string }) => Promise<string | null> }) {
  const [boards, setBoards] = useState<{ id: string; name: string }[] | null>(null);
  const [kanban, setKanban] = useState("");
  const [title, setTitle] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    listTaskBoards().then((r) => {
      if (!alive) return;
      if (!r.ok) return setError(r.error);
      setBoards(r.data);
      setKanban(r.data[0]?.id ?? "");
    });
    return () => {
      alive = false;
    };
  }, []);
  const submit = async () => {
    setBusy(true);
    setError(await onCreate({ kanbanId: kanban, title }));
    setBusy(false);
  };
  return (
    <ToolDialog
      open
      size="sm"
      title="Tarefa no Kanban"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </ToolButton>
          <ToolButton variant="primary" disabled={busy || !kanban || !title.trim()} icon={busy ? <ToolSpinner size="xs" /> : undefined} onClick={() => void submit()}>
            Criar tarefa
          </ToolButton>
        </>
      }
    >
      <form
        className="space-y-3 py-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (kanban && title.trim() && !busy) void submit();
        }}
      >
        <label className="block text-[13px]">
          <span className="mb-1 block">O que fazer</span>
          <ToolInput value={title} maxLength={200} autoFocus onChange={(e) => setTitle(e.target.value)} />
        </label>
        {boards?.length === 0 ? (
          <InlineAlert type="info">Ainda não há Kanban neste espaço. Crie um e volte aqui.</InlineAlert>
        ) : (
          <label className="block text-[13px]">
            <span className="mb-1 block">Kanban (a tarefa entra na primeira coluna)</span>
            <ToolSelectBox value={kanban} disabled={!boards} onChange={(e) => setKanban(e.target.value)}>
              {!boards && <option value="">Carregando</option>}
              {boards?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </ToolSelectBox>
          </label>
        )}
        {error && <InlineAlert type="error">{error}</InlineAlert>}
      </form>
    </ToolDialog>
  );
}
