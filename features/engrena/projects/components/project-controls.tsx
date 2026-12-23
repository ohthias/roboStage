"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Trash2, UserMinus, UserPlus, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ConfirmDialog } from "@/features/stagebook/components/modal";
import { createDocument } from "@/features/stagebook/documents/actions/documents";
import { createBoard } from "@/features/stagebook/kanban/actions/boards";
import type { ProjectObjective } from "@/db/schema";
import { addResourceToProject, deleteProject, setProjectMember, updateProject } from "../actions";
import { disconnectResources } from "../../connections/actions";
import { ResourcePicker } from "../../connections/components/resource-picker";
import type { ResourceKind } from "../../shared/resources";

function useRun() {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string } | void>, done?: () => void) =>
    start(async () => {
      const result = await fn();
      if (result && !result.ok) {
        addToast(result.error ?? "Não foi possível concluir a ação.", "error");
        return;
      }
      done?.();
      router.refresh();
    });
  return { run, pending, router, addToast };
}

/** Objetivos do projeto: marcar, renomear, acrescentar e remover. */
export function ObjectivesEditor({ projectId, objectives }: { projectId: string; objectives: ProjectObjective[] }) {
  const { run, pending } = useRun();
  const [draft, setDraft] = useState("");
  const save = (next: ProjectObjective[]) => run(() => updateProject(projectId, { objectives: next }));
  const done = objectives.filter((o) => o.done).length;

  return (
    <div>
      {objectives.length > 0 && (
        <div className="mb-3 flex items-center gap-2">
          <progress className="progress progress-success h-1.5 flex-1" value={done} max={objectives.length} aria-label="Objetivos concluídos" />
          <span className="text-xs text-base-content/55">
            {done}/{objectives.length}
          </span>
        </div>
      )}
      <ul className="space-y-1">
        {objectives.map((o) => (
          <li key={o.id} className="group flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-base-200/60">
            <input
              type="checkbox"
              className="checkbox checkbox-sm checkbox-success"
              checked={o.done}
              disabled={pending}
              onChange={() => save(objectives.map((x) => (x.id === o.id ? { ...x, done: !x.done } : x)))}
              aria-label={o.text}
            />
            <span className={`flex-1 text-sm ${o.done ? "text-base-content/45 line-through" : ""}`}>{o.text}</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs btn-square opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => save(objectives.filter((x) => x.id !== o.id))}
              disabled={pending}
              aria-label={`Remover objetivo ${o.text}`}
            >
              <X size={12} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          save([...objectives, { id: crypto.randomUUID(), text: draft.trim(), done: false }]);
          setDraft("");
        }}
      >
        <input className="input input-sm flex-1" value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} placeholder="Novo objetivo" aria-label="Novo objetivo" />
        <button type="submit" aria-label="Adicionar objetivo" className="btn btn-sm btn-ghost border border-base-300" disabled={pending || !draft.trim()}>
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
        </button>
      </form>
    </div>
  );
}

type Person = { userId: string; name: string | null; role?: string };

/** Responsáveis e participantes (só membros da equipe). */
export function MembersEditor({
  projectId,
  members,
  candidates,
}: {
  projectId: string;
  members: Array<Person & { role: string }>;
  candidates: Person[];
}) {
  const { run, pending } = useRun();
  const [adding, setAdding] = useState("");
  const free = candidates.filter((c) => !members.some((m) => m.userId === c.userId));

  return (
    <div>
      <ul className="space-y-1">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-2 text-sm">
            <span className="flex size-7 items-center justify-center rounded-full bg-base-200 text-xs font-semibold" aria-hidden="true">
              {(m.name ?? "?").slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 truncate">{m.name ?? "Sem nome"}</span>
            <select
              className="select select-xs w-32"
              value={m.role}
              disabled={pending || candidates.length === 0}
              onChange={(e) => run(() => setProjectMember(projectId, m.userId, e.target.value as "responsavel" | "participante"))}
              aria-label={`Papel de ${m.name ?? "membro"}`}
            >
              <option value="responsavel">Responsável</option>
              <option value="participante">Participante</option>
            </select>
            {candidates.length > 0 && (
              <button type="button" className="btn btn-ghost btn-xs btn-square" disabled={pending} onClick={() => run(() => setProjectMember(projectId, m.userId, null))} aria-label={`Tirar ${m.name ?? "membro"} do projeto`}>
                <UserMinus size={13} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {free.length > 0 && (
        <div className="mt-3 flex gap-2">
          <select className="select select-sm flex-1" value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Adicionar pessoa ao projeto">
            <option value="">Adicionar pessoa…</option>
            {free.map((c) => (
              <option key={c.userId} value={c.userId}>
                {c.name ?? c.userId}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-sm btn-ghost border border-base-300"
            disabled={!adding || pending}
            onClick={() => run(() => setProjectMember(projectId, adding, "participante"), () => setAdding(""))}
            aria-label="Adicionar"
          >
            <UserPlus size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

const CREATE_IN_PROJECT: Partial<Record<string, { label: string; done: string; create: () => Promise<{ ok: true; data: { id: string } } | { ok: false; error: string }>; kind: ResourceKind }>> = {
  documentacao: { label: "Nova página", done: "Página criada no projeto.", kind: "document", create: () => createDocument(null, null) },
  tarefas: { label: "Novo quadro", done: "Quadro criado no projeto.", kind: "board", create: () => createBoard("Novo quadro") },
};

/** Adicionar recursos existentes (ou criar um novo já dentro do projeto). */
export function AddToProject({
  projectId,
  tab,
  kinds,
  existing,
}: {
  projectId: string;
  tab: string;
  kinds: ResourceKind[];
  existing: string[];
}) {
  const { run, pending, addToast } = useRun();
  const [open, setOpen] = useState(false);
  const creator = CREATE_IN_PROJECT[tab];

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-sm btn-ghost gap-1.5 border border-base-300" onClick={() => setOpen(true)}>
        <Plus size={14} /> Adicionar existente
      </button>
      {creator && (
        <button
          type="button"
          className="btn btn-sm btn-ghost gap-1.5 border border-base-300"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const created = await creator.create();
              if (!created.ok) return created;
              const linked = await addResourceToProject(projectId, creator.kind, created.data.id);
              if (linked.ok) addToast(creator.done, "success");
              return linked;
            })
          }
        >
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} {creator.label}
        </button>
      )}
      <ResourcePicker
        open={open}
        onClose={() => setOpen(false)}
        title="Adicionar ao projeto"
        description="O recurso continua onde está; o projeto só passa a reuni-lo."
        kinds={kinds}
        exclude={existing}
        pending={pending}
        onPick={({ resource }) => run(() => addResourceToProject(projectId, resource.kind, resource.id), () => setOpen(false))}
      />
    </div>
  );
}

export function RemoveFromProject({ linkId, title }: { linkId: string; title: string }) {
  const { run, pending } = useRun();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-xs btn-square text-base-content/40 hover:text-error"
      disabled={pending}
      onClick={() => run(() => disconnectResources(linkId))}
      aria-label={`Tirar ${title} do projeto`}
      title="Tirar do projeto (o recurso não é apagado)"
    >
      {pending ? <Loader2 size={12} className="animate-spin" /> : <X size={13} />}
    </button>
  );
}

export function DeleteProjectButton({ projectId, name }: { projectId: string; name: string }) {
  const { run, pending, router } = useRun();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost btn-square text-error" onClick={() => setOpen(true)} aria-label="Excluir projeto">
        <Trash2 size={15} />
      </button>
      <ConfirmDialog
        open={open}
        title={`Excluir “${name}”?`}
        description="Só o projeto é excluído. Páginas, quadros, testes e eventos continuam nas ferramentas, apenas deixam de estar reunidos aqui."
        pending={pending}
        onCancel={() => setOpen(false)}
        onConfirm={() => run(() => deleteProject(projectId), () => router.push("/dashboard/engrena/projetos"))}
      />
    </>
  );
}

export function StatusQuickSet({ projectId, done }: { projectId: string; done: boolean }) {
  const { run, pending } = useRun();
  if (done) return null;
  return (
    <button type="button" className="btn btn-sm btn-ghost gap-1.5 border border-base-300" disabled={pending} onClick={() => run(() => updateProject(projectId, { status: "concluido" }))}>
      <Check size={14} /> Concluir
    </button>
  );
}
