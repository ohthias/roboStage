"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy, Ellipsis, Layers3, Plus, Trash2 } from "lucide-react";
import { ToolButton, ToolEmpty, ToolMenu } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { DIAGRAM_GROUPS, DIAGRAM_META, seasonName, type DiagramGroup, type NotebookDiagramDTO } from "@/features/quickbrick/notebook/lib/notebook";
import { DiagramIcon } from "./diagram-icon";
import { fmtDate } from "./upload";

const FILTERS = [["todos", "Todos"], ...Object.entries(DIAGRAM_GROUPS)] as [DiagramGroup | "todos", string][];

/** Os diagramas do caderno, por finalidade. O título abre; o menu copia ou exclui. */
export function DiagramList({ notebookId, diagrams, locked, onNew, onCopy, onDelete }: { notebookId: string; diagrams: NotebookDiagramDTO[]; locked: boolean; onNew: () => void; onCopy: (d: NotebookDiagramDTO) => void; onDelete: (id: string) => void }) {
  const [filter, setFilter] = useState<DiagramGroup | "todos">("todos");
  const count = (g: DiagramGroup | "todos") => (g === "todos" ? diagrams.length : diagrams.filter((d) => DIAGRAM_META[d.kind].group === g).length);
  // O grupo pode esvaziar depois de excluir: volta para todos em vez de mostrar nada.
  const current = count(filter) ? filter : "todos";
  const shown = diagrams.filter((d) => current === "todos" || DIAGRAM_META[d.kind].group === current);

  if (!diagrams.length)
    return (
      <ToolEmpty
        icon={<Layers3 />}
        title="Nenhum diagrama ainda"
        description="Comece pelo mapa de conexões: em cinco minutos ninguém mais pergunta qual motor vai em qual porta."
        action={
          !locked && (
            <ToolButton variant="primary" icon={<Plus />} onClick={onNew}>
              Novo diagrama
            </ToolButton>
          )
        }
      />
    );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filtrar diagramas" className="flex flex-wrap gap-1.5">
          {FILTERS.filter(([g]) => count(g)).map(([g, label]) => (
            <button key={g} type="button" aria-pressed={current === g} onClick={() => setFilter(g)} className={cn("min-h-8 rounded-md border px-3 text-sm font-medium", current === g ? "border-base-content bg-base-content text-base-100" : "border-base-300 hover:border-base-content/60")}>
              {label} <span className="tabular-nums">{count(g)}</span>
            </button>
          ))}
        </div>
        {!locked && (
          <ToolButton icon={<Plus />} onClick={onNew}>
            Novo diagrama
          </ToolButton>
        )}
      </div>
      <ul className="divide-y divide-base-300 border-y border-base-300">
        {shown.map((d) => {
          const meta = DIAGRAM_META[d.kind];
          return (
            <li key={d.id} className="relative flex items-center gap-4 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md text-white" style={{ background: meta.color }}>
                <DiagramIcon kind={d.kind} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <Link href={`/dashboard/quickbrick/${notebookId}/diagramas/${d.id}`} className="font-bold after:absolute after:inset-0 hover:underline">
                  {d.title}
                </Link>
                <span className="block text-sm text-base-content/80 [overflow-wrap:anywhere]">
                  {d.title !== meta.label && `${meta.label}. `}
                  {d.summary.replaceAll(" · ", ", ")}
                </span>
              </span>
              <span className="hidden shrink-0 text-right text-[13px] text-base-content/80 sm:block">
                {fmtDate(d.updatedAt)}
                {d.season && <span className="block">{seasonName(d.season) ?? d.season}</span>}
              </span>
              <span className="relative z-10 shrink-0 focus-within:z-20">
                <ToolMenu label="" title={`Ações de ${d.title}`} icon={<Ellipsis />} align="end" items={[{ label: "Copiar", icon: <Copy />, disabled: locked, onSelect: () => onCopy(d) }, "divider", { label: "Excluir", icon: <Trash2 />, danger: true, onSelect: () => onDelete(d.id) }]} />
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
