"use client";

import { useEffect, useState } from "react";
import { BookOpen, Copy, FolderOpen, Plus, Trash2 } from "lucide-react";
import { ToolButton, ToolDialog, ToolTabs } from "@/components/stage";
import { cn } from "@/components/stage/lib";
import { newId } from "@/features/quickbrick/gear-simulator/lib/graph";
import { EXAMPLES, buildExample, createProject } from "@/features/quickbrick/gear-simulator/lib/project";
import { deleteProject, listProjects, loadProject, saveProject, type ProjectSummary } from "@/features/quickbrick/gear-simulator/lib/storage";
import type { GearProject } from "@/features/quickbrick/gear-simulator/types";

export function ProjectsDialog({
  open,
  onClose,
  current,
  initialTab = "projects",
  onOpen,
  confirm,
}: {
  open: boolean;
  onClose: () => void;
  current: GearProject;
  initialTab?: "projects" | "examples";
  onOpen: (p: GearProject, message: string) => void;
  confirm: (o: { title: string; message?: React.ReactNode; confirmLabel?: string }) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<"projects" | "examples">(initialTab);
  const [items, setItems] = useState<ProjectSummary[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    // garante que o projeto atual apareça na lista com o nome e data mais recentes
    saveProject(current)
      .then(listProjects)
      .then((list) => alive && setItems(list));
    return () => {
      alive = false;
    };
  }, [open, current]);

  const refresh = () => listProjects().then(setItems);

  return (
    <ToolDialog open={open} onClose={onClose} size="md" title="Projetos" description="Tudo fica salvo neste navegador, sem cadastro. Exporte em JSON para levar para outro computador.">
      <ToolTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "projects", label: "Meus projetos", count: items?.length },
          { value: "examples", label: "Exemplos", count: EXAMPLES.length },
        ]}
      />
      {tab === "projects" ? (
        <div className="space-y-2 py-2">
          <ToolButton
            variant="primary"
            icon={<Plus />}
            onClick={() => {
              onOpen(createProject(), "Novo projeto criado.");
              onClose();
            }}
          >
            Novo projeto
          </ToolButton>
          {items === null ? (
            <p className="py-4 text-center text-base-content/50">Carregando…</p>
          ) : (
            <ul className="divide-y divide-base-300 rounded-md border border-base-300">
              {items.map((it) => (
                <li key={it.id} className={cn("flex items-center gap-2 px-2.5 py-2", it.id === current.id && "bg-primary/5")}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold">
                      {it.name} {it.id === current.id && <span className="text-[11px] font-normal text-primary">(aberto)</span>}
                    </p>
                    <p className="text-[11px] text-base-content/55">
                      {it.gears} engrenagem(ns) · {new Date(it.updatedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                  <ToolButton
                    size="xs"
                    icon={<FolderOpen />}
                    disabled={it.id === current.id}
                    onClick={async () => {
                      const p = await loadProject(it.id);
                      if (p) {
                        onOpen(p, `"${p.name}" aberto.`);
                        onClose();
                      }
                    }}
                  >
                    Abrir
                  </ToolButton>
                  <button
                    type="button"
                    className="rounded p-1.5 text-base-content/55 hover:bg-base-content/10"
                    aria-label={`Duplicar ${it.name}`}
                    title="Duplicar"
                    onClick={async () => {
                      const p = await loadProject(it.id);
                      if (!p) return;
                      const now = new Date().toISOString();
                      await saveProject({ ...p, id: newId("p"), name: `${p.name} (cópia)`, createdAt: now, updatedAt: now });
                      refresh();
                    }}
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="rounded p-1.5 text-base-content/55 hover:bg-error/10 hover:text-error disabled:opacity-30"
                    aria-label={`Excluir ${it.name}`}
                    title={it.id === current.id ? "Abra outro projeto para excluir este" : "Excluir"}
                    disabled={it.id === current.id}
                    onClick={async () => {
                      if (await confirm({ title: `Excluir "${it.name}"?`, message: "O projeto será apagado deste navegador. Não é possível desfazer.", confirmLabel: "Excluir" })) {
                        await deleteProject(it.id);
                        refresh();
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <ul className="grid gap-2 py-2 sm:grid-cols-2">
          {EXAMPLES.map((ex) => (
            <li key={ex.id}>
              <button
                type="button"
                className="flex h-full w-full flex-col gap-1 rounded-lg border border-base-300 p-3 text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => {
                  const p = buildExample(ex.id);
                  if (p) {
                    onOpen(p, `Exemplo "${ex.title}" carregado como um novo projeto.`);
                    onClose();
                  }
                }}
              >
                <span className="flex items-center gap-1.5 text-[13px] font-bold">
                  <BookOpen size={14} className="text-primary" /> {ex.title}
                </span>
                <span className="text-[12px] text-base-content/65">{ex.description}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </ToolDialog>
  );
}
