import { projectThread, notebookThread, testThread } from "../lib/thread";
import { attempt } from "../lib/blocks.server";
import { focusTest } from "../lib/focus.server";
import { loadNotebook } from "../lib/notebook.server";
import { dayLabel } from "../lib/time";
import { connectionsOf } from "@/features/engrena/connections/lib/links.server";
import type { ProjectSummary } from "@/features/engrena/projects/lib/projects.server";
import type { StagebookScope } from "@/features/stagebook/lib/scope";
import { ThreadView } from "./thread-view";

/* O topo da bancada dentro de cada ferramenta: o mesmo fio, com o que é dela. */

export async function TestLead({ scope, wanted }: { scope: StagebookScope; wanted: string | null }) {
  const data = await attempt("teste em foco", () => focusTest(scope, wanted));
  if (!data) return null;
  const { focus, others } = data;
  const items = (focus && !others.some((t) => t.id === focus.id) ? [focus, ...others] : others).map(({ id, name }) => ({ id, name }));
  return <ThreadView thread={testThread(focus, dayLabel)} picker={focus ? { label: "Trocar teste", param: "teste", current: focus.id, items } : undefined} />;
}

export async function NotebookLead({ scope, notebooks, wanted }: { scope: StagebookScope; notebooks: { id: string; name: string }[]; wanted: string | null }) {
  const id = notebooks.find((n) => n.id === wanted)?.id ?? notebooks[0]?.id;
  const notebook = id ? await attempt("caderno em foco", () => loadNotebook(scope, id)) : null;
  if (id && !notebook) return null;
  return <ThreadView thread={notebookThread(notebook, dayLabel)} picker={notebook ? { label: "Trocar caderno", param: "caderno", current: notebook.id, items: notebooks.slice(0, 12).map(({ id, name }) => ({ id, name })) } : undefined} />;
}

export async function ProjectLead({ scope, projects, wanted }: { scope: StagebookScope; projects: ProjectSummary[]; wanted: string | null }) {
  const project = projects.find((p) => p.id === wanted) ?? projects.find((p) => p.status === "ativo") ?? projects[0] ?? null;
  // A decisão aponta para o projeto ("decide sobre") em vez de ser contida por ele.
  const links = project ? ((await attempt("projeto em foco", () => connectionsOf(scope, "project", project.id))) ?? []) : [];
  const decisions = new Set(links.filter((l) => l.resource.kind === "decision").map((l) => l.resource.id)).size;
  return (
    <ThreadView
      thread={projectThread(project && { id: project.id, name: project.name, objectives: project.objectives, counts: { ...project.counts, decision: decisions } })}
      picker={project ? { label: "Trocar projeto", param: "projeto", current: project.id, items: projects.slice(0, 12).map(({ id, name }) => ({ id, name })) } : undefined}
    />
  );
}
