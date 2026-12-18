import Link from "next/link";
import { PageHeader, PageShell } from "@/components/stage";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { listProjects } from "@/features/engrena/projects/lib/projects.server";
import { RASTRO_TOOLS, RASTRO_TOOL_LABEL, loadRastro, rastroPeople, type RastroTool } from "@/features/engrena/timeline/lib/rastro.server";
import { RastroTimeline } from "@/features/engrena/timeline/components/rastro-timeline";

export const metadata = { title: "Rastro · Engrena" };

type Search = { pessoa?: string; ferramenta?: string; periodo?: string; projeto?: string };

const PERIODS = [7, 30, 90, 365];
const UUID = /^[0-9a-f-]{36}$/i;

/** Rastro: o que foi feito, por quem e quando — inclusive as decisões. */
export default async function RastroPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const scope = await resolveStagebookScope();
  const days = PERIODS.includes(Number(sp.periodo)) ? Number(sp.periodo) : 30;
  const tool = (RASTRO_TOOLS as readonly string[]).includes(sp.ferramenta ?? "") ? (sp.ferramenta as RastroTool) : undefined;
  const project = sp.projeto && UUID.test(sp.projeto) ? sp.projeto : undefined;
  const [people, projects] = await Promise.all([rastroPeople(scope), listProjects(scope)]);
  const person = people.some((p) => p.id === sp.pessoa) ? sp.pessoa : undefined;
  const entries = await loadRastro(scope, { days, tool, person, project: projects.some((p) => p.id === project) ? project : undefined });

  return (
    <PageShell>
      <PageHeader
        kicker="Engrena"
        title="Ras"
        highlight="tro"
        highlightTone="secondary"
        sticker="gear"
        stickerTone="accent"
        description="A evolução do trabalho: páginas editadas, testes executados, tarefas e metas concluídas, conexões e decisões. Para entender não só o que foi feito, mas como e por quê."
      />
      <form action="/dashboard/engrena/rastro" className="flex flex-wrap items-end gap-2" role="search" aria-label="Filtrar o Rastro">
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Pessoa</span>
          <select name="pessoa" defaultValue={person ?? ""} className="select select-sm w-44">
            <option value="">Todas</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name ?? "Sem nome"}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Ferramenta</span>
          <select name="ferramenta" defaultValue={tool ?? ""} className="select select-sm w-40">
            <option value="">Todas</option>
            {RASTRO_TOOLS.filter((t) => t !== "equipe" || scope.type === "team").map((t) => (
              <option key={t} value={t}>
                {RASTRO_TOOL_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Projeto</span>
          <select name="projeto" defaultValue={project ?? ""} className="select select-sm w-44">
            <option value="">Todos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="mb-1 text-[11px] font-medium text-base-content/55">Período</span>
          <select name="periodo" defaultValue={String(days)} className="select select-sm w-36">
            {PERIODS.map((d) => (
              <option key={d} value={d}>
                Últimos {d} dias
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-sm btn-neutral">
          Filtrar
        </button>
        <Link href="/dashboard/engrena/rastro" className="btn btn-sm btn-ghost">
          Limpar
        </Link>
      </form>
      <RastroTimeline entries={entries} />
    </PageShell>
  );
}
