"use client";
import { asset } from "@/lib/assets";

import { useEffect, useMemo, useState } from "react";
import { loadSeasonMissions } from "@/lib/data/missions-client";
import { useChartTheme } from "../charts/chart-theme";
import Image from "next/image";
import Link from "next/link";
import { Award, BarChart3, Disc3, Grid3x3, Hash, ListChecks, Target, TrendingUp, Trophy } from "lucide-react";
import type { ChartTheme } from "../charts/chart-theme";
import { ChartEmpty, ChartPanel, type SeriesChartType } from "../charts/chart-panel";
import { InlineAlert, Panel, Segmented, ToolBadge, ToolEmpty } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import type { Tone } from "@robostage/stageui/lib";
import { riseDelay } from "../shared";
import { FllMissionGrid, FllMissionRanking, FllMissionTable } from "../fll/FllMissionViews";
import { fllEntryScore, fllMissionStats, missionsForTest } from "@/features/labtest/lib/fll-analysis";

import type { TestEntry } from "@/features/labtest/types";
import {
  getSubMissionKey,
  scoreFllMission,
  scoreFllSubMission,
  type FllMissionDefinition,
  type FllSubMissionDefinition,
} from "@/features/labtest/lib/fll";
import type { AccentColor } from "@/features/labtest/lib/modes";
import {
  buildExecutionRows,
  formatNumber,
  type ChartSeries,
} from "@/features/labtest/lib/chart-data";
import { StatCard } from "../shared";
import { SeriesChartPanel } from "../charts/SeriesChart";
import { CategoryChartPanel, type CategoryDatum } from "../charts/CategoryChart";

interface FllRunsAnalysisProps {
  entries: TestEntry[];
  accent: AccentColor;
  /** Missões do teste (null = carregando). */
  missions: FllMissionDefinition[] | null;
  loadFailed?: boolean;
  theme: ChartTheme;
  fileName: string;
  executeHref?: string;
  /** Partes escondidas (embeds do Stagebook): stats, score, ranking, table, grid, answers. */
  hiddenSections?: string[];
  /** Tipo inicial do gráfico de pontuação (embeds do Stagebook). */
  seriesType?: SeriesChartType;
}

type FllRunsChartsProps =
  | FllRunsAnalysisProps
  /** Uso antigo (relatório/embeds): carrega as missões da temporada sozinho. */
  | {
      season: string;
      entries: TestEntry[];
      accent: AccentColor;
      missionIds?: unknown;
      fileName?: string;
      hiddenSections?: string[];
      seriesType?: SeriesChartType;
    };

type Definition = FllMissionDefinition | FllSubMissionDefinition;

/** Rótulo da opção marcada. As respostas guardam o ÍNDICE da opção. */
function optionLabel(definition: Definition, index: number): string {
  const options = definition.type?.slice(1) ?? [];
  const label = options[index];

  if (label !== null && label !== undefined) return String(label);
  if (options.every((option) => option === null || option === undefined)) {
    return index === 0 ? "Não" : "Sim";
  }
  return `Opção ${index + 1}`;
}

/**
 * Um gráfico para a missão (ou sub-missão): "switch" vira distribuição das
 * respostas (pizza/rosca/barras); "range" vira evolução da quantidade marcada
 * por execução. O tooltip mostra a resposta E os pontos que ela valeu.
 */
function DefinitionChart({
  name,
  definition,
  entries,
  answerOf,
  pointsOf,
}: {
  name: string;
  definition: Definition;
  entries: TestEntry[];
  answerOf: (entry: TestEntry) => number | undefined;
  pointsOf: (entry: TestEntry) => number;
}) {
  const kind = definition.type?.[0];

  const series = useMemo<ChartSeries[]>(
    () => [{ key: "value", label: "Marcado", unit: null }],
    [],
  );

  const rows = useMemo(
    () =>
      buildExecutionRows(
        entries,
        series,
        (entry) => answerOf(entry) ?? null,
        (entry) => {
          const answer = answerOf(entry);
          if (answer === undefined) return undefined;
          const max = definition.type?.[2];
          return [
            ...(typeof max === "number"
              ? [{ label: "Máximo", text: String(max) }]
              : []),
            { label: "Pontos", text: `${formatNumber(pointsOf(entry))} pts` },
          ];
        },
      ),
    [entries, series, answerOf, pointsOf, definition],
  );

  const distribution = useMemo<CategoryDatum[]>(() => {
    if (kind !== "switch") return [];
    // Por índice da opção (não por ordem de aparição): a mesma resposta tem
    // sempre a mesma cor em todos os gráficos (ex.: "Não" = 1ª cor, "Sim" = 2ª).
    const counts = new Map<number, number>();
    for (const entry of entries) {
      const answer = answerOf(entry);
      if (answer === undefined) continue;
      counts.set(answer, (counts.get(answer) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([answer, value]) => ({ name: optionLabel(definition, answer), value, colorIndex: answer }));
  }, [kind, entries, answerOf, definition]);

  if (kind === "switch") {
    if (distribution.length === 0) {
      return <ChartEmpty height={128}>Nenhuma resposta registrada.</ChartEmpty>;
    }
    return (
      <CategoryChartPanel
        compact
        title={name}
        measure={{ key: "value", label: "Respostas", unit: "exec." }}
        data={distribution}
        defaultType="donut"
        types={["donut", "pie", "bar", "hbar"]}
        height={200}
      />
    );
  }

  const hasAnswers = rows.some((row) => typeof row.value === "number");
  if (!hasAnswers) {
    return <ChartEmpty height={128}>Nenhuma resposta registrada.</ChartEmpty>;
  }

  return (
    <SeriesChartPanel
      compact
      title={name}
      series={series}
      rows={rows}
      defaultType="step"
      types={["step", "bar", "line", "scatter"]}
      height={200}
    />
  );
}

function MissionChart({
  mission,
  entries,
}: {
  mission: FllMissionDefinition;
  entries: TestEntry[];
}) {
  const subMissions = mission["sub-mission"] ?? [];

  return (
    <div className="flex flex-col gap-5">
      <DefinitionChart
        name={mission.name}
        definition={mission}
        entries={entries}
        answerOf={(entry) => entry.fllAnswers?.[mission.id]?.value}
        pointsOf={(entry) => scoreFllMission(mission, entry.fllAnswers?.[mission.id])}
      />

      {subMissions.length > 0 && (
        <div className="border-t border-base-300 pt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
            Submissões
          </p>

          <div className="flex flex-col gap-3">
            {subMissions.map((subMission, index) => {
              const key = getSubMissionKey(mission, subMission, index);
              const title = subMission.submission ?? subMission.name ?? `Submissão ${index + 1}`;

              return (
                <div key={key} className="rounded-md border border-base-300 bg-base-200/30 p-3">
                  <p className="mb-2 text-[13px] font-semibold">{title}</p>
                  <DefinitionChart
                    name={title}
                    definition={subMission}
                    entries={entries}
                    answerOf={(entry) => {
                      const answer = entry.fllAnswers?.[mission.id];
                      return answer ? (answer.subAnswers?.[key] ?? 0) : undefined;
                    }}
                    pointsOf={(entry) =>
                      scoreFllSubMission(mission, entry.fllAnswers?.[mission.id], index)
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function FllRunsCharts(props: FllRunsChartsProps) {
  return "season" in props ? <FllRunsChartsLoader {...props} /> : <FllRunsAnalysis {...props} />;
}

function FllRunsChartsLoader({
  season,
  entries,
  accent,
  missionIds,
  fileName = "teste-fll",
  hiddenSections,
  seriesType,
}: Extract<FllRunsChartsProps, { season: string }>) {
  const { ref, theme } = useChartTheme();
  const [loaded, setLoaded] = useState<{ season: string; list: FllMissionDefinition[] } | null>(null);
  useEffect(() => {
    let active = true;
    loadSeasonMissions<FllMissionDefinition>(season)
      .then((list) => active && setLoaded({ season, list }))
      .catch(() => active && setLoaded({ season, list: [] }));
    return () => {
      active = false;
    };
  }, [season]);
  const missions = useMemo(
    () => (loaded?.season === season ? missionsForTest(loaded.list, missionIds, entries) : null),
    [loaded, season, missionIds, entries],
  );
  return (
    <div ref={ref}>
      <FllRunsAnalysis
        entries={entries}
        accent={accent}
        missions={missions}
        loadFailed={loaded?.season === season && loaded.list.length === 0}
        theme={theme}
        fileName={fileName}
        hiddenSections={hiddenSections}
        seriesType={seriesType}
      />
    </div>
  );
}

function FllRunsAnalysis({
  entries,
  accent,
  missions: testMissions,
  loadFailed,
  theme,
  fileName,
  executeHref,
  hiddenSections,
  seriesType,
}: FllRunsAnalysisProps) {
  const show = (id: string) => !hiddenSections?.includes(id);
  const scoreTypes: SeriesChartType[] = ["bar", "line", "area", "step", "scatter"];
  const scoreType = seriesType && scoreTypes.includes(seriesType) ? seriesType : "bar";
  void accent; // tom fixo da Stage UI; o accent segue na API para os embeds
  const missions = useMemo(() => testMissions ?? [], [testMissions]);
  const [cardsFilter, setCardsFilter] = useState<"all" | "weak">("all");

  const scores = useMemo(
    // Round 2:30 já guarda o placar completo (com inspeção e tokens).
    () => entries.map((entry) => fllEntryScore(missions, entry) ?? 0),
    [entries, missions],
  );

  const scoreSeries = useMemo<ChartSeries[]>(
    () => [{ key: "score", label: "Pontuação", unit: "pts" }],
    [],
  );
  const scoreRows = useMemo(
    () =>
      buildExecutionRows(entries, scoreSeries, (entry) => {
        const index = entries.indexOf(entry);
        return scores[index] ?? null;
      }),
    [entries, scoreSeries, scores],
  );
  const stats = useMemo(() => fllMissionStats(missions, entries), [missions, entries]);

  if (testMissions === null) {
    return loadFailed ? (
      <InlineAlert type="warning" title="Missões não carregadas">
        Não foi possível carregar as missões da temporada. Recarregue a página para tentar de novo.
      </InlineAlert>
    ) : (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando análise">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-base-300/50" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-lg bg-base-300/40" />
      </div>
    );
  }
  if (missions.length === 0) {
    return (
      <InlineAlert type="warning" title="Temporada sem missões">
        As missões desta temporada não foram encontradas. Confira a temporada do teste em Editar.
      </InlineAlert>
    );
  }
  if (entries.length === 0) {
    return (
      <ToolEmpty
        icon={<BarChart3 />}
        title="Nenhuma execução com os filtros atuais"
        description={`Registre um round para começar a análise das ${missions.length} missões.`}
        action={
          executeHref && (
            <Link href={executeHref} className={`${kit.btn} ${kit.sm} ${kit.primary}`}>
              Nova execução
            </Link>
          )
        }
      />
    );
  }

  const best = scores.length ? Math.max(...scores) : 0;
  const worst = scores.length ? Math.min(...scores) : 0;
  const mean = scores.length
    ? scores.reduce((sum, value) => sum + value, 0) / scores.length
    : 0;
  const weakest = [...stats].filter((s) => s.attempts > 0).sort((a, b) => b.lost - a.lost)[0];
  const weakIds = new Set(
    stats.filter((s) => s.attempts > 0 && (s.efficiency ?? 0) < 0.8).map((s) => s.id),
  );
  const cardMissions = cardsFilter === "weak" ? missions.filter((m) => weakIds.has(m.id)) : missions;

  const discFrequency = new Map<number, number>();
  for (const entry of entries) {
    const remaining = entry.precisionDiscs?.remaining;
    if (typeof remaining === "number") {
      discFrequency.set(remaining, (discFrequency.get(remaining) ?? 0) + 1);
    }
  }
  const discMode = discFrequency.size
    ? [...discFrequency.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
    : null;

  return (
    <div className="flex flex-col gap-5">
      {show("stats") && (
      <div className="grid grid-cols-2 gap-3 motion-safe:animate-rise lg:grid-cols-4">
        <StatCard label="Melhor execução" value={`${formatNumber(best)} pts`} icon={Award} accent="primary" />
        <StatCard label="Menor execução" value={`${formatNumber(worst)} pts`} icon={BarChart3} accent="secondary" />
        <StatCard label="Média" value={`${formatNumber(mean)} pts`} sub={`${entries.length} execuções`} icon={Hash} accent="accent" />
        {weakest ? (
          <StatCard
            label="Missão que mais perde pontos"
            value={weakest.id}
            sub={`${formatNumber(weakest.lost)} pts/execução · ${weakest.name}`}
            icon={Target}
            accent="info"
          />
        ) : (
          <StatCard label="Moda dos discos" value={discMode === null ? "—" : `${discMode} restantes`} icon={Disc3} accent="info" />
        )}
      </div>
      )}

      {show("score") && (
        <SeriesChartPanel
          key={scoreType}
          icon={TrendingUp}
          title="Pontuação por execução"
          subtitle="Evolução do total de pontos"
          series={scoreSeries}
          rows={scoreRows}
          defaultType={scoreType}
          types={scoreTypes}
          height={260}
        />
      )}

      {show("ranking") && (
        <ChartPanel icon={Trophy} title="Ranking das missões" subtitle="Média feita × máximo possível de cada missão">
          <FllMissionRanking missions={missions} entries={entries} theme={theme} />
        </ChartPanel>
      )}

      {show("table") && (
        <ChartPanel icon={ListChecks} title="Desempenho por missão" subtitle="Tentativas, acertos, aproveitamento e pontos perdidos — clique para ver as submissões">
          <FllMissionTable missions={missions} entries={entries} fileName={fileName} />
        </ChartPanel>
      )}

      {show("grid") && (
        <ChartPanel icon={Grid3x3} title="Missões × execuções" subtitle="Pontos de cada missão em cada round">
          <FllMissionGrid missions={missions} entries={entries} theme={theme} fileName={fileName} />
        </ChartPanel>
      )}

      {show("answers") && (
      <section className="flex flex-col gap-3" aria-label="Respostas por missão">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[13px] font-bold">Respostas por missão</h3>
            <p className="text-[11px] text-base-content/55">Distribuição das respostas e evolução de cada missão e submissão</p>
          </div>
          <span data-export-ignore="true">
          <Segmented
            label="Filtrar missões"
            size="xs"
            value={cardsFilter}
            onChange={setCardsFilter}
            options={[
              { value: "all", label: `Todas (${missions.length})` },
              { value: "weak", label: `Abaixo de 80% (${weakIds.size})` },
            ]}
          />
          </span>
        </div>

        {cardMissions.length === 0 && (
          <ToolEmpty
            icon={<Award />}
            title="Tudo acima de 80%"
            description="Todas as missões estão com 80% ou mais de aproveitamento."
          />
        )}
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {cardMissions.map((mission, index) => {
            const st = stats.find((x) => x.id === mission.id);
            const eff = st?.attempts ? st.efficiency : null;
            // Estado com rótulo (não só cor): bom ≥ 80%, atenção ≥ 50%, crítico < 50%.
            const tone: Tone = eff === null ? "ink" : eff >= 0.8 ? "success" : eff >= 0.5 ? "warning" : "primary";
            const stateLabel = eff === null ? "" : eff >= 0.8 ? "bom" : eff >= 0.5 ? "atenção" : "crítico";
            return (
              <div key={mission.id} className="motion-safe:animate-rise" style={riseDelay(index)}>
                <Panel
                  title={
                    <span className="flex min-w-0 items-center gap-2">
                      <ToolBadge tone="primary" className="font-mono">
                        {mission.id}
                      </ToolBadge>
                      <span className="truncate">{mission.name}</span>
                    </span>
                  }
                  actions={
                    !st || !st.attempts ? (
                      <ToolBadge>sem tentativas</ToolBadge>
                    ) : (
                      <span title={`Aproveitamento ${eff === null ? "—" : Math.round(eff * 100) + "%"}`}>
                        <ToolBadge tone={tone} dot>
                          {formatNumber(st.avg)}/{st.max} pts · {stateLabel}
                        </ToolBadge>
                      </span>
                    )
                  }
                >
                  <p className="mb-3 text-[13px] leading-relaxed text-base-content/65">
                    {mission.mission ?? "Nenhuma descrição fornecida para esta missão."}
                  </p>
                  <MissionChart mission={mission} entries={entries} />
                </Panel>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {discMode !== null && show("discs") && (
      <Panel
        title="Discos de Precisão por execução"
        icon={<Disc3 />}
        actions={<ToolBadge tone="secondary">moda: {discMode} restantes</ToolBadge>}
        className="motion-safe:animate-rise"
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {entries.filter((entry) => entry.precisionDiscs).map((entry, index) => {
            const discs = entry.precisionDiscs;
            const total = discs?.total ?? 6;
            const remaining = discs?.remaining ?? 0;
            const used = discs?.used ?? total - remaining;

            return (
              <div
                key={entry.executionNumber}
                data-keep // cartão inteiro numa página do PDF
                className="rounded-md border border-base-300 bg-base-200/30 p-3 motion-safe:animate-rise"
                style={riseDelay(index, 30)}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[13px] font-semibold">#{entry.executionNumber}</span>
                  <ToolBadge tone={remaining === total ? "success" : remaining === 0 ? "primary" : "ink"}>
                    {remaining}/{total}
                  </ToolBadge>
                </div>

                <div className="flex flex-wrap gap-1.5" role="img" aria-label={`${remaining} de ${total} discos restantes`}>
                  {Array.from({ length: total }, (_, i) => {
                    const isRemaining = i < remaining;
                    return (
                      <div
                        key={i}
                        className={`relative size-9 overflow-hidden rounded-md bg-base-100 transition-opacity duration-[var(--duration-base)] ${isRemaining ? "opacity-100" : "opacity-30"}`}
                      >
                        <Image
                          src={
                            isRemaining
                              ? asset("/images/products/labtest/fll_pt_active.png")
                              : asset("/images/products/labtest/fll_pt_disable.png")
                          }
                          alt=""
                          fill
                          sizes="36px"
                          className="object-contain"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-base-content/55">
                  <span>{remaining} restantes</span>
                  <span>{used} utilizados</span>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
      )}
    </div>
  );
}
