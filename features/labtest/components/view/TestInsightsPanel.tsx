"use client";

// "Leitura do teste": o que está indo bem, o que merece atenção e o que dá
// para fazer agora. Funciona para qualquer modo (Competitivo, CalibraBot,
// Personalizado); nos protocolos usa os indicadores e metas do protocolo.

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileDown,
  GitBranch,
  Info,
  LayoutDashboard,
  Lightbulb,
  Play,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { ToolButton } from "@/components/stage/tool/Tool";
import {
  buildInsights,
  fmt,
  type Insight,
  type InsightSeries,
  type InsightTab,
  type NextStepKind,
} from "@/features/labtest/analytics/insights";
import { analyzeProtocol } from "@/features/labtest/analytics/summary";
import { buildInsightProfile } from "@/features/labtest/analytics/insight-profiles";
import { mean } from "@/features/labtest/core/statistics";
import type { ProtocolDefinition, ProtocolMetricDef, ProtocolTestConfig } from "@/features/labtest/core/types";
import type { TestEntry } from "@/features/labtest/types";
import type { ViewMetric, ViewRow } from "@/features/labtest/lib/view-dashboard";
import type { TestConclusionDTO, TestVersionDTO } from "@/features/labtest/lib/versions";
import { toAnalyzedAttempts } from "@/features/labtest/components/protocol/ProtocolAnalysisView";

const isPercentMetric = (m: ProtocolMetricDef) =>
  m.format === "percent" || m.aggregate === "rate" || m.aggregate === "reliability";

const DIRECTION_TEXT = { maximize: "≥", minimize: "≤", target: "≈" } as const;

const STEP_ICON: Record<NextStepKind, LucideIcon> = {
  execute: Play,
  version: GitBranch,
  conclusion: Lightbulb,
  dashboard: LayoutDashboard,
  export: FileDown,
  complete: ClipboardCheck,
  history: ArrowRight,
};

const TAB_LABEL: Record<InsightTab, string> = {
  analysis: "Ver na análise",
  dashboard: "Abrir painel",
  history: "Ver execuções",
  versions: "Ver versões",
};

function InsightItem({ insight, onTab }: { insight: Insight; onTab: (tab: InsightTab) => void }) {
  const Icon = insight.tone === "positive" ? (insight.id === "trend" ? TrendingUp : CheckCircle2) : insight.tone === "info" ? Info : AlertTriangle;
  const iconCls =
    insight.tone === "positive" ? "text-success" : insight.tone === "info" ? "text-info" : "text-warning";
  return (
    <li className="flex gap-2.5 py-2.5 first:pt-0 last:pb-0">
      <Icon className={`mt-0.5 size-4 shrink-0 ${iconCls}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-5">{insight.title}</p>
        {insight.detail && <p className="mt-0.5 text-xs leading-5 text-base-content/60">{insight.detail}</p>}
        {insight.tab && (
          <button
            type="button"
            onClick={() => onTab(insight.tab!)}
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            {TAB_LABEL[insight.tab]} <ArrowRight className="size-3" />
          </button>
        )}
      </div>
    </li>
  );
}

function Column({
  title,
  icon: Icon,
  tone,
  children,
  empty,
  count,
}: {
  title: string;
  icon: LucideIcon;
  tone: string;
  children: React.ReactNode;
  empty: string;
  count: number;
}) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
        <span className={`flex size-7 items-center justify-center rounded-tl-md rounded-br-md ${tone}`}>
          <Icon className="size-3.5" />
        </span>
        {title}
        {count > 0 && <span className="rounded bg-base-200 px-1.5 font-mono text-[10px] text-base-content/60">{count}</span>}
      </h3>
      {count === 0 ? <p className="text-xs text-base-content/50">{empty}</p> : children}
    </section>
  );
}

/** Junta duas listas sem repetir o mesmo assunto (id). */
function mergeInsights(first: Insight[], second: Insight[], max: number) {
  const seen = new Set<string>();
  return [...first, ...second].filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true))).slice(0, max);
}

export function TestInsightsPanel({
  mode,
  config,
  competitionLabel,
  entries,
  metrics,
  rows,
  protocol,
  protocolConfig,
  versions,
  conclusions,
  locked,
  hiddenByFilters,
  open,
  onToggle,
  onTab,
  executeHref,
  exportHref,
  editHref,
}: {
  /** Modo gravado do teste ("runs" = Competitivo). */
  mode: string;
  config: Record<string, unknown>;
  /** "FLL Challenge · Round 2:30", quando o teste é competitivo. */
  competitionLabel: string | null;
  entries: TestEntry[];
  metrics: ViewMetric[];
  rows: ViewRow[];
  protocol: ProtocolDefinition | null;
  protocolConfig: ProtocolTestConfig | null;
  versions: TestVersionDTO[];
  conclusions: TestConclusionDTO[];
  locked: boolean;
  /** Execuções escondidas pelos filtros da página (a leitura usa só as visíveis). */
  hiddenByFilters: number;
  open: boolean;
  onToggle: () => void;
  onTab: (tab: InsightTab) => void;
  executeHref: string;
  exportHref: string;
  editHref: string;
}) {
  // Instante da abertura da página (para "sem execuções há N dias").
  const [now] = useState(() => Date.now());
  const result = useMemo(() => {
    const ordered = [...rows].sort((a, b) => a.entry.executionNumber - b.entry.executionNumber);
    let primary: InsightSeries | null = null;
    let others: InsightSeries[] = [];
    let goals: { label: string; met: boolean | null; text: string }[] = [];
    let failures: { label: string; count: number }[] = [];
    let failureBase = 0;
    let invalid = 0;
    // Valor do indicador principal por execução (para comparar versões).
    let primaryBy: { versionId: string | null; value: number | null }[] = [];
    let title = "";
    let focus = "";
    let profileHighlights: Insight[] = [];
    let profileAttention: Insight[] = [];

    if (protocol && protocolConfig && protocol.metrics.length) {
      const analysis = analyzeProtocol(protocol, protocolConfig.settings, protocolConfig.goals, toAnalyzedAttempts(entries));
      const toSeries = (m: ProtocolMetricDef): InsightSeries => ({
        key: m.key,
        label: m.label,
        unit: m.unit,
        percent: isPercentMetric(m),
        direction: m.direction,
        points: analysis.series.map((s) => ({ n: s.executionNumber, value: s.values[m.key] ?? null })),
      });
      const pm = protocol.metrics.find((m) => m.key === protocol.view.primaryMetric) ?? protocol.metrics[0];
      primary = toSeries(pm);
      title = `Competição · ${competitionLabel ?? protocol.name}`;
      focus = `${pm.label} como indicador principal. Sucesso: ${protocol.successCriteria}`;
      goals = analysis.metrics
        .filter((m) => m.goal)
        .map((m) => ({
          label: m.metric.label,
          met: m.goal!.met,
          text: `Meta ${DIRECTION_TEXT[m.goal!.direction]} ${fmt(m.goal!.target, { unit: m.metric.unit, percent: isPercentMetric(m.metric) || m.metric.aggregate === "cv" })} · atual ${fmt(m.value, { unit: m.metric.unit, percent: isPercentMetric(m.metric) || m.metric.aggregate === "cv" })} (n=${m.n})`,
        }));
      failures = analysis.failures;
      failureBase = analysis.valid;
      invalid = analysis.invalid;
      primaryBy = analysis.series.map((s) => ({ versionId: s.versionId, value: s.values[pm.key] ?? null }));
    } else {
      // Leitura conforme o tipo de teste (competição, CalibraBot, personalizado).
      const profile = buildInsightProfile({ mode, config, metrics, rows: ordered, competitionLabel });
      title = profile.title;
      focus = profile.focus;
      primary = profile.primary;
      others = profile.others;
      profileHighlights = profile.highlights;
      profileAttention = profile.attention;
      const pk = profile.primary?.key;
      primaryBy = pk ? ordered.map((r) => ({ versionId: r.entry.versionId ?? null, value: r.values[pk] ?? null })) : [];
    }

    // Versão vigente com execuções × o grupo anterior (versão ou "antes das versões").
    let versionComparison = null;
    const groups = [null, ...versions.map((v) => v.id)].filter((id) => primaryBy.some((p) => p.versionId === id));
    if (groups.length >= 2) {
      const [prev, curr] = groups.slice(-2);
      const pick = (id: string | null) => primaryBy.filter((p) => p.versionId === id).map((p) => p.value);
      const name = (id: string | null) => {
        const v = versions.find((x) => x.id === id);
        return v ? `v${v.number} (${v.name})` : "antes das versões";
      };
      const before = pick(prev);
      const after = pick(curr);
      versionComparison = {
        from: name(prev),
        to: name(curr),
        before: mean(before),
        after: mean(after),
        nBefore: before.filter((v) => v !== null).length,
        nAfter: after.filter((v) => v !== null).length,
      };
    }

    const lastEntry = [...entries].sort((a, b) => b.executionNumber - a.executionNumber)[0];
    const generic = buildInsights({
      primary,
      others,
      attempts: entries.length,
      invalid,
      lastExecutedAt: lastEntry?.createdAt ?? null,
      now,
      open: !locked,
      goals,
      failures,
      failureBase,
      versions: versions.length,
      conclusions: conclusions.length,
      versionComparison,
    });
    // "Pontos deixados na mesa" já fala das missões fracas.
    const genericAttention = profileAttention.some((a) => a.id === "points-left")
      ? generic.attention.filter((a) => !a.id.startsWith("weak-"))
      : generic.attention;
    const order = { attention: 0, info: 1, positive: 2 } as const;
    return {
      ...generic,
      title,
      focus,
      highlights: mergeInsights(profileHighlights, generic.highlights, 5),
      attention: mergeInsights(profileAttention, genericAttention, 6).sort((a, b) => order[a.tone] - order[b.tone]),
    };
  }, [mode, config, competitionLabel, entries, metrics, rows, protocol, protocolConfig, versions, conclusions, locked, now]);

  const attentionCount = result.attention.filter((a) => a.tone === "attention").length;

  return (
    <section aria-labelledby="test-insights" className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-200/40 p-4 motion-safe:animate-rise">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 id="test-insights" className="flex items-center gap-2 text-base font-black tracking-tight">
            <Sparkles className="size-4 text-primary" />
            Leitura do teste
          </h2>
          {result.title && (
            <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-base-content/50">{result.title}</p>
          )}
          {open && result.focus && <p className="mt-1 max-w-3xl text-[13px] text-base-content/70">{result.focus}</p>}
          <p className="mt-0.5 text-xs text-base-content/55">
            {result.sampleNote}
            {hiddenByFilters > 0 && ` Considera só as execuções filtradas (${hiddenByFilters} ocultas).`}
            {!open && ` · ${result.highlights.length} destaques · ${attentionCount} pontos de atenção`}
          </p>
        </div>
        <ToolButton
          variant="ghost"
          size="xs"
          icon={open ? <ChevronUp /> : <ChevronDown />}
          aria-expanded={open}
          aria-controls="test-insights-body"
          onClick={onToggle}
        >
          {open ? "Recolher" : "Mostrar"}
        </ToolButton>
      </div>

      {open && (
        <div id="test-insights-body" className="mt-3 grid gap-3 lg:grid-cols-3">
          <Column title="Destaques" icon={CheckCircle2} tone="bg-success/15 text-success" count={result.highlights.length} empty="Nada em destaque ainda: com mais execuções, os bons resultados aparecem aqui.">
            <ul className="divide-y divide-base-300">
              {result.highlights.map((i) => (
                <InsightItem key={i.id} insight={i} onTab={onTab} />
              ))}
            </ul>
          </Column>

          <Column title="Pontos de atenção" icon={AlertTriangle} tone="bg-warning/20 text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]" count={result.attention.length} empty="Nenhum ponto de atenção agora.">
            <ul className="divide-y divide-base-300">
              {result.attention.map((i) => (
                <InsightItem key={i.id} insight={i} onTab={onTab} />
              ))}
            </ul>
          </Column>

          <Column title="O que fazer agora" icon={ArrowRight} tone="bg-primary/10 text-primary" count={result.nextSteps.length} empty="Teste encerrado: consulte as análises e as conclusões.">
            <ul className="flex flex-col gap-2">
              {result.nextSteps.map((step, index) => {
                const Icon = STEP_ICON[step.kind];
                const body = (
                  <>
                    <Icon className="mt-0.5 size-4 shrink-0" />
                    <span className="min-w-0 text-left">
                      <span className="block text-[13px] font-semibold">{step.label}</span>
                      <span className={`block text-[11px] ${index === 0 && step.kind !== "complete" ? "opacity-85" : "text-base-content/55"}`}>{step.detail}</span>
                    </span>
                  </>
                );
                const cls = `flex w-full items-start gap-2.5 rounded-tl-lg rounded-br-lg border px-3 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                  index === 0
                    ? "border-transparent bg-primary text-primary-content hover:bg-primary/90"
                    : "border-base-300 bg-base-100 hover:border-base-content/30"
                }`;
                const href =
                  step.kind === "execute" ? executeHref : step.kind === "export" ? exportHref : step.kind === "complete" ? editHref : null;
                return (
                  <li key={step.kind}>
                    {href ? (
                      <Link href={href} className={cls}>
                        {body}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className={cls}
                        onClick={() =>
                          onTab(step.kind === "dashboard" ? "dashboard" : step.kind === "history" ? "history" : "versions")
                        }
                      >
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Column>
        </div>
      )}
    </section>
  );
}
