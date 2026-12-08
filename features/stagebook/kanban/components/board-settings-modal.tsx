"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2 } from "lucide-react";
import { Field, Input, Textarea } from "@/components/stage/core/Form";
import { InlineAlert, ToolButton, ToolDialog, useToolConfirm } from "@/components/stage/tool/Tool";
import { BoardIconPicker } from "./board-icon-picker";
import { deleteBoard, renameBoard } from "../actions/boards";

const NAME_MAX = 120;
const DESCRIPTION_MAX = 4000;

/** Edição do board: nome, descrição, ícone e exclusão. */
export function BoardSettingsModal({
  boardId,
  name: initialName,
  description: initialDescription,
  icon: initialIcon,
  onClose,
  onSaved,
}: {
  boardId: string;
  name: string;
  description: string | null;
  icon: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription ?? "");
  const [icon, setIcon] = useState(initialIcon ?? "LayoutDashboard");
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog: confirmDialog } = useToolConfirm();
  const [isPending, startTransition] = useTransition();

  const trimmedName = name.trim();
  const nameError = !trimmedName ? "Dê um nome ao board." : null;
  const unchanged =
    trimmedName === initialName &&
    description.trim() === (initialDescription ?? "") &&
    icon === (initialIcon ?? "LayoutDashboard");

  function save() {
    if (nameError || unchanged) return;
    setError(null);
    startTransition(async () => {
      const result = await renameBoard(boardId, trimmedName, description.trim(), icon);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
      onClose();
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteBoard(boardId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/dashboard/kanban");
    });
  }

  async function askDelete() {
    const ok = await confirm({
      title: `Excluir “${initialName}”?`,
      message: "O board, as colunas e todos os cards serão apagados.",
      confirmLabel: "Excluir board",
      intent: "danger",
    });
    if (ok) remove();
  }

  return (
    <>
      <ToolDialog
        open
        onClose={() => !isPending && onClose()}
        size="md"
        icon={<Pencil />}
        title="Editar board"
        description="Nome, ícone e descrição do board."
        footer={
          <>
            <ToolButton variant="ghost" icon={<Trash2 />} className="mr-auto hover:text-error" onClick={() => void askDelete()} disabled={isPending}>
              Excluir board
            </ToolButton>
            <ToolButton variant="ghost" onClick={onClose} disabled={isPending}>
              Cancelar
            </ToolButton>
            <ToolButton variant="primary" icon={<Check />} onClick={save} disabled={isPending || Boolean(nameError) || unchanged}>
              Salvar
            </ToolButton>
          </>
        }
      >
        <form
          className="space-y-4 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Field label="Nome" error={nameError ?? undefined} hint={`${name.length}/${NAME_MAX}`}>
            <Input autoFocus value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} />
          </Field>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-base-content/80">Ícone</p>
            <BoardIconPicker value={icon} onChange={setIcon} disabled={isPending} />
          </div>
          <Field label="Descrição (opcional)" hint={`${description.length}/${DESCRIPTION_MAX}`}>
            <Textarea rows={3} maxLength={DESCRIPTION_MAX} placeholder="Para que serve este board?" value={description} onChange={(e) => setDescription(e.target.value)} className="resize-y" />
          </Field>
          {error && <InlineAlert type="error">{error}</InlineAlert>}
          <button type="submit" hidden />
        </form>
      </ToolDialog>
      {confirmDialog}
    </>
  );
}
