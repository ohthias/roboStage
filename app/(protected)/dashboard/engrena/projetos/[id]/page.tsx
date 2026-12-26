import Link from "next/link";
import { PageShell } from "@robostage/stageui/platform/PageHeader";
import { notFound } from "next/navigation";
import { inArray } from "drizzle-orm";
import { Activity, ArrowLeft, Layers, ListChecks, Users } from "lucide-react";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { requireUuid, ValidationError } from "@/features/stagebook/lib/validation";
import { getTeamMembers } from "@/features/stagebook/lib/team-queries";
import { PinToggle } from "@/features/stagebook/components/pin-toggle";
import { getProject } from "@/features/engrena/projects/lib/projects.server";
import {
  MODALITY_LABEL,
  PROJECT_TABS,
  STATUS_META,
  isProjectTab,
  type ProjectTabId,
} from "@/features/engrena/projects/lib/project-core";
import { EditProjectButton } from "@/features/engrena/projects/components/project-form";
import {
  AddToProject,
  DeleteProjectButton,
  MembersEditor,
  ObjectivesEditor,
  RemoveFromProject,
  StatusQuickSet,
} from "@/features/engrena/projects/components/project-controls";
import { RESOURCE_LABEL, RESOURCE_PLURAL, type ResourceKind } from "@/features/engrena/shared/resources";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { EmptyHint, EngrenaKicker, ItemRow, Widget, relativeDay } from "@/features/engrena/shared/components/ui";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { CollaborationPanel } from "@/features/engrena/collaboration/components/collaboration-panel";
import { loadTrama } from "@/features/engrena/connections/lib/trama.server";
import { TramaBody, ViewSwitch } from "@/features/engrena/connections/components/trama-view";
import { PROJECT_RELATION } from "@/features/engrena/connections/relations";
import { ToolBadge } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { toolButton } from "@/components/kit";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    requireUuid(id);
    const project = await getProject(await resolveStagebookScope(), id);
    return { title: project ? `${project.name} · Projetos` : "Projeto" };
  } catch {
    return { title: "Projeto" };
  }
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; view?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  try {
    requireUuid(id);
  } catch (error) {
    if (error instanceof ValidationError) notFound();
    throw error;
  }
  const scope = await resolveStagebookScope();
  const project = await getProject(scope, id);
  if (!project) notFound();

  const tab: ProjectTabId = isProjectTab(sp.aba) ? sp.aba : "visao-geral";
  const base = `/dashboard/engrena/projetos/${id}`;
  const existing = project.resources.map((r) => `${r.kind}:${r.id}`);
  const candidates =
    scope.type === "team" ? (await getTeamMembers(scope.teamId, scope.role)).map((m) => ({ userId: m.userId, name: m.name })) : [];

  return (
    <PageShell width="full" density="compact" className="overflow-x-clip">
      <TrackVisit kind="project" id={project.id} />
      <nav aria-label="Trilha" className="text-xs text-base-content/55">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/dashboard/engrena" className="hover:text-primary">
              Engrena
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/dashboard/engrena/projetos" className="inline-flex items-center gap-1 hover:text-primary">
              <ArrowLeft size={11} /> Projetos
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="max-w-56 truncate font-medium text-base-content/75">
            {project.name}
          </li>
        </ol>
      </nav>

      <header className="flex flex-col gap-4 border-b border-base-300 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <ResourceIcon kind="project" emoji={project.icon} size="size-14" iconSize={26} />
          <div className="min-w-0">
            <EngrenaKicker>Projeto · {[MODALITY_LABEL[project.modality], project.season].filter(Boolean).join(" · ")}</EngrenaKicker>
            <h1 className="mt-1 break-words text-3xl font-black leading-tight tracking-tight">{project.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-base-content/55">
              <ToolBadge className={STATUS_META[project.status].tone}>{STATUS_META[project.status].label}</ToolBadge>
              <span>
                {project.total} {project.total === 1 ? "recurso" : "recursos"}
              </span>
              <span>· atualizado {relativeDay(project.updatedAt)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusQuickSet projectId={project.id} done={project.status === "concluido" || project.status === "arquivado"} />
          <EditProjectButton
            project={{
              id: project.id,
              name: project.name,
              description: project.description ?? "",
              icon: project.icon ?? "",
              modality: project.modality,
              season: project.season ?? "",
              status: project.status,
            }}
          />
          <PinToggle kind="project" resourceId={project.id} />
          <DeleteProjectButton projectId={project.id} name={project.name} />
        </div>
      </header>

      <nav aria-label="Seções do projeto" className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {PROJECT_TABS.map((t) => {
          const count = t.kinds.length ? project.resources.filter((r) => (t.kinds as readonly string[]).includes(r.kind)).length : null;
          return (
            <Link
              key={t.id}
              aria-current={tab === t.id ? "page" : undefined}
              href={t.id === "visao-geral" ? base : `${base}?aba=${t.id}`}
              className={toolButton({ variant: tab === t.id ? "primary" : "ghost", className: cn("shrink-0 gap-1.5", tab === t.id ? "" : "text-base-content/65") })}
            >
              {t.label}
              {count ? <ToolBadge className="h-4 px-1 text-[10px]">{count}</ToolBadge> : null}
            </Link>
          );
        })}
      </nav>

      {tab === "visao-geral" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Widget title="Sobre o projeto" Icon={Layers}>
              {project.description ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-base-content/75">{project.description}</p>
              ) : (
                <EmptyHint>Sem descrição. Use “Editar” para contar qual problema o projeto resolve.</EmptyHint>
              )}
              <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PROJECT_TABS.filter((t) => t.kinds.length).map((t) => {
                  const n = project.resources.filter((r) => (t.kinds as readonly string[]).includes(r.kind)).length;
                  return (
                    <Link key={t.id} href={`${base}?aba=${t.id}`} className="rounded-tl-xl rounded-br-xl border border-base-300 px-3 py-2 hover:border-[#D96936]/50">
                      <dd className="text-xl font-black leading-none">{n}</dd>
                      <dt className="stage-label mt-1 text-base-content/55">{t.label}</dt>
                    </Link>
                  );
                })}
              </dl>
            </Widget>
            <Widget title="Adicionados por último" Icon={Activity} href={`${base}?aba=atividades`} hrefLabel="Atividades">
              {project.resources.length === 0 ? (
                <EmptyHint>
                  Nada no projeto ainda. Adicione páginas, quadros, testes ou eventos existentes pelas abas — eles continuam nas ferramentas de origem.
                </EmptyHint>
              ) : (
                <ul className="space-y-0.5">
                  {project.resources.slice(0, 6).map((r) => (
                    <ItemRow key={r.linkId} href={r.href} leading={<ResourceIcon kind={r.kind} emoji={r.icon} />} title={r.title} context={RESOURCE_LABEL[r.kind]} trailing={relativeDay(r.addedAt)} />
                  ))}
                </ul>
              )}
            </Widget>
            <CollaborationPanel kind="project" id={project.id} />
          </div>
          <div className="space-y-4">
            <Widget title="Objetivos" Icon={ListChecks}>
              <ObjectivesEditor projectId={project.id} objectives={project.objectives} />
            </Widget>
            <Widget title="Responsáveis e participantes" Icon={Users}>
              <MembersEditor projectId={project.id} members={project.members} candidates={candidates} />
              {scope.type === "personal" && <p className="mt-2 text-xs text-base-content/45">No espaço pessoal o projeto é só seu.</p>}
            </Widget>
          </div>
        </div>
      )}

      {PROJECT_TABS.filter((t) => t.kinds.length && t.id === tab).map((t) => {
        const kinds = t.kinds as readonly ResourceKind[];
        const list = project.resources.filter((r) => kinds.includes(r.kind));
        return (
          <section key={t.id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-base-content/60">{kinds.map((k) => RESOURCE_PLURAL[k]).join(", ")} deste projeto.</p>
              <AddToProject projectId={project.id} tab={t.id} kinds={[...kinds]} existing={existing} />
            </div>
            {list.length === 0 ? (
              <EmptyHint>
                Nenhum item aqui ainda. “Adicionar existente” traz o que já está nas ferramentas sem duplicar; o item continua no lugar de origem.
              </EmptyHint>
            ) : (
              <ul className="grid gap-2 md:grid-cols-2">
                {list.map((r) => (
                  <li key={r.linkId} className="flex items-center gap-2 rounded-xl border border-base-300 bg-base-100 pr-2">
                    <Link href={r.href} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 hover:text-primary">
                      <ResourceIcon kind={r.kind} emoji={r.icon} size="size-9" iconSize={16} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{r.title}</span>
                        <span className="block truncate text-xs text-base-content/50">
                          {RESOURCE_LABEL[r.kind]}
                          {r.context ? ` · ${r.context}` : ""} · atualizado {relativeDay(r.updatedAt)}
                        </span>
                      </span>
                    </Link>
                    <RemoveFromProject linkId={r.linkId} title={r.title} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {tab === "conexoes" && <ProjectConnections projectId={project.id} view={sp.view === "lista" ? "lista" : "mapa"} base={`${base}?aba=conexoes`} />}

      {tab === "atividades" && <ProjectActivity project={project} />}
    </PageShell>
  );
}

async function ProjectConnections({ projectId, view, base }: { projectId: string; view: string; base: string }) {
  const scope = await resolveStagebookScope();
  const { graph } = await loadTrama(scope, { project: projectId });
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-base-content/60">
          O projeto e tudo que ele reúne, com as conexões entre esses recursos. A linha tracejada indica “faz parte do projeto”.
        </p>
        <ViewSwitch base={base.split("?")[0]} view={view} params={{ aba: "conexoes" }} />
      </div>
      <TramaBody graph={graph} view={view} />
      <ConnectionsPanel kind="project" id={projectId} hideRelations={[PROJECT_RELATION]} className="rounded-xl border border-base-300 px-4 py-3" />
    </section>
  );
}

async function ProjectActivity({ project }: { project: NonNullable<Awaited<ReturnType<typeof getProject>>> }) {
  const ids = [...new Set([project.createdBy, ...project.resources.map((r) => r.addedBy)])];
  const people = ids.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids)) : [];
  const name = (uid: string) => people.find((p) => p.id === uid)?.name ?? "Alguém";

  type Entry = { at: string; text: React.ReactNode; kind: ResourceKind };
  const entries: Entry[] = [
    { at: project.createdAt, kind: "project" as const, text: <><b>{name(project.createdBy)}</b> criou o projeto</> },
    ...project.resources.map((r): Entry => ({
      at: r.addedAt,
      kind: r.kind,
      text: (
        <>
          <b>{name(r.addedBy)}</b> adicionou {RESOURCE_LABEL[r.kind].toLowerCase()}{" "}
          <Link href={r.href} className="font-medium hover:text-primary hover:underline">
            {r.title}
          </Link>
        </>
      ),
    })),
    ...project.resources
      .filter((r) => new Date(r.updatedAt).getTime() - new Date(r.addedAt).getTime() > 60_000)
      .map((r): Entry => ({
        at: r.updatedAt,
        kind: r.kind,
        text: (
          <>
            <Link href={r.href} className="font-medium hover:text-primary hover:underline">
              {r.title}
            </Link>{" "}
            foi atualizado
          </>
        ),
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <ol className="relative space-y-3 border-l border-base-300 pl-5">
      {entries.map((e, i) => (
        <li key={i} className="relative text-sm">
          <span className="absolute -left-[31px] top-0">
            <ResourceIcon kind={e.kind} size="size-5" iconSize={10} />
          </span>
          <p>{e.text}</p>
          <p className="text-xs text-base-content/45">
            {new Date(e.at).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
          </p>
        </li>
      ))}
    </ol>
  );
}
