"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ConfirmDialog, Modal } from "@/features/stagebook/components/modal";
import { addToCycle, createCycle, deleteCycle, updateCycle } from "../actions";
import { disconnectResources } from "../../connections/actions";
import { ResourcePicker } from "../../connections/components/resource-picker";
import { CYCLE_PRESETS, CYCLE_STATUSES, CYCLE_STATUS_META, type CycleStatus } from "../lib/cycle-core";
import type { ResourceKind } from "../../shared/resources";

const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

export function NewCycleButton() {
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: "", goal: "", startsOn: day(), endsOn: day(13), status: "ativo" as CycleStatus });
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      const r = await createCycle(v);
      if (!r.ok) return addToast(r.error, "error");
      setOpen(false);
      router.push(`/dashboard/engrena/ciclos/${r.data.id}`);
    });
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={() => setOpen(true)}>
        <Plus size={16} /> Novo ciclo
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Novo ciclo"
        description="Um período com um objetivo. Depois você junta tarefas, testes, eventos e páginas."
        footer={
          <div className="flex w-full justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" disabled={pending || !v.name.trim()} onClick={submit}>
              {pending && <Loader2 size={14} className="animate-spin" />} Criar ciclo
            </button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Sugestões">
          {CYCLE_PRESETS.map((p) => (
            <button key={p.name} type="button" className="btn btn-xs btn-ghost border border-base-300" onClick={() => setV({ ...v, name: p.name, goal: p.goal, endsOn: day(p.days - 1) })}>
              {p.name}
            </button>
          ))}
        </div>
        <div className="grid gap-2">
          <input className="input input-sm w-full" placeholder="Nome do ciclo" value={v.name} maxLength={100} onChange={(e) => setV({ ...v, name: e.target.value })} aria-label="Nome" />
          <textarea className="textarea textarea-sm w-full" rows={2} placeholder="Objetivo" value={v.goal} maxLength={1000} onChange={(e) => setV({ ...v, goal: e.target.value })} aria-label="Objetivo" />
          <div className="grid grid-cols-3 gap-2">
            <label className="form-control">
              <span className="mb-1 text-[11px] text-base-content/55">Início</span>
              <input type="date" className="input input-sm" value={v.startsOn} onChange={(e) => setV({ ...v, startsOn: e.target.value })} />
            </label>
            <label className="form-control">
              <span className="mb-1 text-[11px] text-base-content/55">Fim</span>
              <input type="date" className="input input-sm" value={v.endsOn} onChange={(e) => setV({ ...v, endsOn: e.target.value })} />
            </label>
            <label className="form-control">
              <span className="mb-1 text-[11px] text-base-content/55">Status</span>
              <select className="select select-sm" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as CycleStatus })}>
                {CYCLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {CYCLE_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function CycleEditor({
  cycle,
}: {
  cycle: { id: string; name: string; goal: string | null; startsOn: string; endsOn: string; status: CycleStatus; retrospective: string | null };
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [v, setV] = useState({ ...cycle, goal: cycle.goal ?? "", retrospective: cycle.retrospective ?? "" });
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const save = () =>
    start(async () => {
      const r = await updateCycle(cycle.id, { name: v.name, goal: v.goal, startsOn: v.startsOn, endsOn: v.endsOn, status: v.status, retrospective: v.retrospective });
      if (!r.ok) return addToast(r.error, "error");
      addToast("Ciclo salvo.", "success");
      router.refresh();
    });
  return (
    <div className="grid gap-2">
      <input className="input input-sm w-full" value={v.name} maxLength={100} onChange={(e) => setV({ ...v, name: e.target.value })} aria-label="Nome" />
      <textarea className="textarea textarea-sm w-full" rows={2} value={v.goal} maxLength={1000} placeholder="Objetivo" onChange={(e) => setV({ ...v, goal: e.target.value })} aria-label="Objetivo" />
      <div className="grid grid-cols-3 gap-2">
        <input type="date" className="input input-sm" value={v.startsOn} onChange={(e) => setV({ ...v, startsOn: e.target.value })} aria-label="Início" />
        <input type="date" className="input input-sm" value={v.endsOn} onChange={(e) => setV({ ...v, endsOn: e.target.value })} aria-label="Fim" />
        <select className="select select-sm" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as CycleStatus })} aria-label="Status">
          {CYCLE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {CYCLE_STATUS_META[s].label}
            </option>
          ))}
        </select>
      </div>
      <label className="form-control">
        <span className="mb-1 text-xs font-semibold text-base-content/60">Retrospectiva</span>
        <textarea className="textarea textarea-sm w-full" rows={4} maxLength={6000} value={v.retrospective} onChange={(e) => setV({ ...v, retrospective: e.target.value })} placeholder="O que funcionou, o que não funcionou e o que levar para o próximo ciclo." />
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn btn-neutral btn-sm gap-1.5" disabled={pending} onClick={save}>
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar
        </button>
        <button type="button" className="btn btn-ghost btn-sm gap-1.5 text-error" onClick={() => setConfirming(true)}>
          <Trash2 size={14} /> Excluir ciclo
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        title={`Excluir “${cycle.name}”?`}
        description="Só o ciclo é excluído; tarefas, testes e páginas continuam nas ferramentas."
        pending={pending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          start(async () => {
            const r = await deleteCycle(cycle.id);
            if (!r.ok) addToast(r.error, "error");
            else router.push("/dashboard/engrena/ciclos");
          })
        }
      />
    </div>
  );
}

export function AddToCycle({ cycleId, existing }: { cycleId: string; existing: string[] }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const kinds: ResourceKind[] = ["card", "board", "test", "event", "milestone", "document", "thinklab", "quickbrick", "decision", "journal", "asset"];
  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost gap-1.5 border border-base-300" onClick={() => setOpen(true)}>
        <Plus size={14} /> Adicionar ao ciclo
      </button>
      <ResourcePicker
        open={open}
        onClose={() => setOpen(false)}
        title="Adicionar ao ciclo"
        description="Tarefas, quadros, testes, eventos e páginas continuam onde estão."
        kinds={kinds}
        exclude={existing}
        pending={pending}
        onPick={({ resource }) =>
          start(async () => {
            const r = await addToCycle(cycleId, resource.kind, resource.id);
            if (!r.ok) return addToast(r.error, "error");
            setOpen(false);
            router.refresh();
          })
        }
      />
    </>
  );
}

export function RemoveFromCycle({ linkId, title }: { linkId: string; title: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-xs btn-square text-base-content/40 hover:text-error"
      disabled={pending}
      aria-label={`Tirar ${title} do ciclo`}
      onClick={() =>
        start(async () => {
          await disconnectResources(linkId);
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 size={12} className="animate-spin" /> : <X size={13} />}
    </button>
  );
}
