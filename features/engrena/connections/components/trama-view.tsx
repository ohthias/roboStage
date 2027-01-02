import Link from "next/link";
import { ArrowRight, List, Network } from "lucide-react";
import { RESOURCE_KINDS, RESOURCE_LABEL, RESOURCE_PLURAL } from "../../shared/resources";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { EmptyHint, relativeDay } from "../../shared/components/ui";
import { MODALITY_LABEL, PROJECT_MODALITIES } from "../../projects/lib/project-core";
import { relationLabel } from "../relations";
import type { TramaGraph } from "../lib/links.server";
import type { TramaFilters } from "../lib/trama.server";
import { TramaMap } from "./trama-map";
import { RemoveLinkButton } from "./remove-link";
import { ToolSelectBox, toolButton, toolGroup } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

type Options = {
  projects: Array<{ id: string; name: string }>;
  seasons: string[];
  relations: string[];
};

function qs(base: string, params: Record<string, string | undefined>) {
  const s = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1])).toString();
  return s ? `${base}?${s}` : base;
}

/** Filtros por GET: funcionam sem JavaScript e o link pode ser compartilhado. */
export function TramaFiltersForm({ action, filters, options, view, hideProject = false }: { action: string; filters: TramaFilters; options: Options; view: string; hideProject?: boolean }) {
  const relations = [...new Set([...options.relations, ...(filters.relation ? [filters.relation] : [])])];
  return (
    <form action={action} className="flex flex-wrap items-end gap-2" role="search" aria-label="Filtrar a Trama">
      <input type="hidden" name="view" value={view} />
      <label className="flex flex-col">
        <span className="mb-1 text-[11px] font-medium text-base-content/55">Tipo</span>
        <ToolSelectBox name="tipo" defaultValue={filters.kind ?? ""} className="w-40">
          <option value="">Todos</option>
          {RESOURCE_KINDS.map((k) => (
            <option key={k} value={k}>
              {RESOURCE_PLURAL[k]}
            </option>
          ))}
        </ToolSelectBox>
      </label>
      <label className="flex flex-col">
        <span className="mb-1 text-[11px] font-medium text-base-content/55">Relação</span>
        <ToolSelectBox name="relacao" defaultValue={filters.relation ?? ""} className="w-40">
          <option value="">Todas</option>
          {relations.map((r) => (
            <option key={r} value={r}>
              {relationLabel(r, "out")}
            </option>
          ))}
        </ToolSelectBox>
      </label>
      {!hideProject && (
        <>
          <label className="flex flex-col">
            <span className="mb-1 text-[11px] font-medium text-base-content/55">Projeto</span>
            <ToolSelectBox name="projeto" defaultValue={filters.project ?? ""} className="w-44">
              <option value="">Todos</option>
              {options.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </ToolSelectBox>
          </label>
          <label className="flex flex-col">
            <span className="mb-1 text-[11px] font-medium text-base-content/55">Temporada</span>
            <ToolSelectBox name="temporada" defaultValue={filters.season ?? ""} className="w-32">
              <option value="">Todas</option>
              {options.seasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </ToolSelectBox>
          </label>
          <label className="flex flex-col">
            <span className="mb-1 text-[11px] font-medium text-base-content/55">Modalidade</span>
            <ToolSelectBox name="modalidade" defaultValue={filters.modality ?? ""} className="w-40">
              <option value="">Todas</option>
              {PROJECT_MODALITIES.map((m) => (
                <option key={m} value={m}>
                  {MODALITY_LABEL[m]}
                </option>
              ))}
            </ToolSelectBox>
          </label>
        </>
      )}
      <ToolButton type="submit" variant="secondary">
        Filtrar
      </ToolButton>
      <Link href={qs(action, { view })} className={toolButton({ variant: "ghost" })}>
        Limpar
      </Link>
    </form>
  );
}

export function ViewSwitch({ base, view, params }: { base: string; view: string; params: Record<string, string | undefined> }) {
  const tabs = [
    { id: "mapa", label: "Mapa", Icon: Network },
    { id: "lista", label: "Lista", Icon: List },
  ];
  return (
    <div role="tablist" aria-label="Visualização" className={toolGroup}>
      {tabs.map((t) => (
        <Link
          key={t.id}
          role="tab"
          aria-selected={view === t.id}
          href={qs(base, { ...params, view: t.id })}
          className={toolButton({ variant: view === t.id ? "primary" : "outline", className: "gap-1.5" })}
        >
          <t.Icon size={14} /> {t.label}
        </Link>
      ))}
    </div>
  );
}

export function TramaList({ graph }: { graph: TramaGraph }) {
  const byKey = new Map(graph.nodes.map((n) => [`${n.kind}:${n.id}`, n]));
  return (
    <ul className="divide-y divide-base-300 rounded-2xl border border-base-300 bg-base-100">
      {graph.edges.map((e) => {
        const s = byKey.get(e.source)!;
        const t = byKey.get(e.target)!;
        return (
          <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
            <Link href={s.href} className="flex min-w-0 items-center gap-2 hover:text-primary">
              <ResourceIcon kind={s.kind} emoji={s.icon} size="size-6" iconSize={12} />
              <span className="min-w-0 max-w-64 truncate font-medium">{s.title}</span>
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#82927D]/15 px-2 py-0.5 text-xs text-[#56634F]" title={e.note ?? undefined}>
              {e.label} <ArrowRight size={11} />
            </span>
            <Link href={t.href} className="flex min-w-0 items-center gap-2 hover:text-primary">
              <ResourceIcon kind={t.kind} emoji={t.icon} size="size-6" iconSize={12} />
              <span className="min-w-0 max-w-64 truncate font-medium">{t.title}</span>
              <span className="hidden text-xs text-base-content/45 sm:inline">{RESOURCE_LABEL[t.kind]}</span>
            </Link>
            <span className="ml-auto text-xs text-base-content/40">{relativeDay(e.createdAt)}</span>
            <RemoveLinkButton linkId={e.id} label={`${s.title} → ${t.title}`} />
          </li>
        );
      })}
    </ul>
  );
}

export function TramaBody({ graph, view }: { graph: TramaGraph; view: string }) {
  if (graph.edges.length === 0) {
    return (
      <EmptyHint>
        Nenhuma conexão com esses filtros. Conecte recursos pelo painel “Conexões” nos documentos, testes e projetos, ou adicionando recursos a um
        projeto. As conexões são opcionais: crie só as que ajudam a equipe a entender o processo.
      </EmptyHint>
    );
  }
  return view === "lista" ? <TramaList graph={graph} /> : <TramaMap graph={graph} />;
}
