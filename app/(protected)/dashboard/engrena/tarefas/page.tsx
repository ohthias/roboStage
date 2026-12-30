import { ToolFact, ToolHeader } from "@/components/kit/ToolPage";
import { EngrenaNav } from "@/features/engrena/shared/components/engrena-nav";
import Link from "next/link";
import { PageShell } from "@robostage/stageui";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listMyTasks, taskFilterOptions, type MyTask, type TaskFilters } from "@/features/engrena/overview/lib/my-tasks.server";
import { listProjects } from "@/features/engrena/projects/lib/projects.server";
import { EmptyHint, relativeDay } from "@/features/engrena/shared/components/ui";
import { ResourceIcon } from "@/features/engrena/shared/components/resource-icon";
import { ToolSelectBox, toolButton, toolGroup } from "@/components/kit";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export const metadata = { title: "Minhas tarefas · Engrena" };

type Search = { prioridade?: string; status?: string; projeto?: string; quadro?: string; tag?: string; prazo?: string; view?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const PRIORITY: Record<string, { label: string; cls: string }> = {
  urgente: { label: "Urgente", cls: "text-error" },
  alta: { label: "Alta", cls: "text-warning" },
  media: { label: "Média", cls: "text-base-content/60" },
  baixa: { label: "Baixa", cls: "text-base-content/45" },
};

function bucket(t: MyTask) {
  if (t.completedAt) return "Concluídas";
  if (!t.dueAt) return "Sem prazo";
  const d = new Date(t.dueAt);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.floor((d.getTime() - today.getTime()) / 86_400_000);
  if (diff < 0) return "Atrasadas";
  if (diff === 0) return "Hoje";
  if (diff <= 7) return "Próximos 7 dias";
  return "Depois";
}
const ORDER = ["Atrasadas", "Hoje", "Próximos 7 dias", "Depois", "Sem prazo", "Concluídas"];

/** Minhas tarefas: os cartões de todos os quadros, num só lugar (mesma fonte do Kanban). */
export default async function MyTasksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const scope = await resolveStagebookScope();
  const filters: TaskFilters = {
    priority: PRIORITY[sp.prioridade ?? ""] ? sp.prioridade : undefined,
    status: sp.status === "concluidas" || sp.status === "todas" ? sp.status : "abertas",
    project: UUID.test(sp.projeto ?? "") ? sp.projeto : undefined,
    board: UUID.test(sp.quadro ?? "") ? sp.quadro : undefined,
    tag: UUID.test(sp.tag ?? "") ? sp.tag : undefined,
    due: sp.prazo === "atrasadas" || sp.prazo === "semana" || sp.prazo === "sem-prazo" ? sp.prazo : undefined,
  };
  const [tasks, options, projects] = await Promise.all([listMyTasks(scope, filters), taskFilterOptions(scope), listProjects(scope)]);
  const view = sp.view === "linha" ? "linha" : "lista";
  const groups = ORDER.map((name) => ({ name, items: tasks.filter((t) => bucket(t) === name) })).filter((g) => g.items.length);
  const late = tasks.filter((t) => bucket(t) === "Atrasadas").length;

  // Linha do tempo: semanas a partir de hoje, cada tarefa no intervalo início → prazo.
  const dated = tasks.filter((t) => t.dueAt);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 7);
  const span = 42 * 86_400_000;
  const pos = (iso: string) => Math.min(100, Math.max(0, ((new Date(iso).getTime() - start.getTime()) / span) * 100));
  const qs = (patch: Partial<Search>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => !!e[1])).toString();
    return p ? `/dashboard/engrena/tarefas?${p}` : "/dashboard/engrena/tarefas";
  };

  return (
    <PageShell width="xl">
      <ToolHeader
        title="Minhas tarefas"
        description={scope.type === "team" ? "Os cartões atribuídos a você em todos os quadros da equipe." : "Os cartões de todos os seus quadros."}
        actions={
          <div className={toolGroup}>
            {[
              ["lista", "Lista"],
              ["linha", "Linha do tempo"],
            ].map(([id, label]) => (
              <Link key={id} href={qs({ view: id })} className={toolButton({ variant: view === id ? "primary" : "outline" })} aria-current={view === id ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </div>
        }
        nav={<EngrenaNav />}
      >
        <div className="flex gap-2">
          <ToolFact label="tarefas" value={tasks.length} />
          <ToolFact label="atrasadas" value={late} />
        </div>
      </ToolHeader>

      <form action="/dashboard/engrena/tarefas" className="flex flex-wrap items-end gap-2" role="search" aria-label="Filtrar tarefas">
        <input type="hidden" name="view" value={view} />
        {[
          { name: "status", label: "Status", value: filters.status, opts: [["abertas", "Abertas"], ["concluidas", "Concluídas"], ["todas", "Todas"]] },
          { name: "prioridade", label: "Prioridade", value: filters.priority ?? "", opts: [["", "Todas"], ...Object.entries(PRIORITY).map(([k, v]) => [k, v.label])] },
          { name: "prazo", label: "Prazo", value: filters.due ?? "", opts: [["", "Todos"], ["atrasadas", "Atrasadas"], ["semana", "Próximos 7 dias"], ["sem-prazo", "Sem prazo"]] },
          { name: "quadro", label: "Quadro", value: filters.board ?? "", opts: [["", "Todos"], ...options.boards.map((b) => [b.id, b.name])] },
          { name: "projeto", label: "Projeto", value: filters.project ?? "", opts: [["", "Todos"], ...projects.map((p) => [p.id, p.name])] },
          { name: "tag", label: "Tag", value: filters.tag ?? "", opts: [["", "Todas"], ...options.tags.map((t) => [t.id, t.name])] },
        ].map((f) => (
          <label key={f.name} className="flex flex-col">
            <span className="mb-1 text-xs font-medium text-base-content/75">{f.label}</span>
            <ToolSelectBox name={f.name} defaultValue={f.value} className="w-40">
              {f.opts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </ToolSelectBox>
          </label>
        ))}
        <ToolButton variant="secondary" type="submit">Filtrar</ToolButton>
        <Link href="/dashboard/engrena/tarefas" className={toolButton({ variant: "ghost" })}>
          Limpar
        </Link>
      </form>

      {tasks.length === 0 ? (
        <EmptyHint>{scope.type === "team" ? "Nenhuma tarefa atribuída a você com esses filtros." : "Nenhuma tarefa com esses filtros."}</EmptyHint>
      ) : view === "lista" ? (
        groups.map((g) => (
          <section key={g.name} aria-label={g.name}>
            <h2 className={`mb-2 text-lg font-black tracking-tight ${g.name === "Atrasadas" ? "text-error" : ""}`}>
              {g.name} · {g.items.length}
            </h2>
            <ul className="divide-y divide-base-300 rounded-2xl border border-base-300 bg-base-100">
              {g.items.map((t) => (
                <li key={t.id}>
                  <Link href={t.href} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm hover:bg-base-200/50">
                    <ResourceIcon kind="card" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-medium ${t.completedAt ? "line-through opacity-60" : ""}`}>{t.title}</span>
                      <span className="block truncate text-xs text-base-content/50">
                        {t.boardName} · {t.columnName}
                        {t.tags.length ? ` · ${t.tags.map((x) => x.name).join(", ")}` : ""}
                      </span>
                    </span>
                    <span className={`text-xs ${PRIORITY[t.priority]?.cls ?? ""}`}>{PRIORITY[t.priority]?.label ?? t.priority}</span>
                    <span className="w-24 text-right text-xs text-base-content/50">{t.dueAt ? relativeDay(t.dueAt) : "—"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-base-300 bg-base-100 p-4">
          <div className="relative mb-2 ml-48 h-5 min-w-[40rem] text-[10px] text-base-content/45">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className="absolute -translate-x-1/2" style={{ left: `${(i / 6) * 100}%` }}>
                {new Date(start.getTime() + i * 7 * 86_400_000).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
              </span>
            ))}
          </div>
          <ul className="space-y-1.5">
            {dated.map((t) => {
              const end = pos(t.dueAt!);
              const begin = t.startAt ? pos(t.startAt) : Math.max(0, end - 2);
              return (
                <li key={t.id} className="flex items-center gap-2">
                  <Link href={t.href} className="shrink-0 truncate text-xs hover:text-primary" style={{ width: "11.5rem" }}>
                    {t.title}
                  </Link>
                  <div className="relative h-5 min-w-[40rem] flex-1 rounded bg-base-200/60">
                    <span
                      className={`absolute top-1 h-3 rounded ${t.completedAt ? "bg-success/60" : bucket(t) === "Atrasadas" ? "bg-error/70" : "bg-[#D96936]/70"}`}
                      style={{ left: `${begin}%`, width: `${Math.max(1.5, end - begin)}%` }}
                      title={`${t.startAt ? new Date(t.startAt).toLocaleDateString("pt-BR") + " → " : ""}${new Date(t.dueAt!).toLocaleDateString("pt-BR")}`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {dated.length < tasks.length && <p className="mt-3 text-xs text-base-content/45">{tasks.length - dated.length} tarefa(s) sem prazo não aparecem na linha do tempo.</p>}
        </div>
      )}
    </PageShell>
  );
}
