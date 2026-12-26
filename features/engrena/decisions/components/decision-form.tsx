"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ConfirmDialog } from "@/features/stagebook/components/modal";
import type { DecisionAlternative } from "@/db/schema";
import { createDecision, deleteDecision, updateDecision } from "../actions";
import { DECISION_STATUSES, DECISION_STATUS_META, MAX_ALTERNATIVES, type DecisionStatus } from "../lib/decision-core";
import { IconButton, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";

export type DecisionFormValues = {
  title: string;
  status: DecisionStatus;
  context: string;
  problem: string;
  alternatives: DecisionAlternative[];
  decision: string;
  justification: string;
  evidence: string;
  participants: string[];
  decidedOn: string;
};

export const EMPTY_DECISION: DecisionFormValues = {
  title: "",
  status: "decidida",
  context: "",
  problem: "",
  alternatives: [],
  decision: "",
  justification: "",
  evidence: "",
  participants: [],
  decidedOn: "",
};

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="form-control block">
      <span className="mb-1 block text-xs font-semibold text-base-content/70">{label}</span>
      {hint && <span className="mb-1.5 block text-[11px] text-base-content/45">{hint}</span>}
      {children}
    </label>
  );
}

/**
 * Formulário do registro de decisão: o mesmo para criar e editar. Os campos
 * seguem a ordem em que a equipe pensa: contexto → problema → alternativas →
 * decisão → por quê → evidências → quem participou.
 */
export function DecisionForm({
  id,
  initial,
  people,
  about,
  canDelete = false,
}: {
  id?: string;
  initial: DecisionFormValues;
  people: Array<{ id: string; name: string | null }>;
  about?: { kind: string; id: string };
  canDelete?: boolean;
}) {
  const router = useRouter();
  const { addToast } = useToast();
  const [v, setV] = useState<DecisionFormValues>(() => ({
    ...initial,
    title: initial.title ?? "",
    alternatives: initial.alternatives ?? [],
    participants: initial.participants ?? [],
  }));
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<DecisionFormValues>) => setV((cur) => ({ ...cur, ...patch }));
  const setAlt = (altId: string, patch: Partial<DecisionAlternative>) =>
    set({ alternatives: v.alternatives.map((a) => (a.id === altId ? { ...a, ...patch } : a)) });

  const submit = () =>
    start(async () => {
      const payload = { ...v, decidedOn: v.decidedOn || null };
      const r = id ? await updateDecision(id, payload) : await createDecision({ ...payload, about });
      if (!r.ok) {
        addToast(r.error, "error");
        return;
      }
      addToast(id ? "Decisão atualizada." : "Decisão registrada.", "success");
      if (!id && r.ok && r.data) router.push(`/dashboard/engrena/decisoes/${(r.data as { id: string }).id}`);
      else router.refresh();
    });

  const area = "textarea textarea-sm w-full leading-relaxed";

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_11rem_10rem]">
        <Field label="Título">
          <ToolInput className="w-full" required maxLength={160} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Trocar a roda dianteira por omni" />
        </Field>
        <Field label="Status">
          <ToolSelectBox className="w-full" value={v.status} onChange={(e) => set({ status: e.target.value as DecisionStatus })}>
            {DECISION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {DECISION_STATUS_META[s].label}
              </option>
            ))}
          </ToolSelectBox>
        </Field>
        <Field label="Data">
          <ToolInput type="date" className="w-full" value={v.decidedOn} onChange={(e) => set({ decidedOn: e.target.value })} />
        </Field>
      </div>

      <Field label="Contexto" hint="O que estava acontecendo? Etapa do projeto, prazos, restrições.">
        <textarea className={area} rows={3} maxLength={4000} value={v.context} onChange={(e) => set({ context: e.target.value })} />
      </Field>
      <Field label="Problema identificado">
        <textarea className={area} rows={3} maxLength={4000} value={v.problem} onChange={(e) => set({ problem: e.target.value })} placeholder="Ex.: o robô desvia 4 cm a cada 2 m na mesa" />
      </Field>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-base-content/70">Alternativas consideradas</legend>
        <ul className="grid gap-2">
          {v.alternatives.map((a) => (
            <li key={a.id} className={`rounded-xl border p-3 ${a.chosen ? "border-success/60 bg-success/5" : "border-base-300"}`}>
              <div className="flex items-center gap-2">
                <ToolInput className="flex-1" value={a.title} maxLength={160} onChange={(e) => setAlt(a.id, { title: e.target.value })} placeholder="Alternativa" aria-label="Alternativa" />
                <ToolButton
                  type="button"
                  size="xs" className={cn("gap-1", a.chosen ? "border-success/40 text-success hover:border-success hover:bg-success hover:text-success-content" : "")}
                  aria-pressed={a.chosen}
                  onClick={() => setAlt(a.id, { chosen: !a.chosen })}
                >
                  <Check size={12} /> {a.chosen ? "Escolhida" : "Escolher"}
                </ToolButton>
                <IconButton label={`Remover ${a.title || "alternativa"}`} icon={<X size={12} />} size="xs" type="button" onClick={() => set({ alternatives: v.alternatives.filter((x) => x.id !== a.id) })} />
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <ToolTextarea className="h-7 text-xs w-full" rows={2} value={a.pros} maxLength={1000} onChange={(e) => setAlt(a.id, { pros: e.target.value })} placeholder="Prós" aria-label="Prós" />
                <ToolTextarea className="h-7 text-xs w-full" rows={2} value={a.cons} maxLength={1000} onChange={(e) => setAlt(a.id, { cons: e.target.value })} placeholder="Contras" aria-label="Contras" />
              </div>
            </li>
          ))}
        </ul>
        {v.alternatives.length < MAX_ALTERNATIVES && (
          <ToolButton
            type="button"
            className="mt-2 gap-1"
            onClick={() => set({ alternatives: [...v.alternatives, { id: crypto.randomUUID(), title: "", pros: "", cons: "", chosen: false }] })}
          >
            <Plus size={14} /> Alternativa
          </ToolButton>
        )}
      </fieldset>

      <Field label="Decisão tomada">
        <textarea className={area} rows={3} maxLength={4000} value={v.decision} onChange={(e) => set({ decision: e.target.value })} />
      </Field>
      <Field label="Justificativa" hint="Por que esta e não as outras?">
        <textarea className={area} rows={3} maxLength={4000} value={v.justification} onChange={(e) => set({ justification: e.target.value })} />
      </Field>
      <Field label="Evidências" hint="Resultados, medições, links. Para ligar testes, páginas e arquivos, use as conexões abaixo.">
        <textarea className={area} rows={2} maxLength={4000} value={v.evidence} onChange={(e) => set({ evidence: e.target.value })} />
      </Field>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-base-content/70">Participantes</legend>
        <div className="flex flex-wrap gap-1.5">
          {people.map((p) => {
            const on = v.participants.includes(p.id);
            return (
              <ToolButton
                key={p.id}
                type="button"
                onClick={() => set({ participants: on ? v.participants.filter((x) => x !== p.id) : [...v.participants, p.id] })}
                size="xs" active={on}
              >
                {p.name ?? "Sem nome"}
              </ToolButton>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-2 border-t border-base-300 pt-4">
        <ToolButton type="submit" variant="primary" className="gap-1.5" disabled={pending || !v.title.trim()}>
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} {id ? "Salvar alterações" : "Registrar decisão"}
        </ToolButton>
        {id && canDelete && (
          <ToolButton type="button" variant="ghost" className="gap-1.5 text-error" onClick={() => setConfirming(true)}>
            <Trash2 size={14} /> Excluir
          </ToolButton>
        )}
      </div>
      {id && (
        <ConfirmDialog
          open={confirming}
          title="Excluir este registro de decisão?"
          description="O registro e as conexões dele somem. Os recursos ligados continuam."
          pending={pending}
          onCancel={() => setConfirming(false)}
          onConfirm={() =>
            start(async () => {
              const r = await deleteDecision(id);
              if (!r.ok) addToast(r.error, "error");
              else router.push("/dashboard/engrena/decisoes");
            })
          }
        />
      )}
    </form>
  );
}
