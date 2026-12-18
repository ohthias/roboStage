import { PageHeader, PageShell, HeaderStat } from "@/components/stage";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { loadTrama } from "@/features/engrena/connections/lib/trama.server";
import { TramaBody, TramaFiltersForm, ViewSwitch } from "@/features/engrena/connections/components/trama-view";

export const metadata = { title: "Trama · Engrena" };

type Search = { tipo?: string; relacao?: string; projeto?: string; temporada?: string; modalidade?: string; view?: string };

const one = (v: unknown) => (typeof v === "string" && v.length <= 80 ? v : undefined);

/** Trama: todas as conexões entre recursos do espaço, em mapa ou lista. */
export default async function TramaPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const filters = { kind: one(sp.tipo), relation: one(sp.relacao), project: one(sp.projeto), season: one(sp.temporada), modality: one(sp.modalidade) };
  const view = sp.view === "lista" ? "lista" : "mapa";
  const scope = await resolveStagebookScope();
  const { graph, ...options } = await loadTrama(scope, filters);
  const params = { tipo: filters.kind, relacao: filters.relation, projeto: filters.project, temporada: filters.season, modalidade: filters.modality };

  return (
    <PageShell width="full">
      <PageHeader
        kicker="Engrena"
        title="Tra"
        highlight="ma"
        highlightTone="secondary"
        sticker="gear"
        stickerTone="accent"
        description="Como as ideias, testes, tarefas e decisões da equipe se ligam. Passe o mouse num recurso para ver as conexões; clique para abrir."
        actions={<ViewSwitch base="/dashboard/engrena/trama" view={view} params={params} />}
      >
        <div className="flex flex-wrap gap-2">
          <HeaderStat label="recursos conectados" value={graph.nodes.length} filled />
          <HeaderStat label="conexões" value={graph.edges.length} />
        </div>
      </PageHeader>
      <TramaFiltersForm action="/dashboard/engrena/trama" filters={filters} options={options} view={view} />
      <TramaBody graph={graph} view={view} />
    </PageShell>
  );
}
