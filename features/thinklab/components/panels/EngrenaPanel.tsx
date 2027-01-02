"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSpinner } from "@/components/kit";
import { searchLinkable } from "@/features/engrena/connections/actions";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { RESOURCE_LABEL, type ResourceRef } from "@/features/engrena/shared/resources";

/** Traz tarefas, testes, metas e páginas para a folha, e mostra onde o quadro já está ligado. */
export function EngrenaPanel({ boardId, onInsert, linked }: { boardId: string; onInsert: (ref: ResourceRef) => Promise<void>; /** Muda quando um vínculo novo nasce aqui. */ linked: number }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<ResourceRef[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const request = useRef(0);

  useEffect(() => {
    const n = ++request.current;
    const timer = setTimeout(async () => {
      const r = await searchLinkable(q).catch(() => ({ ok: false as const, error: "Sem conexão com o Engrena." }));
      if (n !== request.current) return;
      setError(r.ok ? null : r.error);
      setItems(r.ok ? r.data.filter((i) => !(i.kind === "thinklab" && i.id === boardId)) : []);
    }, 200);
    return () => clearTimeout(timer);
  }, [q, boardId]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="p-3 pb-2">
        <ToolInput icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tarefa, teste, meta, página" aria-label="Buscar no Engrena" autoFocus />
      </div>
      <p role="status" className="sr-only">
        {items ? (error ?? (items.length === 1 ? "1 resultado" : `${items.length} resultados`)) : ""}
      </p>
      <ul className="min-h-24 flex-1 overflow-auto px-2">
        {!items && (
          <li className="flex justify-center py-6">
            <ToolSpinner size="sm" aria-label="Buscando" />
          </li>
        )}
        {items?.length === 0 && <li role="none" className="px-2 py-6 text-center text-[13px] text-base-content/70">{error ?? (q ? "Nada com esse nome neste espaço." : "Este espaço ainda não tem nada para trazer.")}</li>}
        {items?.map((i) => {
          const key = `${i.kind}:${i.id}`;
          return (
            <li key={key}>
              <button
                type="button"
                disabled={!!adding}
                onClick={async () => {
                  setAdding(key);
                  await onInsert(i).finally(() => setAdding(null));
                }}
                className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-base-content/[0.06] focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
              >
                <ResourceIcon kind={i.kind} emoji={i.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold">{i.title}</span>
                  <span className="block truncate text-xs text-base-content/70">
                    {RESOURCE_LABEL[i.kind]}
                    {i.context ? `, ${i.context}` : ""}
                  </span>
                </span>
                {adding === key ? <ToolSpinner size="xs" /> : <Plus aria-hidden className="size-4 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60" />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="max-h-[45%] overflow-auto border-t border-base-300 p-3">
        <ConnectionsPanel key={linked} kind="thinklab" id={boardId} />
      </div>
    </div>
  );
}
