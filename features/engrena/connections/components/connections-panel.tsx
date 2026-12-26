"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Network, Plus, X } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { connectResources, disconnectResources, getConnections } from "../actions";
import type { Connection } from "../lib/links.server";
import { RESOURCE_LABEL, type ResourceKind } from "../../shared/resources";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { ResourcePicker } from "./resource-picker";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";

/**
 * Painel da Trama dentro de uma ferramenta: o que este recurso conecta e o que
 * o conecta, com navegação direta e criação de vínculo ali mesmo. Conectar é
 * opcional: o painel some num cantinho quando não há nada.
 */
export function ConnectionsPanel({
  kind,
  id,
  className = "",
  hideRelations = [],
}: {
  kind: ResourceKind;
  id: string;
  className?: string;
  /** Relações que a página já mostra de outro jeito (ex.: "contem" nos projetos). */
  hideRelations?: string[];
}) {
  const { addToast } = useToast();
  const [items, setItems] = useState<Connection[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [pending, start] = useTransition();

  const load = useCallback(() => {
    getConnections(kind, id).then((r) => setItems(r.ok ? r.data : []));
  }, [kind, id]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = (items ?? []).filter((c) => !hideRelations.includes(c.relation));
  const outgoing = visible.filter((c) => c.direction === "out");
  const incoming = visible.filter((c) => c.direction === "in");

  const remove = (linkId: string) =>
    start(async () => {
      const r = await disconnectResources(linkId);
      if (!r.ok) addToast(r.error, "error");
      load();
    });

  return (
    <section aria-label="Conexões da Trama" className={`no-print ${className}`}>
      <div className="mb-2 flex items-center gap-2">
        <Network size={15} className="text-[#D96936]" />
        <h2 className="flex-1 text-sm font-semibold text-base-content/70">
          {items === null ? "Conexões" : visible.length === 0 ? "Nenhuma conexão ainda" : `${visible.length} ${visible.length === 1 ? "conexão" : "conexões"} na Trama`}
        </h2>
        <ToolButton type="button" variant="ghost" size="xs" className="gap-1" onClick={() => setPicking(true)}>
          <Plus size={13} /> Conectar
        </ToolButton>
        <Link href="/dashboard/engrena/trama" className={toolButton({ variant: "ghost", size: "xs" })}>
          Ver Trama
        </Link>
      </div>

      {visible.length === 0 && items !== null && (
        <p className="text-xs text-base-content/50">
          Ligue esta {RESOURCE_LABEL[kind].toLowerCase()} a testes, tarefas, ideias ou decisões para entender o processo inteiro depois.
        </p>
      )}

      {[
        { title: "Conecta a", Icon: ArrowUpRight, list: outgoing },
        { title: "Conectado por", Icon: ArrowDownLeft, list: incoming },
      ].map(
        ({ title, Icon, list }) =>
          list.length > 0 && (
            <div key={title} className="mt-2">
              <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-base-content/40">
                <Icon size={11} /> {title}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {list.map((c) => (
                  <li
                    key={c.linkId}
                    className="group flex max-w-full items-center gap-2 rounded-full border border-base-300 bg-base-100 py-1 pl-1 pr-2 text-sm"
                    title={c.note ?? undefined}
                  >
                    <ResourceIcon kind={c.resource.kind} emoji={c.resource.icon} size="size-6" iconSize={12} />
                    <span className="text-[11px] text-base-content/45">{c.label}</span>
                    <Link href={c.resource.href} className="max-w-56 truncate font-medium hover:text-primary hover:underline">
                      {c.resource.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(c.linkId)}
                      disabled={pending}
                      className="rounded-full p-0.5 text-base-content/35 opacity-0 transition-opacity hover:text-error focus-visible:opacity-100 group-hover:opacity-100"
                      aria-label={`Remover conexão com ${c.resource.title}`}
                    >
                      <X size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}

      <ResourcePicker
        open={picking}
        onClose={() => setPicking(false)}
        title="Conectar na Trama"
        description="Escolha um recurso deste espaço e como ele se relaciona com este."
        withRelation
        pending={pending}
        exclude={[`${kind}:${id}`]}
        onPick={({ resource, relation, note }) =>
          start(async () => {
            const r = await connectResources({ sourceKind: kind, sourceId: id, targetKind: resource.kind, targetId: resource.id, relation, note });
            if (!r.ok) {
              addToast(r.error, "error");
              return;
            }
            setPicking(false);
            addToast(`Conectado a ${resource.title}.`, "success");
            load();
          })
        }
      />
    </section>
  );
}
