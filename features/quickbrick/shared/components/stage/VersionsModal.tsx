"use client";

import { useEffect, useState } from "react";
import { listVersions, type VersionEntry } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";

export default function VersionsModal({ id, onClose, onRestore, onSaveNow }: { id: string; onClose: () => void; onRestore: (v: VersionEntry) => void; onSaveNow: () => Promise<void> | void }) {
  const [list, setList] = useState<VersionEntry[] | null>(null);
  useEffect(() => {
    listVersions(id).then(setList);
  }, [id]);
  return (
    <ToolDialog
      open
      size="md"
      onClose={onClose}
      title="Versões locais"
      description="Cópias automáticas a cada 5 minutos e versões salvas manualmente, guardadas neste navegador."
      footer={<ToolButton onClick={onClose}>Fechar</ToolButton>}
    >
        <ToolButton
          variant="primary" className="mt-3"
          onClick={async () => {
            await onSaveNow();
            setList(await listVersions(id));
          }}
        >
          Salvar versão agora
        </ToolButton>
        <ul className="mt-3 max-h-80 divide-y divide-base-300 overflow-auto">
          {list?.length === 0 && <li className="py-3 text-sm opacity-60">Nenhuma versão ainda.</li>}
          {list?.map((v) => (
            <li key={v.id} className="flex items-center gap-2 py-2 text-sm">
              <div className="flex-1">
                <div className="font-semibold">{v.label}</div>
                <div className="text-xs opacity-60">{new Date(v.at).toLocaleString("pt-BR")}</div>
              </div>
              <ToolButton size="xs" onClick={() => onRestore(v)}>
                Restaurar
              </ToolButton>
            </li>
          ))}
        </ul>
    </ToolDialog>
  );
}
