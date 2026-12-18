import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, PageShell } from "@/components/stage";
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
import { ProjectCard } from "@/features/engrena/projects/components/project-card";
import { EmptyHint } from "@/features/engrena/shared/components/ui";

export const metadata = { title: "Projetos · Engrena" };

type Search = { status?: string; modalidade?: string; temporada?: string };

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
      <PageHeader
        kicker="Engrena"
        title="Proje"
        highlight="tos"
        sticker="gear"
        stickerTone="accent"
        description="Espaços de desenvolvimento que reúnem páginas, quadros, testes, eventos e metas de uma mesma iniciativa — sem copiar nada."
        actions={
          <Suspense>
            <NewProjectButton />
          </Suspense>
        }
      />

      <form action="/dashboard/engrena/projetos" className="flex flex-wrap items-end gap-2" role="search" aria-label="Filtrar projetos">
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Status</span>
          <select name="status" defaultValue={sp.status ?? ""} className="select select-sm w-44">
            <option value="">Em andamento</option>
            <option value="todos">Todos</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Modalidade</span>
          <select name="modalidade" defaultValue={sp.modalidade ?? ""} className="select select-sm w-44">
            <option value="">Todas</option>
            {PROJECT_MODALITIES.map((m) => (
              <option key={m} value={m}>
                {MODALITY_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Temporada</span>
          <select name="temporada" defaultValue={sp.temporada ?? ""} className="select select-sm w-36">
            <option value="">Todas</option>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-sm btn-neutral">
          Filtrar
        </button>
        <Link href="/dashboard/engrena/projetos" className="btn btn-sm btn-ghost">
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
