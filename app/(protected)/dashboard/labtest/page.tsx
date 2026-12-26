import { unavailable } from "@/features/account/components/UnavailableArea";
import Link from "next/link";
import { Layers, Plus, SearchX } from "lucide-react";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { HeaderStat, PageHeader, PageShell } from "@robostage/stageui/platform/PageHeader";
import { LabTestPager } from "@/features/labtest/components/LabTestPager";
import { LabTestCard } from "@/features/labtest/components/LabTestCard";
import { LabTestToolbar } from "@/features/labtest/components/LabTestToolbar";
import { LabTestFilters } from "@/features/labtest/components/LabTestFilters";
import { PersonalTransferButton } from "@/features/stagebook/components/transfer/personal-transfer-button";
import { ModeCards, type ModeSummary } from "@/features/labtest/components/home/ModeCards";
import { ContinueStrip } from "@/features/labtest/components/home/ContinueStrip";
import { StatusTabs } from "@/features/labtest/components/home/StatusTabs";
import { STATUS_META, normalizeStatus, type StatusKey } from "@/features/labtest/lib/catalog";
import {
  LIST_SORT_LABEL,
  activeListFilterCount,
  applyListFilters,
  listHref,
  modeMatches,
  parseListFilters,
  testCompetitionKey,
  type ListParams,
} from "@/features/labtest/lib/list-filters";
import { LABTEST_MODES } from "@/features/labtest/modes";
import { allModalities } from "@/features/labtest/competitions/registry";
import { getCompetitiveAccess } from "@/features/labtest/competitions/access.server";
import { getLatestExecutionScores, listTests } from "@/features/labtest/actions/create";
import { getResourcesTags } from "@/features/stagebook/actions/tags";
import { listMilestones } from "@/features/stagebook/actions/milestones";

const PAGE_SIZE = 9;

/** Resumo do que cada modo cobre (cartões de modo). */
const MODE_HIGHLIGHTS: Partial<Record<string, string[]>> = {
  calibrabot: ["Motores", "Giroscópio", "PID", "Kit Ciência e IA", "Presets da OBR"],
  custom: ["Parâmetros próprios", "Números, sim/não e texto", "Limites e obrigatórios", "Gráficos por parâmetro"],
};

/** Instante da requisição (página de servidor, renderizada a cada acesso). */
function requestTime() {
  return Date.now();
}

export default async function LabTestPage({
  searchParams,
}: {
  searchParams?: Promise<ListParams>;
}) {
  const blocked = await unavailable("labtest");
  if (blocked) return blocked;

  const [tests, access] = await Promise.all([listTests(), getCompetitiveAccess()]);
  const raw = (await searchParams) ?? {};
  // Só os parâmetros conhecidos seguem nos links (evita lixo na URL).
  const params: ListParams = {
    q: raw.q,
    modo: raw.modo,
    status: raw.status,
    temporada: raw.temporada,
    ordem: raw.ordem,
    novos: raw.novos,
    data: raw.data,
    de: raw.de,
    ate: raw.ate,
    visualizacao: raw.visualizacao,
    competicao: raw.competicao,
  };
  const viewMode = params.visualizacao === "grid" ? "grid" : "list";
  const filters = parseListFilters(params);
  const hasFilters = activeListFilterCount(filters) > 0;
  const filteredTests = applyListFilters(tests, filters);
  const seasons = [...new Set(tests.map((t) => t.season).filter((s): s is string => Boolean(s)))].sort();

  // Contagem por status com os demais filtros aplicados (para as abas).
  const withoutStatus = applyListFilters(tests, { ...filters, status: null });
  const statusCounts = Object.fromEntries(
    (Object.keys(STATUS_META) as StatusKey[]).map((key) => [
      key,
      withoutStatus.filter((t) => normalizeStatus(t.status) === key).length,
    ]),
  ) as Record<StatusKey, number>;

  const totalPages = Math.max(1, Math.ceil(filteredTests.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(Number(raw.pagina) || 1, 1), totalPages);
  const paginatedTests = filteredTests.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Tags e milestones universais dos testes exibidos nesta página
  // e pontos da última execução de cada um.
  const [tagsByTest, milestoneList, lastScores] = await Promise.all([
    getResourcesTags("labtest", paginatedTests.map((t) => t.id)),
    listMilestones(),
    getLatestExecutionScores(paginatedTests.filter((t) => t.executionCount > 0).map((t) => t.id)),
  ]);
  const milestoneById = new Map(milestoneList.map((m) => [m.id, m]));
  const labeledTests = paginatedTests.map((test) => ({
    ...test,
    tags: tagsByTest[test.id] ?? [],
    milestone: test.milestoneId ? (milestoneById.get(test.milestoneId) ?? null) : null,
    lastScore: lastScores[test.id] ?? null,
  }));
  // O primeiro teste da primeira página ganha destaque se já foi executado.
  const featuredId =
    filters.sort === "recente" && currentPage === 1 && labeledTests[0]?.lastExecutedAt ? labeledTests[0].id : null;

  /* ------------------------------------------------------------ resumos */

  const now = requestTime();
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const totalExecutions = tests.reduce((sum, t) => sum + t.executionCount, 0);
  const activeThisWeek = tests.filter((t) => t.lastExecutedAt && t.lastExecutedAt.getTime() >= weekAgo).length;
  const inProgress = tests.filter((t) => normalizeStatus(t.status) === "em_andamento").length;
  const neverRun = tests.filter((t) => t.executionCount === 0).length;

  const competitionCounts = new Map<string, number>();
  for (const t of tests) {
    const key = testCompetitionKey(t);
    if (key) competitionCounts.set(key, (competitionCounts.get(key) ?? 0) + 1);
  }

  const modes: ModeSummary[] = LABTEST_MODES.map((mode) => {
    const inMode = tests.filter((t) => modeMatches(t.mode, mode.filter));
    const active = filters.mode === mode.filter || (mode.filter === "calibrabot" && filters.mode === "individual");
    const modeParam = mode.filter === "runs" ? "competitivo" : mode.filter;
    return {
      key: mode.key,
      label: mode.label,
      description: mode.description,
      count: inMode.length,
      executions: inMode.reduce((sum, t) => sum + t.executionCount, 0),
      active,
      filterHref: listHref(params, {
        modo: active ? undefined : modeParam,
        competicao: undefined,
        pagina: undefined,
      }),
      createHref: `/dashboard/labtest/new?modo=${modeParam}`,
      ...(MODE_HIGHLIGHTS[mode.key] ? { highlights: MODE_HIGHLIGHTS[mode.key] } : {}),
      ...(mode.key === "competitive"
        ? {
            // Ligas ativas na conta; as que saíram só aparecem se ainda têm testes.
            competitions: allModalities()
              .filter(({ competition, modality }) => {
                const key = `${competition.id}/${modality.id}`;
                return access[key] || (competitionCounts.get(key) ?? 0) > 0;
              })
              .map(({ competition, modality }) => {
              const key = `${competition.id}/${modality.id}`;
              const on = filters.competition === key;
              return {
                key,
                name: modality.name,
                count: competitionCounts.get(key) ?? 0,
                active: on,
                href: listHref(params, {
                  modo: on ? params.modo : "competitivo",
                  competicao: on ? undefined : key,
                  pagina: undefined,
                }),
              };
            }),
          }
        : {}),
    };
  });

  // Testes abertos com atividade mais recente (a lista já vem nessa ordem).
  const continueTests = !hasFilters
    ? tests.filter((t) => !["concluido", "cancelado"].includes(normalizeStatus(t.status) ?? "")).slice(0, 3)
    : [];

  const clearHref = listHref({ visualizacao: params.visualizacao, ordem: params.ordem }, {});

  return (
    <PageShell width="full" className="min-h-full">
      <PageHeader
        kicker="Testes do robô"
        title="Lab"
        highlight="Test"
        description="Escolha um modo, filtre o que importa e acompanhe a evolução do robô a cada execução."
        sticker="gear"
        stickerTone="primary"
        actions={
          <>
            <PersonalTransferButton kind="labtest" />
            <LabTestToolbar counts={{ geral: tests.length, competitivo: tests.filter((t) => t.mode === "runs").length }} />
          </>
        }
      >
        {tests.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Resumo">
            <HeaderStat label={tests.length === 1 ? "teste" : "testes"} value={tests.length} filled />
            <HeaderStat label="em andamento" value={inProgress} />
            <HeaderStat label="ativos na semana" value={activeThisWeek} />
            <HeaderStat label={totalExecutions === 1 ? "execução" : "execuções"} value={totalExecutions} />
            {neverRun > 0 && <HeaderStat label="nunca executados" value={neverRun} />}
          </div>
        )}
      </PageHeader>

      <ModeCards modes={modes} />

      {currentPage === 1 && <ContinueStrip tests={continueTests} now={now} />}

      <section aria-labelledby="labtest-all" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="labtest-all" className="stage-label text-base-content/60">
            / Todos os testes
          </h2>
          {filteredTests.length > 0 && (
            <p className="text-xs text-base-content/50">Ordenados por {LIST_SORT_LABEL[filters.sort].toLowerCase()}</p>
          )}
        </div>

        <StatusTabs
          active={filters.status}
          counts={statusCounts}
          total={withoutStatus.length}
          hrefFor={(status) => listHref(params, { status: status ?? undefined, pagina: undefined })}
        />

        <LabTestFilters
          filters={filters}
          params={params}
          seasons={seasons}
          shown={filteredTests.length}
          total={tests.length}
          viewMode={viewMode}
        />

        {filteredTests.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-tl-2xl rounded-br-2xl border border-dashed border-base-300 bg-base-100 px-6 py-16 text-center motion-safe:animate-rise">
            {hasFilters ? <SearchX className="size-9 text-base-content/25" /> : <Layers className="size-9 text-base-content/25" />}
            <p className="text-sm font-semibold">{hasFilters ? "Nenhum teste com esses filtros" : "Nenhum teste criado ainda"}</p>
            <p className="max-w-sm text-xs text-base-content/55">
              {hasFilters
                ? "Tire um dos filtros acima ou limpe todos para ver os demais testes."
                : "Escolha um modo acima ou crie seu primeiro teste para começar a acompanhar os resultados."}
            </p>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              {hasFilters && (
                <Link href={clearHref} scroll={false} className={`${kit.btn} ${kit.sm}`}>
                  Limpar filtros
                </Link>
              )}
              <Link href="/dashboard/labtest/new" className={`${kit.btn} ${kit.sm} ${kit.primary}`}>
                <Plus />
                Novo teste
              </Link>
            </div>
          </div>
        ) : (
          <div className={viewMode === "grid" ? "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-3"}>
            {labeledTests.map((test, index) => (
              <LabTestCard key={test.id} test={test} viewMode={viewMode} featured={test.id === featuredId} index={index} />
            ))}
          </div>
        )}

        <LabTestPager page={currentPage} total={totalPages} params={params} />
      </section>
    </PageShell>
  );
}
