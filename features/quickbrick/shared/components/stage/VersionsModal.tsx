"use client";

import { useEffect, useState } from "react";
import { listVersions, type VersionEntry } from "@/features/quickbrick/shared/lib/stage-core/storage";
import { InlineDialog } from "@/features/quickbrick/shared/components/stage/InlineDialog";

export default function VersionsModal({ id, onClose, onRestore, onSaveNow }: { id: string; onClose: () => void; onRestore: (v: VersionEntry) => void; onSaveNow: () => Promise<void> | void }) {
  const [list, setList] = useState<VersionEntry[] | null>(null);
  useEffect(() => {
    listVersions(id).then(setList);
  }, [id]);
  return (
    <InlineDialog label="Versões locais" onClose={onClose}>
      <div className="modal-box max-w-lg">
        <h3 className="text-lg font-bold">Versões locais</h3>
        <p className="text-sm opacity-70">Cópias automáticas a cada 5 minutos e versões salvas manualmente, guardadas neste navegador.</p>
        <button
          className="btn btn-sm btn-primary mt-3"
          onClick={async () => {
            await onSaveNow();
            setList(await listVersions(id));
          }}
        >
          Salvar versão agora
        </button>
        <ul className="mt-3 max-h-80 divide-y divide-base-300 overflow-auto">
          {list?.length === 0 && <li className="py-3 text-sm opacity-60">Nenhuma versão ainda.</li>}
          {list?.map((v) => (
            <li key={v.id} className="flex items-center gap-2 py-2 text-sm">
              <div className="flex-1">
                <div className="font-semibold">{v.label}</div>
                <div className="text-xs opacity-60">{new Date(v.at).toLocaleString("pt-BR")}</div>
              </div>
              <button className="btn btn-xs" onClick={() => onRestore(v)}>
                Restaurar
              </button>
            </li>
          ))}
        </ul>
        <div className="modal-action">
          <button className="btn btn-sm" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </InlineDialog>
  );
}
