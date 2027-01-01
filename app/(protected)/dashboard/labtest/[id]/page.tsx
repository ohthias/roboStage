"use client";

// ---------------------------------------------------------------------------
// Visualização do teste em modo de leitura.
// A página usa a Server Action diretamente no cliente, sem depender do hook
// customizado de carregamento.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  History,
  LayoutDashboard,
  RotateCcw,
  Rows3,
  SlidersHorizontal,
  Table2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileDown,
  FlaskConical,
  Layers,
  ListOrdered,
  Play,
  Plus,
  Settings2,
  Trash2,
  TrendingUp,
  Trophy,
  XCircle,
  Clock,
  ShieldCheck,
  Disc3,
  Star,
  GitBranch,
} from "lucide-react";

import { getModeDefinition, ACCENT_STYLES, type AccentColor } from "@/features/labtest/lib/modes";
import ProtocolAnalysisView from "@/features/labtest/components/protocol/ProtocolAnalysisView";
import TestJournal, { useTestJournal } from "@/features/labtest/components/protocol/TestJournal";
import StrategyComparisonView from "@/features/labtest/components/protocol/StrategyComparisonView";
import { FOCUS_ICONS, FocusPanel } from "@/features/labtest/components/view/FocusPanel";
import { HighlightsPanel } from "@/features/labtest/components/view/HighlightsPanel";
import { PanelLibrary } from "@/features/labtest/components/view/PanelLibrary";
import {
  focusPresets,
  focusWidgets,
  mainMetric,
  resolveFocus,
  summarizeFocus,
  type TestFocus,
} from "@/features/labtest/lib/test-focus";
import TestLinksPanel from "@/features/labtest/components/protocol/TestLinksPanel";
import { DEPRECATED_PROTOCOL_PRESET, MODALITY_LIBRARY, calibrabotHref } from "@/features/labtest/lib/calibra-libraries";
import { readProtocolConfig, resolveTestProtocol } from "@/features/labtest/protocols/runtime";
import { getModality, getProtocol } from "@/features/labtest/competitions/registry";
import { computeFieldStats, entryTotal, maxPossibleTotal } from "@/features/labtest/lib/stats";
import { buildExecutionRows, toNumber, type ChartSeries } from "@/features/labtest/lib/chart-data";
import { getFieldValue } from "@/features/labtest/types";
import { EmptyState, SectionHeader, StatCard, fmtDate } from "@/features/labtest/components/shared";
import { LabTestModeCharts } from "@/features/labtest/components/LabTestModeCharts";
import { FllRunsCharts } from "@/features/labtest/components/fll/FllRunsCharts";
import FutureEditionAnalysis from "@/features/labtest/components/future-edition/FutureEditionAnalysis";
import ObrRoundAnalysis from "@/features/labtest/components/obr/ObrRoundAnalysis";
import ObrEntryDetails from "@/features/labtest/components/obr/ObrEntryDetails";
import { getObrArena, isObrConfig } from "@/features/labtest/lib/obr";
import { missionsForTest } from "@/features/labtest/lib/fll-analysis";
import { formatClock, isFutureEditionConfig } from "@/features/labtest/lib/future-edition";
import { loadSeasonMissions } from "@/lib/data/missions-client";
import { SeriesChartPanel } from "@/features/labtest/components/charts/SeriesChart";
import type { FieldDefinition, ModeId, TestEntry } from "@/features/labtest/types";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import { ResourceLabels } from "@/features/stagebook/components/labels/resource-labels";
import { getResourceTags } from "@/features/stagebook/actions/tags";
import { getResourceMilestone } from "@/features/stagebook/actions/milestones";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import {
  FllMissionDefinition,
  FllSubMissionDefinition,
  getSubMissionKey,
  scoreFllExecution,
  scoreFllMission,
} from "@/features/labtest/lib/fll";
import { deleteTest } from "@/features/labtest/actions/create";
import { PinToggle } from "@/features/stagebook/components/pin-toggle";
import { ChartInThinkLab } from "@/features/thinklab/components/ChartInThinkLab";
import { PassAlong } from "@/features/bench/components/pass-along";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import {
  IconButton,
  InlineAlert,
  Panel,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolSwitch,
  ToolTabs,
} from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { Code, FactList, Highlight, Kbd } from "@robostage/stageui/core/Typography";
import { RunCompareCard } from "@robostage/stageui/platform/MoreCards";
import { statusBadge } from "@/features/labtest/components/shared";
import { normalizeStatus } from "@/features/labtest/lib/catalog";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";

import { unwrapAction } from "@/lib/action-result";
import { useChartTheme } from "@/features/labtest/components/charts/chart-theme";
import { ViewFilterBar } from "@/features/labtest/components/view/ViewFilterBar";
import { ViewDashboard } from "@/features/labtest/components/view/ViewDashboard";
import { TestInsightsPanel } from "@/features/labtest/components/view/TestInsightsPanel";
import { ViewWidgetBody, type ViewContext } from "@/features/labtest/components/view/ViewWidgets";
import {
  DEFAULT_VIEW_STATE,
  VIEW_PRESETS,
  applyFilters,
  defaultWidgets,
  buildViewMetrics,
  normalizeViewState,
  type ViewState,
  type ViewTab,
} from "@/features/labtest/lib/view-dashboard";
import { ToolSpinner, ToolTag } from "@/components/kit";


// ---------------------------------------------------------------------------
// Cards de resumo — funciona para qualquer modo
// ---------------------------------------------------------------------------

function OverviewStats({
  mode,
  fields,
  entries,
}: {
  mode: ModeId;
  fields: FieldDefinition[];
  entries: TestEntry[];
}) {
  const last = entries[entries.length - 1];
  const booleanFields = fields.filter((f) => f.type === "boolean");
  const maxTotal = maxPossibleTotal(fields);

  const fourth = (() => {
    if (mode === "runs" && fields.some((f) => f.type === "number")) {
      const totals = entries.map((e) => entryTotal(e, fields));
      return (
        <StatCard
          label="Melhor total"
          value={`${totals.length ? Math.max(...totals) : 0} pts`}
          sub={maxTotal ? `máximo ${maxTotal} pts` : undefined}
          icon={Trophy}
          accent="accent"
        />
      );
    }
    if (booleanFields.length > 0) {
      const rate = Math.round(
        booleanFields.reduce(
          (sum, f) => sum + (computeFieldStats(f, entries).completionRate ?? 0),
          0,
        ) / booleanFields.length,
      );
      return (
        <StatCard label="Taxa de conclusão" value={`${rate}%`} sub="campos sim/não" icon={Activity} accent="accent" />
      );
    }
    return (
      <StatCard
        label="Primeira execução"
        value={entries[0] ? fmtDate(entries[0].createdAt) : "—"}
        icon={Calendar}
        accent="accent"
      />
    );
  })();

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label="Execuções" value={entries.length} sub="registradas neste teste" icon={ListOrdered} accent="primary" />
      <StatCard label="Campos monitorados" value={fields.length} sub="parâmetros do teste" icon={Layers} accent="secondary" />
      <StatCard
        label="Última execução"
        value={last ? fmtDate(last.createdAt) : "—"}
        sub={last ? `Execução #${last.executionNumber}` : "Nenhuma ainda"}
        icon={Clock}
        accent="info"
      />
      {fourth}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gráfico: evolução do total (modo runs sem temporada)
// ---------------------------------------------------------------------------

function TotalEvolutionChart({
  fields,
  entries,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
}) {
  const maxTotal = maxPossibleTotal(fields);
  const series = useMemo<ChartSeries[]>(
    () => [{ key: "total", label: "Pontuação", unit: "pts" }],
    [],
  );
  const rows = useMemo(
    () => buildExecutionRows(entries, series, (entry) => entryTotal(entry, fields)),
    [entries, series, fields],
  );

  return (
    <SeriesChartPanel
      icon={TrendingUp}
      title="Evolução da pontuação"
      subtitle="Total de pontos por execução"
      series={series}
      rows={rows}
      defaultType="area"
      types={["area", "line", "bar", "step", "scatter"]}
      referenceMax={maxTotal || undefined}
      height={260}
    />
  );
}

// ---------------------------------------------------------------------------
// Gráfico: comparação entre os campos numéricos
// ---------------------------------------------------------------------------

function FieldComparisonChart({
  fields,
  entries,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
}) {
  const numericFields = useMemo(() => fields.filter((f) => f.type === "number"), [fields]);
  const series = useMemo<ChartSeries[]>(
    () => numericFields.map((f) => ({ key: f.fieldKey, label: f.label, unit: f.unit })),
    [numericFields],
  );
  const rows = useMemo(
    () =>
      buildExecutionRows(entries, series, (entry, item) =>
        toNumber(getFieldValue(entry.values, item.key)),
      ),
    [entries, series],
  );

  if (numericFields.length === 0) return null;

  return (
    <SeriesChartPanel
      icon={Layers}
      title="Comparativo por parâmetro"
      subtitle="Clique nas legendas para ocultar parâmetros"
      series={series}
      rows={rows}
      defaultType="bar"
      height={260}
    />
  );
}

// ---------------------------------------------------------------------------
// Histórico de lançamentos
// ---------------------------------------------------------------------------

function formatFieldValue(field: FieldDefinition, raw: unknown) {
  if (raw === null || raw === undefined || raw === "") return "—";

  if (field.type === "boolean") {
    return raw ? "Sim" : "Não";
  }

  if (field.type === "number" || field.type === "duration") {
    return field.unit ? `${raw} ${field.unit}` : String(raw);
  }

  return String(raw);
}

/** Missão de inspeção de equipamentos (tratada à parte no Round 2:30). */
const INSPECTION_MISSION_ID = "EL";

function getFllAnswerLabel(mission: FllMissionDefinition, value: number) {
  const options = mission.type?.slice(1) ?? [];

  if (options.length > 0 && options[value] != null) {
    return String(options[value]);
  }

  if (options.length === 0) {
    return value === 0 ? "Não" : "Sim";
  }

  return String(value);
}

function getFllSubAnswerLabel(
  subMission: FllSubMissionDefinition,
  value: number,
) {
  const options = subMission.type?.slice(1) ?? [];

  if (options.length > 0 && options[value] != null) {
    return String(options[value]);
  }

  if (options.length === 0) {
    return value === 0 ? "Não" : "Sim";
  }

  return String(value);
}

function EntryHistory({
  fields,
  entries,
  accent,
  mode,
  season,
  futureEdition = false,
  obr = false,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
  accent: "primary" | "secondary" | "accent" | "info";
  mode: ModeId;
  season?: string;
  futureEdition?: boolean;
  /** Rodada da OBR Resgate: placar vem de `entry.obrRound`, não dos campos. */
  obr?: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [missions, setMissions] = useState<FllMissionDefinition[]>([]);

  const style = ACCENT_STYLES[accent];

  const isFll = mode === "runs" && Boolean(season) && !futureEdition && !obr;

  const showScore = mode === "runs" || mode === "individual";

  const maxTotal = showScore ? maxPossibleTotal(fields) : 0;
  const hasNumericFields = fields.some((field) => field.type === "number");

  // -------------------------------------------------------------------------
  // Missões FLL
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (!isFll || !season) {
      setMissions([]);
      return;
    }

    let active = true;

    loadSeasonMissions<FllMissionDefinition>(season)
      .then((seasonMissions) => {
        if (active) setMissions(seasonMissions);
      })
      .catch(() => {
        if (active) {
          setMissions([]);
        }
      });

    return () => {
      active = false;
    };
  }, [isFll, season]);

  // -------------------------------------------------------------------------
  // Estado vazio
  // -------------------------------------------------------------------------

  if (entries.length === 0) {
    return (
      <div>
        <SectionHeader label="Histórico de lançamentos" />

        <div className="rounded-2xl border border-dashed border-base-content/15 bg-base-100 py-10 text-center text-sm text-base-content/45">
          Nenhum lançamento para mostrar. Registre uma execução ou ajuste os filtros.
        </div>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader label="Histórico de lançamentos" />

      <div className="flex flex-col gap-2">
        {[...entries].reverse().map((entry, ri) => {
          const total =
            showScore && !isFll
              ? (entry.obrRound?.scores.total ??
                entry.futureEdition?.scores.total ??
                entryTotal(entry, fields))
              : null;

          const pct =
            showScore && !isFll && !obr && maxTotal > 0 && total !== null
              ? Math.round((total / maxTotal) * 100)
              : null;

          const hasFllAnswers =
            isFll &&
            entry.fllAnswers &&
            Object.keys(entry.fllAnswers).length > 0;

          // Round 2:30 já guarda o placar completo (com inspeção e tokens).
          const fllScore =
            typeof entry.roundTotal === "number"
              ? entry.roundTotal
              : hasFllAnswers && missions.length > 0
                ? scoreFllExecution(missions, entry.fllAnswers)
                : null;

          // Round 2:30: inspeção de equipamentos e discos de precisão
          // ficam fora das missões da estratégia, então aparecem à parte.
          const isRound = isFll && typeof entry.roundTotal === "number";
          const inspectionMission = missions.find(
            (m) => m.id === INSPECTION_MISSION_ID,
          );
          const inspectionAnswer = entry.fllAnswers?.[INSPECTION_MISSION_ID];
          const inspectionPts =
            entry.roundBreakdown?.inspectionPoints ??
            (inspectionMission && inspectionAnswer
              ? scoreFllMission(inspectionMission, inspectionAnswer)
              : null);
          const inspectionLabel =
            inspectionMission && inspectionAnswer
              ? getFllAnswerLabel(inspectionMission, inspectionAnswer.value)
              : null;
          const discs = entry.precisionDiscs;
          const precisionPts = entry.roundBreakdown?.precisionPoints ?? null;

          const isOpen = expanded === entry.id;
          // Número real da execução (a lista pode estar filtrada).
          const num = entry.executionNumber ?? entries.length - ri;

          return (
            <div
              key={entry.id}
              className="overflow-hidden rounded-2xl border border-base-content/10 bg-base-100 shadow-sm"
            >
              {/* -----------------------------------------------------------------
                  Cabeçalho
                  ----------------------------------------------------------------- */}

              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : entry.id)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-base-200/40"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${style.bgSoft} ${style.text}`}
                >
                  {num}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Lançamento #{num}</p>

                  <p className="mt-1 flex items-center gap-1.5 text-xs text-base-content/40">
                    <Calendar className="h-3 w-3" />
                    {fmtDate(entry.createdAt)}
                  </p>
                </div>

                {/* -----------------------------------------------------------------
                    Pontuação FLL
                    ----------------------------------------------------------------- */}

                {isFll && fllScore !== null && (
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-base-content/40">
                      Pontuação FLL
                    </span>

                    <span
                      className={`text-lg font-black leading-tight ${style.text}`}
                    >
                      {fllScore}
                      <span className="ml-1 text-xs font-bold">pts</span>
                    </span>

                    {isRound && (
                      <span className="text-xs text-base-content/40">
                        Inspeção {inspectionPts ?? "—"} · Discos{" "}
                        {discs ? `${discs.remaining}/${discs.total}` : "—"}
                      </span>
                    )}
                  </div>
                )}

                {/* -----------------------------------------------------------------
                    Pontuação normal
                    ----------------------------------------------------------------- */}

                {obr && entry.obrRound && (
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-base-content/40">
                      Pontuação OBR
                    </span>

                    <span className={`text-lg font-black leading-tight ${style.text}`}>
                      {entry.obrRound.scores.total}
                      <span className="ml-1 text-xs font-bold">pts</span>
                    </span>

                    <span className="text-xs text-base-content/40">
                      ×{entry.obrRound.scores.multiplier.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} · {entry.obrRound.round.falhas} falha(s)
                    </span>
                  </div>
                )}

                {!isFll && !obr && showScore && hasNumericFields && total !== null && (
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-base-content/40">
                      Resultado
                    </span>

                    <span className={`text-base font-bold ${style.text}`}>
                      {total} pts
                    </span>

                    {maxTotal > 0 && (
                      <span className="text-xs text-base-content/40">
                        {pct}% do máx.
                      </span>
                    )}
                  </div>
                )}

                {/* -----------------------------------------------------------------
                    Modos sem pontuação
                    ----------------------------------------------------------------- */}

                {!showScore && (
                  <ToolBadge tone="paper" className="shrink-0 text-xs">
                    Resultado
                  </ToolBadge>
                )}

                {isOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-base-content/30" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-base-content/30" />
                )}
              </button>

              {/* =================================================================
                  CONTEÚDO EXPANDIDO — FLL
                  ================================================================= */}

              {isOpen && isFll ? (
                <div className="border-t border-base-content/8 bg-base-200/20 px-5 py-5">
                  {isRound && (
                    <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="flex items-start gap-3 rounded-xl border border-base-content/10 bg-base-100 p-4">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.bgSoft} ${style.text}`}
                        >
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className={`text-xs font-bold uppercase tracking-wider ${style.text}`}>
                                {INSPECTION_MISSION_ID}
                              </p>
                              <p className="mt-0.5 text-sm font-semibold">
                                Inspeção de equipamentos
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold ${style.bgSoft} ${style.text}`}
                            >
                              {inspectionPts ?? "—"} pts
                            </span>
                          </div>
                          {inspectionLabel && (
                            <div className="mt-3 flex items-center justify-between gap-3">
                              <span className="text-xs text-base-content/45">Resultado</span>
                              <span className="rounded-lg bg-base-200 px-2.5 py-1 text-sm font-semibold">
                                {inspectionLabel}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-start gap-3 rounded-xl border border-base-content/10 bg-base-100 p-4">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.bgSoft} ${style.text}`}
                        >
                          <Disc3 className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className={`text-xs font-bold uppercase tracking-wider ${style.text}`}>
                                PT
                              </p>
                              <p className="mt-0.5 text-sm font-semibold">
                                Discos de precisão
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold ${style.bgSoft} ${style.text}`}
                            >
                              {precisionPts ?? "—"} pts
                            </span>
                          </div>
                          {discs && (
                            <div className="mt-3 flex items-center justify-between gap-3">
                              <span className="text-xs text-base-content/45">
                                Restantes
                              </span>
                              <span className="rounded-lg bg-base-200 px-2.5 py-1 text-sm font-semibold">
                                {discs.remaining} de {discs.total} · {discs.used} usado(s)
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {missions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-base-content/10 bg-base-100 p-6 text-center text-sm text-base-content/40">
                      Não foi possível carregar as missões desta temporada.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {missions
                        .filter(
                          (mission) =>
                            entry.fllAnswers?.[mission.id] &&
                            // No round, a inspeção já aparece no bloco acima.
                            !(isRound && mission.id === INSPECTION_MISSION_ID),
                        )
                        .map((mission) => {
                          const answer = entry.fllAnswers?.[mission.id];

                          if (!answer) return null;

                          const mainLabel = getFllAnswerLabel(
                            mission,
                            answer.value,
                          );

                          const missionScore = scoreFllMission(mission, answer);

                          const subMissions = mission["sub-mission"] ?? [];

                          return (
                            <div
                              key={mission.id}
                              className="overflow-hidden rounded-xl border border-base-content/10 bg-base-100"
                            >
                              {/* Missão */}
                              <div className="flex items-start gap-3 p-4">
                                <div
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.bgSoft} ${style.text}`}
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p
                                        className={`text-xs font-bold uppercase tracking-wider ${style.text}`}
                                      >
                                        {mission.id}
                                      </p>

                                      <p className="mt-0.5 text-sm font-semibold">
                                        {mission.name}
                                      </p>
                                    </div>

                                    <span
                                      className={`shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold ${style.bgSoft} ${style.text}`}
                                    >
                                      {missionScore} pts
                                    </span>
                                  </div>

                                  <div className="mt-3 flex items-center justify-between gap-3">
                                    <span className="text-xs text-base-content/45">
                                      Resultado
                                    </span>

                                    <span className="rounded-lg bg-base-200 px-2.5 py-1 text-sm font-semibold">
                                      {mainLabel}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Submissões */}
                              {subMissions.length > 0 && (
                                <div className="border-t border-base-content/8 bg-base-200/30 px-4 py-3">
                                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-base-content/40">
                                    Submissões
                                  </p>

                                  <div className="flex flex-col gap-2">
                                    {subMissions.map((subMission, index) => {
                                      const subKey = getSubMissionKey(
                                        mission,
                                        subMission,
                                        index,
                                      );

                                      const subValue =
                                        answer.subAnswers?.[subKey];

                                      if (
                                        subValue === undefined ||
                                        subValue === null
                                      ) {
                                        return null;
                                      }

                                      const subLabel = getFllSubAnswerLabel(
                                        subMission,
                                        subValue,
                                      );

                                      return (
                                        <div
                                          key={subKey}
                                          className="flex items-center justify-between gap-3 rounded-lg border border-base-content/8 bg-base-100 px-3 py-2.5"
                                        >
                                          <div className="min-w-0">
                                            <p className="text-xs font-medium">
                                              {subMission.submission ??
                                                subMission.name ??
                                                `Submissão ${index + 1}`}
                                            </p>
                                          </div>

                                          <span
                                            className={`shrink-0 text-xs font-bold ${style.text}`}
                                          >
                                            {subLabel}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {entry.notes && (
                    <div className="mt-4 rounded-xl border border-base-content/8 bg-base-100 p-4">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-base-content/40">
                        Observações
                      </p>

                      <p className="text-sm leading-relaxed text-base-content/65">
                        {entry.notes}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                /* =================================================================
                   CONTEÚDO EXPANDIDO — LABTEST / INDIVIDUAL / CUSTOM
                   ================================================================= */

                isOpen && (
                  <div className="border-t border-base-content/8 bg-base-200/20 px-5 py-5">
                    {entry.obrRound ? (
                      <ObrEntryDetails result={entry.obrRound} accentText={style.text} />
                    ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {fields.map((field) => {
                        const raw = getFieldValue(entry.values, field.fieldKey);

                        const completed =
                          field.type === "boolean"
                            ? raw === true
                            : raw !== null && raw !== undefined && raw !== "";

                        const formattedValue = formatFieldValue(field, raw);

                        return (
                          <div
                            key={field.fieldKey}
                            className={`relative overflow-hidden rounded-xl border p-4 ${
                              completed
                                ? "border-success/20 bg-success/[0.04]"
                                : "border-base-content/8 bg-base-100"
                            }`}
                          >
                            <span
                              className={`absolute inset-y-0 left-0 w-1 ${
                                completed ? "bg-success" : "bg-base-content/10"
                              }`}
                            />

                            <div className="flex items-start gap-3 pl-2">
                              <div
                                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                  completed
                                    ? "bg-success/10 text-success"
                                    : "bg-base-200 text-base-content/30"
                                }`}
                              >
                                {field.type === "boolean" ? (
                                  raw === true ? (
                                    <CheckCircle2 className="h-4 w-4" />
                                  ) : (
                                    <XCircle className="h-4 w-4" />
                                  )
                                ) : completed ? (
                                  <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                  <span className="h-2 w-2 rounded-full bg-current" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold">
                                      {field.label}
                                    </p>

                                    {field.description && (
                                      <p className="mt-1 text-xs leading-relaxed text-base-content/45">
                                        {field.description}
                                      </p>
                                    )}
                                  </div>

                                  <span
                                    className={`shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold ${
                                      completed
                                        ? `${style.bgSoft} ${style.text}`
                                        : "bg-base-200 text-base-content/35"
                                    }`}
                                  >
                                    {formattedValue}
                                  </span>
                                </div>

                                <p
                                  className={`mt-2 text-[10px] font-semibold uppercase tracking-wider ${
                                    completed
                                      ? "text-success/70"
                                      : "text-base-content/30"
                                  }`}
                                >
                                  {completed ? "Preenchido" : "Não preenchido"}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    )}

                    {entry.futureEdition && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <ToolTag tone="outline" className="gap-1.5 py-3">
                          Subtotal das missões <b>{entry.futureEdition.scores.missionsTotal}</b>
                        </ToolTag>
                        <ToolTag tone="error" className="gap-1.5 py-3">
                          Penalidades <b>{entry.futureEdition.scores.penaltyCount}</b>
                          {entry.futureEdition.scores.zeroed
                            ? " · zerou o total"
                            : ` · ${entry.futureEdition.scores.penaltyPoints} pts`}
                        </ToolTag>
                        <ToolTag tone="outline" className="gap-1.5 py-3">
                          Tempo jogado <b>{formatClock(entry.futureEdition.elapsedSec)}</b>
                        </ToolTag>
                        <ToolTag tone="outline" className="gap-1.5 py-3">
                          Registros <b>{entry.futureEdition.events.length}</b>
                        </ToolTag>
                      </div>
                    )}

                    {entry.notes && (
                      <div className="mt-4 rounded-xl border border-base-content/8 bg-base-100 p-4">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-base-content/40">
                          Observações
                        </p>

                        <p className="text-sm leading-relaxed text-base-content/65">
                          {entry.notes}
                        </p>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Estado da visão (aba, filtros, painel) — salvo por teste neste navegador.
// ---------------------------------------------------------------------------

const VIEW_STORAGE_PREFIX = "robostage:labtest-view:";

function readViewState(testId: string): ViewState {
  if (typeof window === "undefined" || !testId) return DEFAULT_VIEW_STATE;
  try {
    const raw = window.localStorage.getItem(VIEW_STORAGE_PREFIX + testId);
    return raw ? normalizeViewState(JSON.parse(raw)) : DEFAULT_VIEW_STATE;
  } catch {
    return DEFAULT_VIEW_STATE;
  }
}

/** O que cada aba responde (linha abaixo das abas). */
const TAB_HELP: Record<ViewTab, string> = {
  analysis: "Gráficos e indicadores padrão deste tipo de teste: evolução, distribuição, falhas e comparações.",
  focus: "O que importa nesta competição (ou modo): os indicadores que decidem um bom resultado e um painel pronto.",
  highlights: "Melhor execução, recordes, momentos marcantes e as execuções que a equipe marcou com estrela.",
  dashboard: "Seu painel: escolha os indicadores e gráficos que a equipe acompanha. Fica salvo neste navegador.",
  history: "Cada execução com valores, observações e detalhes. Use a tabela para comparar tudo de uma vez.",
  versions: "O que mudou no robô ou na estratégia, as evidências e as conclusões da equipe.",
};

type TabDef = { key: ViewTab; label: string; icon: typeof BarChart3 };

/** Abas conforme o modo e a competição: a de foco muda de nome; comparações só têm análise e versões. */
function tabsFor(focus: TestFocus | null, compares: boolean): TabDef[] {
  if (compares) {
    return [
      { key: "analysis", label: "Comparação", icon: BarChart3 },
      { key: "versions", label: "Versões", icon: GitBranch },
    ];
  }
  return [
    { key: "analysis", label: "Análise", icon: BarChart3 },
    ...(focus ? [{ key: "focus" as const, label: focus.tabLabel, icon: FOCUS_ICONS[focus.tabIcon] }] : []),
    { key: "highlights", label: "Destaques", icon: Star },
    { key: "dashboard", label: "Meu painel", icon: LayoutDashboard },
    { key: "history", label: "Execuções", icon: History },
    { key: "versions", label: "Versões", icon: GitBranch },
  ];
}

export default function LabTestView() {
  const params = useParams();
  const testId = String(params.id ?? "");
  const [test, setTest] = useState<any>(null);
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [entries, setEntries] = useState<TestEntry[]>([]);
  const [labels, setLabels] = useState<{
    tags: TagDTO[];
    milestone: MilestoneDTO | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const presetsButtonRef = useRef<HTMLButtonElement>(null);
  // Diálogos do kit (no lugar de confirm()): excluir o teste e trocar o painel.
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingPreset, setPendingPreset] = useState<string | null>(null);

  // Enquanto carrega, a página mostra só o spinner (igual no servidor e no
  // navegador), então dá para ler o localStorage já na inicialização.
  const [view, setView] = useState<ViewState>(() => readViewState(testId));

  useEffect(() => {
    if (!testId) return;
    try {
      window.localStorage.setItem(VIEW_STORAGE_PREFIX + testId, JSON.stringify(view));
    } catch {
      /* navegador sem armazenamento: a visão só não fica salva */
    }
  }, [testId, view]);

  const patchView = (patch: Partial<ViewState>) => setView((v) => ({ ...v, ...patch }));

  useEffect(() => {
    if (!testId) return;

    let active = true;
    setLoading(true);
    setError(null);

    getLabTestViewData(testId)
      .then(unwrapAction)
      .then((data) => {
        if (!active) return;
        setTest(data.test);
        setFields(data.fields);
        setEntries(data.entries);
        // Tags e milestone universais (falha aqui não bloqueia a página).
        Promise.all([
          getResourceTags("labtest", testId),
          getResourceMilestone("labtest", testId),
        ])
          .then(([tags, milestone]) => active && setLabels({ tags, milestone }))
          .catch(() => active && setLabels({ tags: [], milestone: null }));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao carregar o teste.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [testId]);

  const modeDef = useMemo(() => (test ? getModeDefinition(test.mode) : null), [test]);

  // Competitivo: protocolo do registry (testes novos) ou equivalente (antigos).
  const protocolConfig = useMemo(() => (test ? readProtocolConfig(test.config) : null), [test]);
  const protocolDef = useMemo(
    () => (test ? (protocolConfig ? getProtocol(protocolConfig.protocol.id) : resolveTestProtocol(test)) : null),
    [test, protocolConfig],
  );
  const protocolModality = protocolDef ? getModality(protocolDef.competition, protocolDef.modality) : null;
  const journal = useTestJournal(testId);

  // FLL "runs": missões da temporada para a análise por missão (painel e tabelas).
  const fllSeason: string | null =
    test && test.mode === "runs" && test.season && !isFutureEditionConfig(test.config) && !isObrConfig(test.config)
      ? String(test.season)
      : null;
  const [seasonMissions, setSeasonMissions] = useState<{ season: string; list: FllMissionDefinition[] } | null>(null);
  useEffect(() => {
    if (!fllSeason) return;
    let active = true;
    loadSeasonMissions<FllMissionDefinition>(fllSeason)
      .then((list) => active && setSeasonMissions({ season: fllSeason, list }))
      .catch(() => active && setSeasonMissions({ season: fllSeason, list: [] }));
    return () => {
      active = false;
    };
  }, [fllSeason]);
  const fll = useMemo(() => {
    if (!fllSeason || seasonMissions?.season !== fllSeason) return null;
    return { missions: missionsForTest(seasonMissions.list, test?.config?.missions, entries) };
  }, [fllSeason, seasonMissions, test, entries]);
  const { chartTheme, chartRef } = useThemeForView();

  // Métricas derivadas + execuções filtradas (valem para todas as abas).
  const derived = useMemo(
    // Protocolos não somam indicadores num "placar" (% + s não é pontuação).
    () => (test ? buildViewMetrics(protocolConfig ? "custom" : test.mode, fields, entries, fll) : { metrics: [], rows: [] }),
    [test, fields, entries, fll, protocolConfig],
  );
  const filteredEntries = useMemo(() => applyFilters(entries, view.filters), [entries, view.filters]);
  const filteredRows = useMemo(() => {
    const ids = new Set(filteredEntries.map((e) => e.id));
    return derived.rows
      .filter((r) => ids.has(r.entry.id))
      .sort((a, b) => a.entry.executionNumber - b.entry.executionNumber);
  }, [derived.rows, filteredEntries]);
  const visibleMetrics = useMemo(() => {
    const hidden = new Set(view.filters.hiddenMetrics ?? []);
    const list = derived.metrics.filter((m) => !hidden.has(m.key));
    return list.length ? list : derived.metrics;
  }, [derived.metrics, view.filters.hiddenMetrics]);
  const widgets = useMemo(
    () => view.widgets ?? defaultWidgets(derived.metrics, Boolean(fllSeason)),
    [view.widgets, derived.metrics, fllSeason],
  );

  // Atalhos: E = nova execução · 1/2/3 = abas.
  const ready = Boolean(test && modeDef);
  const isCompleted = normalizeStatus(test?.status) === "concluido";
  const isCancelled = normalizeStatus(test?.status) === "cancelado";
  const isLocked = isCompleted || isCancelled;
  useHotkey("e", () => router.push(`/dashboard/labtest/${testId}/execute`), { enabled: ready && !isLocked });
  // Foco da competição/modo: aba própria, indicadores e painéis prontos.
  const isFllRunsTest = Boolean(fllSeason);
  const focus = useMemo(
    () =>
      test ? resolveFocus({ mode: test.mode, config: (test.config ?? {}) as Record<string, unknown>, protocol: protocolDef, isFllRuns: isFllRunsTest }) : null,
    [test, protocolDef, isFllRunsTest],
  );
  const tabs = useMemo(() => tabsFor(focus, Boolean(protocolDef?.compares)), [focus, protocolDef]);
  const activeTab: ViewTab = tabs.some((t) => t.key === view.tab) ? view.tab : "analysis";
  const extraPresets = useMemo(() => (focus ? focusPresets(focus, protocolDef) : []), [focus, protocolDef]);
  const focusMain = useMemo(() => mainMetric(visibleMetrics, protocolDef), [visibleMetrics, protocolDef]);
  const focusSummary = useMemo(
    () => (focus && test ? summarizeFocus(focus, visibleMetrics, filteredRows, protocolDef, (test.config ?? {}) as Record<string, unknown>) : null),
    [focus, test, visibleMetrics, filteredRows, protocolDef],
  );
  const focusPanelWidgets = useMemo(
    () => (focus ? focusWidgets(focus, derived.metrics, protocolDef) : []),
    [focus, derived.metrics, protocolDef],
  );

  const goTab = (i: number) => tabs[i] && patchView({ tab: tabs[i].key });
  useHotkey("1", () => goTab(0), { enabled: ready });
  useHotkey("2", () => goTab(1), { enabled: ready });
  useHotkey("3", () => goTab(2), { enabled: ready });
  useHotkey("4", () => goTab(3), { enabled: ready });
  useHotkey("5", () => goTab(4), { enabled: ready });
  useHotkey("6", () => goTab(5), { enabled: ready });

  // Última execução × anterior (pontos, tempo e acerto), para o RunCompareCard.
  const compare = useMemo(() => {
    if (filteredRows.length < 2) return null;
    const booleanKeys = derived.metrics.filter((m) => m.kind === "boolean").map((m) => m.key);
    // Sem placar/tempo agregados (testes personalizados): primeiro campo de
    // pontos (maior é melhor) e primeiro campo de tempo em segundos.
    const campos = derived.metrics.filter((m) => m.group === "campo" && m.kind === "number");
    const scoreKey = campos.find((m) => !m.lowerIsBetter)?.key;
    const timeKey = campos.find((m) => m.lowerIsBetter && (m.unit ?? "s").trim() === "s")?.key;
    const side = (row: (typeof filteredRows)[number]) => {
      const total = row.values.__total ?? (scoreKey ? row.values[scoreKey] : null);
      const sec = row.values.__time ?? (timeKey ? row.values[timeKey] : null);
      const bools = booleanKeys.map((k) => row.values[k]).filter((v): v is number => v !== null && v !== undefined);
      return {
        label: `#${row.entry.executionNumber}`,
        score: typeof total === "number" ? Math.round(total) : null,
        time: typeof sec === "number" ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : null,
        success: bools.length ? Math.round((bools.reduce((a, b) => a + b, 0) / bools.length) * 100) : null,
      };
    };
    const before = side(filteredRows[filteredRows.length - 2]);
    const after = side(filteredRows[filteredRows.length - 1]);
    const any = [before.score, before.time, before.success].some((v) => v !== null);
    return any ? { before, after } : null;
  }, [filteredRows, derived.metrics]);

  if (loading) {
    return (
      <div className="dash-fill bg-base-200/40 px-4 py-8" aria-busy="true" aria-label="Carregando teste">
        <div className="mx-auto flex max-w-5xl flex-col gap-3">
          <div className="h-4 w-40 animate-pulse rounded bg-base-300/70" />
          <div className="h-8 w-72 animate-pulse rounded bg-base-300/70" />
          <div className="mt-2 h-64 animate-pulse rounded-lg bg-base-300/50" />
        </div>
      </div>
    );
  }

  if (error || !test || !modeDef) {
    return (
      <div className="dash-fill bg-base-200/40 px-4 py-8">
        <InlineAlert
          type="error"
          title="Não foi possível carregar o teste."
          className="mx-auto max-w-5xl motion-safe:animate-rise"
          action={
            <Link href="/dashboard/labtest" className={`${kit.btn} ${kit.xs}`}>
              Voltar aos testes
            </Link>
          }
        >
          {error ?? "Teste não encontrado."}
        </InlineAlert>
      </div>
    );
  }

  const Icon = modeDef.icon;
  const style = ACCENT_STYLES[modeDef.accent as AccentColor];
  const status = statusBadge(test.status);
  const isFE = isFutureEditionConfig(test.config);
  const hasNumericFields = fields.some((f) => f.type === "number");
  const numericFieldCount = fields.filter((f) => f.type === "number").length;
  const isObr = test.mode === "runs" && isObrConfig(test.config);
  const isFllRuns = test.mode === "runs" && Boolean(test.season) && !isFE && !isObr;
  const fileName = `teste-${String(test.name).replace(/\W+/g, "_").slice(0, 40)}`;
  const ctx: ViewContext = { rows: filteredRows, metrics: visibleMetrics, theme: chartTheme, fileName, fll };
  const withAside = view.showAside && activeTab !== "dashboard";

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      unwrapAction(await deleteTest(test.id));
      router.push("/dashboard/labtest");
    } catch (err) {
      setDeleting(false);
      const raw = err instanceof Error ? err.message : "";
      setDeleteError(!raw || /failed to fetch|network/i.test(raw) ? "Sem conexão com o servidor. Tente de novo." : raw);
    }
  };

  const allPresets = [...extraPresets, ...VIEW_PRESETS];
  const applyPreset = (key: string, confirmed = false) => {
    const preset = allPresets.find((p) => p.key === key);
    if (!preset) return;
    if (view.widgets?.length && !confirmed) {
      setPendingPreset(key);
      return;
    }
    setPendingPreset(null);
    setView((v) => ({
      ...v,
      tab: "dashboard",
      widgets: preset.build(derived.metrics),
      filters: { ...v.filters, ...(preset.filters ?? {}) },
    }));
  };

  const isProtocolTest = Boolean(protocolConfig && protocolDef);
  const newExecutionLabel = isFE
    ? "Nova partida"
    : isObr
      ? "Nova rodada"
      : isProtocolTest
        ? (protocolDef?.view.attemptLabel ?? "Nova tentativa")
        : "Nova execução";

  return (
    <div ref={chartRef} className="dash-fill bg-base-200/40">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        <Link href="/dashboard/labtest" className={`${kit.btn} ${kit.xs} ${kit.ghost} w-fit text-base-content/60`}>
          <ArrowLeft /> Voltar para os testes
        </Link>

        {/* Cabeçalho */}
        <header className="flex flex-col gap-4 motion-safe:animate-rise lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-tl-xl rounded-br-xl bg-primary text-primary-content">
              <FlaskConical className="size-6" />
            </div>

            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-1">
                <ToolBadge tone="secondary">
                  <Icon className="size-3" />
                  {modeDef.label}
                </ToolBadge>
                {protocolDef && protocolModality && (
                  <ToolBadge tone="primary">
                    {protocolModality.name} · {protocolDef.name}
                  </ToolBadge>
                )}
                {test.season && <ToolBadge className="font-mono uppercase">Temporada {test.season}</ToolBadge>}
                <ToolBadge tone={status.tone} dot>
                  {status.label}
                </ToolBadge>
              </div>

              <h1 className="break-words text-2xl font-black tracking-tight sm:text-3xl">{test.name}</h1>
              <p className="mt-1 text-sm text-base-content/55">
                Criado em {test.createdAt ? fmtDate(test.createdAt) : "—"} ·{" "}
                <Highlight variant="marker">
                  {entries.length} {entries.length === 1 ? "execução" : "execuções"}
                </Highlight>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!isLocked && <Link
              href={`/dashboard/labtest/${test.id}/execute`}
              className={`${kit.btn} ${kit.sm} ${kit.primary} rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm`}
              title="Atalho: E"
            >
              {isFE || isObr ? <Play /> : <Plus />}
              {newExecutionLabel}
              <span className="ml-1 hidden sm:inline [&_kbd]:border-white/40 [&_kbd]:bg-white/15 [&_kbd]:text-current">
                <Kbd>E</Kbd>
              </span>
            </Link>}
            <Link href={`/dashboard/labtest/${test.id}/export`} className={`${kit.btn} ${kit.sm}`}>
              <FileDown />
              Exportar
            </Link>
            <Link href={`/dashboard/labtest/${test.id}/edit`} className={`${kit.btn} ${kit.sm}`}>
              <Settings2 />
              Editar
            </Link>
            <ChartInThinkLab testId={test.id} disabled={!entries.length} />
            <PinToggle kind="labtest" resourceId={test.id} />
            <IconButton
              label="Excluir teste"
              icon={<Trash2 />}
              variant="danger"
              onClick={() => setConfirmDelete(true)}
            />
          </div>
        </header>

        {/* Trama do Engrena: hipóteses, tarefas e decisões ligadas a este teste. */}
        <ConnectionsPanel kind="test" id={test.id} className="rounded-xl border border-base-300 px-3 py-2.5" />

        {/* Abas + exibição */}
        <nav className="flex flex-wrap items-end justify-between gap-3">
          <ToolTabs<ViewTab>
            value={activeTab}
            onChange={(tab) => patchView({ tab })}
            className="min-w-0 basis-full overflow-x-auto overflow-y-hidden sm:flex-1 sm:basis-0 [&>button]:shrink-0"
            tabs={tabs.map(({ key, label, icon: TabIcon }, i) => ({
              value: key,
              count: key === "history" ? filteredEntries.length : key === "highlights" && view.starred.length ? view.starred.length : undefined,
              label: (
                <span className="inline-flex items-center gap-1.5" title={`Atalho: ${i + 1}`}>
                  <TabIcon className="size-4" />
                  {label}
                </span>
              ),
            }))}
          />

          <div className="dropdown dropdown-end">
            <ToolButton tabIndex={0} icon={<SlidersHorizontal />}>
              Exibir
            </ToolButton>
            <div tabIndex={0} className="dropdown-content z-30 mt-1 w-72 rounded-lg border border-base-300 bg-base-100 p-3 shadow-lg">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Exibir</p>
              <ToolSwitch label="Cards de resumo" checked={view.showSummary} onChange={(on) => patchView({ showSummary: on })} />
              <ToolSwitch label="Coluna lateral" checked={view.showAside} onChange={(on) => patchView({ showAside: on })} />
              <ToolSwitch label="Leitura do teste aberta" checked={view.showInsights} onChange={(on) => patchView({ showInsights: on })} />
              <ToolButton
                variant="ghost"
                size="xs"
                icon={<RotateCcw />}
                className="mt-2 w-full justify-start text-base-content/60"
                onClick={() => setView({ ...DEFAULT_VIEW_STATE })}
              >
                Restaurar visão padrão
              </ToolButton>
              <p className="mt-2 border-t border-base-300 pt-2 text-[11px] text-base-content/55">
                Atalhos: <Kbd>E</Kbd> nova execução · <Kbd>1</Kbd>–<Kbd>{tabs.length}</Kbd> abas
              </p>
            </div>
          </div>
        </nav>

        <p className="-mt-3 text-xs text-base-content/55">
          {activeTab === "focus" && focus ? `${focus.competition}: ${TAB_HELP.focus}` : TAB_HELP[activeTab]}
        </p>

        {protocolDef?.status === "deprecated" && protocolDef.deprecated && (
          <InlineAlert
            type="info"
            title={`“${protocolDef.name}” foi descontinuado`}
            action={
              protocolDef.deprecated.calibrabot ? (
                <Link
                  href={calibrabotHref({ origem: test.id, ...(DEPRECATED_PROTOCOL_PRESET[protocolDef.id] ?? {}) })}
                  className={`${kit.btn} ${kit.xs}`}
                >
                  Estudar no CalibraBot
                </Link>
              ) : undefined
            }
          >
            {protocolDef.deprecated.reason} O histórico deste teste continua aqui e na análise; novos testes usam o protocolo indicado.
          </InlineAlert>
        )}

        {!protocolDef?.compares && (
          <TestInsightsPanel
            mode={test.mode}
            config={test.config ?? {}}
            competitionLabel={
              protocolModality && protocolDef ? `${protocolModality.name} · ${protocolDef.name}` : null
            }
            entries={filteredEntries}
            metrics={derived.metrics}
            rows={filteredRows}
            protocol={isProtocolTest ? protocolDef : null}
            protocolConfig={isProtocolTest ? protocolConfig : null}
            versions={journal.versions}
            conclusions={journal.conclusions}
            locked={isLocked}
            hiddenByFilters={entries.length - filteredEntries.length}
            open={view.showInsights}
            onToggle={() => patchView({ showInsights: !view.showInsights })}
            onTab={(tab) => {
              patchView({ tab });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            executeHref={`/dashboard/labtest/${test.id}/execute`}
            exportHref={`/dashboard/labtest/${test.id}/export`}
            editHref={`/dashboard/labtest/${test.id}/edit`}
          />
        )}

        <ViewFilterBar
          filters={view.filters}
          onChange={(filters) => patchView({ filters })}
          metrics={derived.metrics}
          total={entries.length}
          shown={filteredEntries.length}
          onPreset={applyPreset}
          presetsOpenRef={presetsButtonRef}
          isFll={isFllRuns}
          extraPresets={extraPresets}
        />

        {/* Resumo (FLL/OBR/FE já trazem os próprios cards na análise) */}
        {view.showSummary && !isFllRuns && !isFE && !isObr && !isProtocolTest && (
          <OverviewStats mode={test.mode} fields={fields} entries={filteredEntries} />
        )}

        <div className={`grid grid-cols-1 items-start gap-6 ${withAside ? "xl:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
          <div key={activeTab} className="flex min-w-0 flex-col gap-6 motion-safe:animate-rise">
            {activeTab === "focus" && focus && focusSummary && (
              <FocusPanel
                focus={focus}
                summary={focusSummary}
                widgets={focusPanelWidgets}
                ctx={ctx}
                executeHref={isLocked ? undefined : `/dashboard/labtest/${test.id}/execute`}
                onUseInDashboard={() => applyPreset(`focus-${focus.key}`)}
              />
            )}

            {activeTab === "highlights" && (
              <HighlightsPanel
                rows={filteredRows}
                metrics={visibleMetrics}
                main={focusMain}
                starred={view.starred}
                onToggleStar={(id) =>
                  patchView({ starred: view.starred.includes(id) ? view.starred.filter((x) => x !== id) : [...view.starred, id].slice(-50) })
                }
              />
            )}

            {activeTab === "analysis" && (
              <section className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">Análise dos dados</h2>
                  <p className="mt-1 text-sm text-base-content/50">
                    Gráficos padrão deste modo, com os filtros aplicados. Quer montar do seu jeito? Use{" "}
                    <button type="button" className="font-semibold text-primary hover:underline" onClick={() => patchView({ tab: "dashboard" })}>
                      <Highlight variant="underline" tone="primary">Meu painel</Highlight>
                    </button>{" "}
                    (<Kbd>2</Kbd>).
                  </p>
                </div>

                {isProtocolTest && protocolDef?.compares ? (
                  <StrategyComparisonView testId={test.id} />
                ) : isProtocolTest && protocolDef && protocolConfig ? (
                  <ProtocolAnalysisView
                    protocol={protocolDef}
                    config={protocolConfig}
                    entries={filteredEntries}
                    versions={journal.versions}
                    executeHref={isLocked ? undefined : `/dashboard/labtest/${test.id}/execute`}
                  />
                ) : isFE ? (
                  <FutureEditionAnalysis entries={filteredEntries} />
                ) : isObr ? (
                  <ObrRoundAnalysis entries={filteredEntries} arena={getObrArena(test.config)} testId={test.id} />
                ) : isFllRuns ? (
                  <FllRunsCharts
                    entries={filteredEntries}
                    accent={modeDef.accent}
                    missions={fll?.missions ?? null}
                    loadFailed={Boolean(seasonMissions && seasonMissions.list.length === 0)}
                    theme={chartTheme}
                    fileName={fileName}
                    executeHref={isLocked ? undefined : `/dashboard/labtest/${test.id}/execute`}
                  />
                ) : test.mode === "runs" ? (
                  hasNumericFields ? (
                    <div className="flex flex-col gap-4">
                      <TotalEvolutionChart fields={fields} entries={filteredEntries} />
                      {numericFieldCount > 1 && <FieldComparisonChart fields={fields} entries={filteredEntries} />}
                    </div>
                  ) : (
                    <EmptyState>
                      <FlaskConical className="mx-auto mb-3 size-8 text-base-content/30" />
                      Ainda não há dados numéricos para analisar. Registre execuções com campos numéricos.
                    </EmptyState>
                  )
                ) : (
                  <LabTestModeCharts
                    mode={test.mode}
                    config={test.config}
                    fields={fields}
                    entries={filteredEntries}
                    accent={modeDef.accent}
                  />
                )}
              </section>
            )}

            {activeTab === "dashboard" && focus && (
              <PanelLibrary
                widgets={widgets}
                panels={view.panels}
                onPanels={(panels) => patchView({ panels })}
                onLoad={(next) => patchView({ widgets: next })}
                templateScope={focus.key === "calibrabot" && typeof test.config?.biblioteca === "string" ? `calibrabot-${test.config.biblioteca}` : focus.key}
                competition={focus.competition}
                presets={extraPresets}
                onPreset={(key) => applyPreset(key)}
              />
            )}
            {activeTab === "dashboard" && (
              <ViewDashboard
                widgets={widgets}
                onChange={(next) => patchView({ widgets: next })}
                ctx={ctx}
                onOpenPresets={() => presetsButtonRef.current?.focus()}
              />
            )}

            {activeTab === "versions" && (
              <section className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">Versões, evidências e conclusões</h2>
                  <p className="mt-1 text-sm text-base-content/50">
                    Cada execução fica ligada à versão vigente quando foi registrada. Mudar o robô não altera resultados antigos.
                  </p>
                </div>
                <TestJournal testId={test.id} journal={journal} locked={isCancelled} />
              </section>
            )}

            {activeTab === "history" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">Histórico de execuções</h2>
                    <p className="mt-1 text-sm text-base-content/50">
                      Abra um cartão para ver o detalhe ou troque para a tabela para comparar tudo de uma vez.
                    </p>
                  </div>
                  <Segmented
                    label="Formato do histórico"
                    value={view.historyLayout}
                    onChange={(historyLayout) => patchView({ historyLayout })}
                    options={[
                      { value: "cards", label: "Cartões", icon: <Rows3 /> },
                      { value: "table", label: "Tabela", icon: <Table2 /> },
                    ]}
                  />
                </div>

                {view.historyLayout === "table" ? (
                  <Panel title="Execuções" icon={<Table2 />}>
                    <ViewWidgetBody
                      widget={{ id: "history", type: "table-entries", title: "Execuções", metrics: visibleMetrics.map((m) => m.key), size: "full", options: {} }}
                      ctx={ctx}
                      height={420}
                    />
                  </Panel>
                ) : (
                  <EntryHistory
                    fields={fields}
                    entries={filteredEntries}
                    accent={modeDef.accent}
                    // Protocolos não têm "total" somando indicadores: histórico por campos.
                    mode={isProtocolTest ? "custom" : test.mode}
                    season={test.season}
                    futureEdition={isFE}
                    obr={isObr}
                  />
                )}
              </section>
            )}
          </div>

          {withAside && (
            <aside className="flex flex-col gap-4 motion-safe:animate-rise xl:sticky xl:top-20" style={{ animationDelay: "80ms" }}>
              {!isLocked && <div className="rounded-tl-2xl rounded-tr-md rounded-br-2xl rounded-bl-md bg-primary p-5 text-primary-content">
                {isFE || isObr ? <Play className="mb-3 size-7 opacity-80" /> : <ClipboardList className="mb-3 size-7 opacity-80" />}
                <h3 className="text-lg font-black leading-tight">
                  {isFE ? "Jogar uma nova partida" : isObr ? "Jogar uma nova rodada" : "Registrar nova execução"}
                </h3>
                <p className="mt-1.5 text-sm opacity-85">
                  {isFE
                    ? "Cronômetro, pontuação ao vivo e análise em gráficos ao fim de cada partida."
                    : isObr
                      ? "Cronômetro, perigos, falhas e sala de resgate: cada rodada alimenta a análise."
                      : "Cada execução alimenta os gráficos e o histórico deste teste."}
                </p>
                <Link
                  href={`/dashboard/labtest/${test.id}/execute`}
                  className={`${kit.btn} ${kit.sm} mt-4 w-full border-transparent bg-base-100 text-base-content hover:bg-base-200`}
                >
                  {isFE || isObr ? <Play /> : <Plus />}
                  {newExecutionLabel}
                </Link>
              </div>}

              {compare && (
                <RunCompareCard
                  title="Última execução × anterior"
                  before={compare.before}
                  after={compare.after}
                  className="rounded-lg! [&_header]:px-4 [&_header]:py-3 [&>div]:px-4"
                />
              )}

              <Panel title="Sobre o teste" icon={<FlaskConical />}>
                <FactList
                  className="[&>div]:py-2"
                  items={[
                    { label: "Modo", value: modeDef.label },
                    ...(protocolModality ? [{ label: "Competição", value: protocolModality.name }] : []),
                    ...(protocolDef ? [{ label: "Protocolo", value: protocolDef.name }] : []),
                    ...(protocolConfig?.objective ? [{ label: "Objetivo", value: protocolConfig.objective }] : []),
                    ...(protocolConfig?.conditions ? [{ label: "Condições", value: protocolConfig.conditions }] : []),
                    ...(test.season ? [{ label: "Temporada", value: String(test.season).toUpperCase() }] : []),
                    { label: "Status", value: <ToolBadge tone={status.tone} dot>{status.label}</ToolBadge> },
                    { label: "Criado em", value: test.createdAt ? fmtDate(test.createdAt) : "—" },
                    { label: "Execuções", value: entries.length },
                    { label: "Campos", value: fields.length },
                    { label: "Código", value: <Code>{String(test.id).slice(0, 8)}</Code> },
                  ]}
                />
                <div className="mt-3">
                  {test.description ? (
                    <p className="whitespace-pre-wrap text-[13px] leading-6 text-base-content/65">{test.description}</p>
                  ) : (
                    <p className="text-[13px] italic text-base-content/40">Nenhuma descrição adicionada.</p>
                  )}
                </div>

                {labels && (
                  <div className="mt-3 border-t border-base-300 pt-3">
                    <ResourceLabels
                      kind="labtest"
                      resourceId={test.id}
                      initialTags={labels.tags}
                      initialMilestone={labels.milestone}
                    />
                  </div>
                )}
              </Panel>

              {entries.length > 0 && !isCancelled && <PassAlong testId={test.id} />}

              {(test.mode === "runs" || test.mode === "individual" || test.mode === "custom") && (
                <TestLinksPanel
                  testId={test.id}
                  competitive={test.mode === "runs"}
                  locked={isCancelled}
                  library={protocolDef ? MODALITY_LIBRARY[`${protocolDef.competition}/${protocolDef.modality}`] : undefined}
                />
              )}

              {entries.length > 0 && (
                <Panel title="Últimas execuções" icon={<History />} padded={false}>
                  <ul className="divide-y divide-base-300">
                    {[...entries].slice(-4).reverse().map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setView((v) => ({
                              ...v,
                              tab: "history",
                              filters: { ...v.filters, range: "all", search: `#${entry.executionNumber}` },
                            }))
                          }
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] transition-colors duration-[var(--duration-fast)] hover:bg-base-content/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                          title="Ver no histórico"
                        >
                          <span className="font-mono font-semibold">#{entry.executionNumber}</span>
                          <span className="text-xs text-base-content/50">{fmtDate(entry.createdAt)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </aside>
          )}
        </div>
      </div>

      <ToolDialog
        open={confirmDelete}
        onClose={() => !deleting && setConfirmDelete(false)}
        title="Excluir este teste?"
        description={`"${test.name}" e as ${entries.length} execuções somem para todos da equipe.`}
        footer={
          <>
            <ToolButton onClick={() => setConfirmDelete(false)} disabled={deleting}>
              Cancelar
            </ToolButton>
            <ToolButton
              variant="danger"
              className="border-error bg-error text-error-content hover:bg-error/90"
              icon={deleting ? <ToolSpinner size="xs" /> : <Trash2 />}
              onClick={handleDelete}
              disabled={deleting}
            >
              Excluir teste
            </ToolButton>
          </>
        }
      >
        <InlineAlert type={deleteError ? "error" : "warning"}>
          {deleteError ?? "Essa ação não pode ser desfeita. Exporte os dados antes, se precisar deles."}
        </InlineAlert>
      </ToolDialog>

      <ToolDialog
        open={pendingPreset !== null}
        onClose={() => setPendingPreset(null)}
        title="Trocar o painel atual?"
        description={`Os blocos de "Meu painel" serão trocados pelo modo "${allPresets.find((p) => p.key === pendingPreset)?.label ?? ""}".`}
        footer={
          <>
            <ToolButton onClick={() => setPendingPreset(null)}>Manter o atual</ToolButton>
            <ToolButton variant="primary" onClick={() => pendingPreset && applyPreset(pendingPreset, true)}>
              Trocar painel
            </ToolButton>
          </>
        }
      />
    </div>
  );
}

/** Tema dos gráficos lido do daisyUI ativo, para os blocos do painel. */
function useThemeForView() {
  const { ref, theme } = useChartTheme();
  return { chartRef: ref, chartTheme: theme };
}
