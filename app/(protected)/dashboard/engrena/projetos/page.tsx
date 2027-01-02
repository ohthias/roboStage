import { ToolHeader } from "@/components/kit/ToolPage";
import { EngrenaNav } from "@/features/engrena/shared/components/engrena-nav";
import Link from "next/link";
import { Suspense } from "react";
import { PageShell, SkeletonBlock } from "@robostage/stageui";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listProjects } from "@/features/engrena/projects/lib/projects.server";
import {
  MODALITY_LABEL,
  OPEN_STATUSES,
  PROJECT_MODALITIES,
  PROJECT_STATUSES,
  STATUS_META,
  type ProjectStatus,
} from "@/features/engrena/projects/lib/project-core";
import { NewProjectButton } from "@/features/engrena/projects/components/project-form";
import { ProjectLead } from "@/features/bench/components/tool-leads";
import { ProjectCard } from "@/features/engrena/projects/components/project-card";
import { EmptyHint } from "@/features/engrena/shared/components/ui";
import { ToolSelectBox, toolButton } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export const metadata = { title: "Projetos · Engrena" };

type Search = { status?: string; modalidade?: string; temporada?: string; projeto?: string };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const scope = await resolveStagebookScope();
  const statusFilter: ProjectStatus[] | undefined =
    sp.status === "todos" ? undefined : (PROJECT_STATUSES as readonly string[]).includes(sp.status ?? "") ? [sp.status as ProjectStatus] : OPEN_STATUSES;
  const all = await listProjects(scope);
  const projects = all.filter(
    (p) =>
      (!statusFilter || statusFilter.includes(p.status)) &&
      (!sp.modalidade || p.modality === sp.modalidade) &&
      (!sp.temporada || p.season === sp.temporada),
  );
  const seasons = [...new Set(all.map((p) => p.season).filter((s): s is string => !!s))].sort();

  return (
    <PageShell width="full">
      <ToolHeader
        title="Projetos"
        description="Páginas, quadros, testes, eventos e metas da mesma iniciativa, reunidos sem copiar nada."
        actions={
          <Suspense>
            <NewProjectButton />
          </Suspense>
        }
        nav={<EngrenaNav />}
      />

      {!sp.status && !sp.modalidade && !sp.temporada && (
        <Suspense fallback={<SkeletonBlock className="h-56" />}>
          <ProjectLead scope={scope} projects={all.filter((p) => OPEN_STATUSES.includes(p.status))} wanted={sp.projeto ?? null} />
        </Suspense>
      )}

      <form action="/dashboard/engrena/projetos" className="flex flex-wrap items-end gap-2" role="search" aria-label="Filtrar projetos">
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/75">Status</span>
          <ToolSelectBox name="status" defaultValue={sp.status ?? ""} className="w-44">
            <option value="">Em andamento</option>
            <option value="todos">Todos</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/75">Modalidade</span>
          <ToolSelectBox name="modalidade" defaultValue={sp.modalidade ?? ""} className="w-44">
            <option value="">Todas</option>
            {PROJECT_MODALITIES.map((m) => (
              <option key={m} value={m}>
                {MODALITY_LABEL[m]}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/75">Temporada</span>
          <ToolSelectBox name="temporada" defaultValue={sp.temporada ?? ""} className="w-36">
            <option value="">Todas</option>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <ToolButton type="submit" variant="secondary">
          Filtrar
        </ToolButton>
        <Link href="/dashboard/engrena/projetos" className={toolButton({ variant: "ghost" })}>
          Limpar
        </Link>
        <span className="ml-auto self-center text-xs text-base-content/50">
          {projects.length} de {all.length} {all.length === 1 ? "projeto" : "projetos"}
        </span>
      </form>

      {projects.length === 0 ? (
        <EmptyHint>
          {all.length === 0
            ? "Nenhum projeto neste espaço ainda. Comece por um modelo (design do robô, inovação, programação, competição) ou em branco."
            : "Nenhum projeto com esses filtros."}
        </EmptyHint>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <ProjectCard project={p} />
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
