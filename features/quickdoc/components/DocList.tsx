"use client";

import { useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { IconButton, ToolButton, useToolConfirm } from "@robostage/stageui";
import type { DocDraft, DocTemplate } from "@/features/quickdoc/types";
import { docName } from "@/features/quickdoc/lib/values";
import { DOC_ICONS } from "./icons";

export type SavedDoc = { template: DocTemplate; draft: DocDraft };

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
const FIRST = 4;

/** Documentos guardados neste navegador, do mais recente para o mais antigo. */
export function DocList({ docs, onOpen, onDuplicate, onDelete }: { docs: SavedDoc[]; onOpen: (d: DocDraft) => void; onDuplicate: (d: DocDraft) => void; onDelete: (d: DocDraft) => void }) {
  const [all, setAll] = useState(false);
  const { confirm, dialog } = useToolConfirm();
  const ask = async ({ template, draft }: SavedDoc) => {
    if (await confirm({ title: "Excluir este documento?", message: `“${docName(template, draft.values)}” sai deste navegador e não dá para recuperar.`, confirmLabel: "Excluir" })) onDelete(draft);
  };
  return (
    <section aria-labelledby="qd-docs">
      <h2 id="qd-docs" className="mb-2 text-lg font-black tracking-tight">
        Seus documentos
      </h2>
      <ul className="divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
        {(all ? docs : docs.slice(0, FIRST)).map((d) => {
          const Icon = DOC_ICONS[d.template.icon];
          const name = docName(d.template, d.draft.values);
          return (
            <li key={d.draft.id} className="flex items-center gap-1 pr-2">
              <button type="button" onClick={() => onOpen(d.draft)} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left hover:bg-base-200/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
                <Icon className="size-4 shrink-0 text-base-content/60" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
                <span className="hidden shrink-0 text-xs tabular-nums text-base-content/60 sm:inline">{when(d.draft.updatedAt)}</span>
              </button>
              <IconButton label={`Duplicar ${name}`} icon={<Copy />} size="xs" onClick={() => onDuplicate(d.draft)} />
              <IconButton label={`Excluir ${name}`} icon={<Trash2 />} size="xs" onClick={() => void ask(d)} />
            </li>
          );
        })}
      </ul>
      {docs.length > FIRST && (
        <ToolButton variant="ghost" className="mt-1.5" onClick={() => setAll(!all)}>
          {all ? "Mostrar menos" : `Mostrar todos (${docs.length})`}
        </ToolButton>
      )}
      {dialog}
    </section>
  );
}
