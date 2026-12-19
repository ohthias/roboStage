"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { searchLinkable } from "../actions";
import { RESOURCE_LABEL, type ResourceKind, type ResourceRef } from "../../shared/resources";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { RELATION_PRESETS, MAX_RELATION_LENGTH } from "../relations";

export type PickResult = { resource: ResourceRef; relation: string; note: string };

/**
 * Escolher um recurso do espaço (busca em todas as ferramentas ou só nas
 * pedidas). Com `withRelation`, também o tipo de relação e uma nota.
 */
export function ResourcePicker(props: PickerProps) {
  // O corpo só existe com o diálogo aberto: cada abertura começa do zero.
  return props.open ? <PickerBody {...props} /> : null;
}

type PickerProps = {
  open: boolean;
  onClose: () => void;
  onPick: (result: PickResult) => void;
  title: string;
  description?: string;
  kinds?: ResourceKind[];
  /** Chaves `tipo:id` que não podem ser escolhidas (já conectadas, o próprio recurso). */
  exclude?: string[];
  withRelation?: boolean;
  pending?: boolean;
};

function PickerBody({
  open,
  onClose,
  onPick,
  title,
  description,
  kinds,
  exclude = [],
  withRelation = false,
  pending = false,
}: PickerProps) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<ResourceRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ResourceRef | null>(null);
  const [relation, setRelation] = useState("relacionado");
  const [custom, setCustom] = useState("");
  const [note, setNote] = useState("");
  const req = useRef(0);
  const kindsKey = (kinds ?? []).join(",");

  useEffect(() => {
    const id = ++req.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      const result = await searchLinkable(q, kindsKey ? kindsKey.split(",") : undefined);
      if (id !== req.current) return;
      setLoading(false);
      setItems(result.ok ? result.data : []);
    }, 180);
    return () => clearTimeout(timer);
  }, [q, kindsKey]);

  const visible = items.filter((i) => !exclude.includes(`${i.kind}:${i.id}`));
  const finalRelation = relation === "__custom" ? custom.trim() || "relacionado" : relation;

  const confirm = (resource: ResourceRef) => onPick({ resource, relation: finalRelation, note });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="lg"
      footer={
        withRelation ? (
          <div className="flex w-full items-center justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={pending}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" disabled={!selected || pending} onClick={() => selected && confirm(selected)}>
              {pending && <Loader2 size={14} className="animate-spin" />} Conectar
            </button>
          </div>
        ) : undefined
      }
    >
      <label className="input input-sm mb-3 flex w-full items-center gap-2">
        {loading ? <Loader2 size={14} className="animate-spin opacity-50" /> : <Search size={14} className="opacity-50" />}
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar pelo nome…"
          className="grow"
          aria-label="Buscar recurso"
        />
      </label>
      <ul className="max-h-72 space-y-0.5 overflow-y-auto" role="listbox" aria-label="Recursos do espaço">
        {visible.length === 0 && !loading && (
          <li className="px-2 py-6 text-center text-sm text-base-content/50">{q ? "Nada encontrado neste espaço." : "Nenhum recurso para mostrar."}</li>
        )}
        {visible.map((item) => {
          const isSel = selected?.kind === item.kind && selected.id === item.id;
          return (
            <li key={`${item.kind}:${item.id}`}>
              <button
                type="button"
                role="option"
                aria-selected={isSel}
                disabled={pending}
                onClick={() => (withRelation ? setSelected(item) : confirm(item))}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-base-200 ${isSel ? "bg-base-200 ring-1 ring-primary/40" : ""}`}
              >
                <ResourceIcon kind={item.kind} emoji={item.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.title}</span>
                  <span className="block truncate text-xs text-base-content/50">
                    {RESOURCE_LABEL[item.kind]}
                    {item.context ? ` · ${item.context}` : ""}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {withRelation && (
        <div className="mt-4 grid gap-3 border-t border-base-300 pt-4 sm:grid-cols-2">
          <label className="form-control">
            <span className="mb-1 text-xs font-medium text-base-content/60">Tipo de relação</span>
            <select className="select select-sm w-full" value={relation} onChange={(e) => setRelation(e.target.value)}>
              {RELATION_PRESETS.filter((r) => r.id !== "contem").map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
              <option value="__custom">Outro (digitar)…</option>
            </select>
          </label>
          {relation === "__custom" ? (
            <label className="form-control">
              <span className="mb-1 text-xs font-medium text-base-content/60">Nome da relação</span>
              <input
                className="input input-sm w-full"
                value={custom}
                maxLength={MAX_RELATION_LENGTH}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="ex.: testado em"
              />
            </label>
          ) : (
            <label className="form-control">
              <span className="mb-1 text-xs font-medium text-base-content/60">Nota (opcional)</span>
              <input className="input input-sm w-full" value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="Por que estão ligados?" />
            </label>
          )}
        </div>
      )}
    </Modal>
  );
}
