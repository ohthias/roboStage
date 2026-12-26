import Link from "next/link";
import { RESOURCE_PLURAL, type ResourceKind } from "../../shared/resources";
import { ResourceIcon } from "../../shared/components/resource-icon";
import { relativeDay } from "../../shared/components/ui";
import { MODALITY_LABEL, STATUS_META } from "../lib/project-core";
import type { ProjectSummary } from "../lib/projects.server";
import { ToolBadge } from "@robostage/stageui/tool/Tool";
import { ToolProgress } from "@/components/kit";

export function ProjectCard({ project: p }: { project: ProjectSummary }) {
  const done = p.objectives.filter((o) => o.done).length;
  const counts = Object.entries(p.counts) as Array<[ResourceKind, number]>;
  return (
    <Link
      href={`/dashboard/engrena/projetos/${p.id}`}
      className="stage-paper group flex h-full flex-col rounded-tl-[1.75rem] rounded-br-[1.75rem] rounded-tr-lg rounded-bl-lg border border-base-300 bg-base-100 p-5 transition-all hover:-translate-y-0.5 hover:border-[#D96936]/50 motion-reduce:hover:translate-y-0"
    >
      <div className="flex items-start gap-3">
        <ResourceIcon kind="project" emoji={p.icon} size="size-11" iconSize={20} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-bold tracking-tight group-hover:text-primary">{p.name}</h2>
          <p className="truncate text-xs text-base-content/50">{[MODALITY_LABEL[p.modality], p.season].filter(Boolean).join(" · ")}</p>
        </div>
        <ToolBadge className={STATUS_META[p.status].tone}>{STATUS_META[p.status].label}</ToolBadge>
      </div>
      {p.description && <p className="mt-3 line-clamp-2 text-sm text-base-content/65">{p.description}</p>}
      {p.objectives.length > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <ToolProgress tone="success" className="h-1.5 flex-1" value={done} max={p.objectives.length} aria-label="Objetivos concluídos" />
          <span className="text-xs text-base-content/55">
            {done}/{p.objectives.length} objetivos
          </span>
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
        {counts.length === 0 ? (
          <span className="text-xs text-base-content/45">Nenhum recurso ainda</span>
        ) : (
          counts.map(([kind, n]) => (
            <span key={kind} className="inline-flex items-center gap-1 rounded-full border border-base-300 py-0.5 pl-0.5 pr-2 text-[11px] text-base-content/65" title={RESOURCE_PLURAL[kind]}>
              <ResourceIcon kind={kind} size="size-5" iconSize={10} /> {n}
            </span>
          ))
        )}
        <span className="ml-auto text-[11px] text-base-content/40">{relativeDay(p.updatedAt)}</span>
      </div>
    </Link>
  );
}
