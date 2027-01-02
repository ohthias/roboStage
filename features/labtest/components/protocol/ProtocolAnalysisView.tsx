"use client";

// Análise de um teste de protocolo (aba Análise): indicadores com tamanho da
// amostra e metas, evolução por tentativa, falhas, comparação entre versões,
// análise por item/grupo, gargalos de ciclo e linha do tempo da sincronização.

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CircleDashed,
  GitCompareArrows,
  LineChart as LineChartIcon,
  ListTree,
  Plus,
  Timer,
  XCircle,
} from "lucide-react";
import { InlineAlert, Panel, ToolBadge } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { SeriesChartPanel } from "@/features/labtest/components/charts/SeriesChart";
import { CategoryChartPanel } from "@/features/labtest/components/charts/CategoryChart";
import { EmptyState } from "@/features/labtest/components/shared";
import {
  analyzeProtocol,
  breakdown,
  compareVersions,
  minSampleOf,
  stageBottlenecks,
  type AnalyzedAttempt,
  type MetricSummary,
} from "@/features/labtest/analytics/summary";
import { asNumber, settingList } from "@/features/labtest/core/validation";
import { metricContext } from "@/features/labtest/protocols/runtime";
import { EVENT_STATUS_ORDER, eventStatus } from "./ProtocolParts";
import type { ProtocolDefinition, ProtocolMetricDef, ProtocolTestConfig } from "@/features/labtest/core/types";
import type { TestEntry } from "@/features/labtest/types";
import type { TestVersionDTO } from "@/features/labtest/lib/versions";
import { ToolSelectBox, ToolTable } from "@/components/kit";

const isPercent = (m: ProtocolMetricDef) =>
  m.format === "percent" || m.aggregate === "rate" || m.aggregate === "reliability" || m.aggregate === "cv";

export function formatMetric(m: ProtocolMetricDef, value: number | null): string {
  if (value === null) return "—";
  if (isPercent(m)) return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  const digits = m.format === "int" ? 0 : 2;
  const text = value.toLocaleString("pt-BR", { maximumFractionDigits: digits });
  return m.unit ? `${text} ${m.unit}` : text;
}

const DIRECTION_TEXT = { maximize: "≥", minimize: "≤", target: "≈" } as const;

function MetricCard({ summary, primary }: { summary: MetricSummary; primary: boolean }) {
  const { metric, value, n, missing, goal } = summary;
  return (
    <div
      className={`flex flex-col gap-1.5 rounded-tl-2xl rounded-br-2xl border p-4 ${
        primary ? "border-primary/25 bg-primary/8" : "border-base-300 bg-base-100"
      }`}
    >
      <p className="stage-label truncate text-base-content/60" title={metric.description ?? metric.label}>
        {metric.label}
      </p>
      <p className="text-2xl font-black tracking-tight tabular-nums">{formatMetric(metric, value)}</p>
      <p className="text-[11px] text-base-content/50">
        n = {n}
        {missing > 0 && ` · ${missing} sem dado`}
        {value === null && n > 0 && n < minSampleOf(metric) && ` · precisa de ${minSampleOf(metric)}`}
      </p>
      {goal && (
        <span className="mt-0.5">
          <ToolBadge tone={goal.met === null ? "ink" : goal.met ? "success" : "warning"}>
            {goal.met === null ? <CircleDashed className="size-3" /> : goal.met ? <CheckCircle2 className="size-3" /> : <XCircle className="size-3" />}
            Meta {DIRECTION_TEXT[goal.direction]} {formatMetric(metric, goal.target)}
          </ToolBadge>
        </span>
      )}
    </div>
  );
}

/** Linha do tempo da sincronização: previsto (vazado) × real (cheio) por evento. */
function SyncTimeline({
  events,
  attempt,
  tolerance,
}: {
  events: { id: string; name: string; expected: number | null }[];
  attempt: AnalyzedAttempt;
  tolerance: number;
}) {
  const results = new Map((attempt.record.events ?? []).map((e) => [e.eventId, e]));
  const actual = new Map([...results].map(([id, e]) => [id, e.actualSec]));
  const span = Math.max(
    1,
    ...events.map((e) => e.expected ?? 0),
    ...[...actual.values()].map((v) => v ?? 0),
  );
  const pct = (v: number) => `${Math.min(100, (v / span) * 100)}%`;
  return (
    <ol className="flex flex-col gap-2" aria-label={`Linha do tempo da tentativa #${attempt.executionNumber}`}>
      {events.map((event) => {
        const real = actual.get(event.id) ?? null;
        const err = real !== null && event.expected !== null ? real - event.expected : null;
        const status = eventStatus(results.get(event.id), event.expected, tolerance);
        const ok = status === "ok";
        return (
          <li key={event.id} className="grid grid-cols-[8rem_1fr_5rem] items-center gap-3 text-xs sm:grid-cols-[12rem_1fr_6rem]">
            <span className="truncate font-medium" title={event.name}>
              {event.name}
            </span>
            <span className="relative h-5 rounded-full bg-base-200">
              {event.expected !== null && (
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-base-content/50 bg-base-100"
                  style={{ left: pct(event.expected) }}
                  title={`Previsto: ${event.expected} s`}
                />
              )}
              {real !== null && (
                <span
                  className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${ok ? "bg-success" : "bg-warning"}`}
                  style={{ left: pct(real) }}
                  title={`Real: ${real} s`}
                />
              )}
            </span>
            <span className="text-right font-mono tabular-nums">
              {status && real === null ? (
                <span className={status === "ok" ? "text-success" : status === "missed" || status === "wrong" ? "text-error" : "text-warning-content"}>
                  {STATUS_TEXT[status]}
                </span>
              ) : real === null ? (
                <span className="text-base-content/40">sem marcação</span>
              ) : err === null ? (
                "—"
              ) : (
                `${err > 0 ? "+" : ""}${err.toFixed(2)} s`
              )}
            </span>
          </li>
        );
      })}
      <li className="flex flex-wrap gap-4 pt-1 text-[11px] text-base-content/55">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-base-content/50" /> previsto
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-success" /> real, dentro de ±{tolerance} s
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-warning" /> real, fora da tolerância
        </span>
      </li>
    </ol>
  );
}

const STATUS_TEXT: Record<(typeof EVENT_STATUS_ORDER)[number], string> = {
  ok: "no tempo",
  early: "antecipado",
  late: "atrasado",
  missed: "não executado",
  wrong: "incorreto",
};

export function toAnalyzedAttempts(entries: TestEntry[]): AnalyzedAttempt[] {
  return entries.flatMap((e) =>
    e.protocol
      ? [{ id: e.id, executionNumber: e.executionNumber, createdAt: e.createdAt, versionId: e.versionId ?? null, record: e.protocol }]
      : [],
  );
}

export default function ProtocolAnalysisView({
  protocol,
  config,
  entries,
  versions,
  executeHref,
}: {
  protocol: ProtocolDefinition;
  config: ProtocolTestConfig;
  entries: TestEntry[];
  versions: TestVersionDTO[];
  executeHref?: string;
}) {
  const attempts = useMemo(() => toAnalyzedAttempts(entries), [entries]);
  const ctx = useMemo(() => metricContext(config), [config]);
  const analysis = useMemo(() => analyzeProtocol(protocol, ctx, config.goals, attempts), [protocol, ctx, config.goals, attempts]);
  const rows = useMemo(() => breakdown(protocol, ctx, attempts), [protocol, ctx, attempts]);
  const s = protocol.structure ?? {};

  const primary = protocol.metrics.find((m) => m.key === protocol.view.primaryMetric) ?? protocol.metrics[0];
  const chartable = protocol.metrics.filter(
    (m) => !m.qualitative && m.aggregate !== "cv" && m.aggregate !== "stdDev" && m.aggregate !== "reliability",
  );
  const [chartMetrics, setChartMetrics] = useState<string[]>(() => (primary ? [primary.key] : []));

  const versionOrder = useMemo(() => [null, ...versions.map((v) => v.id)], [versions]);
  const byVersion = useMemo(
    () => compareVersions(protocol, ctx, attempts, versionOrder),
    [protocol, ctx, attempts, versionOrder],
  );
  const versionName = (id: string | null) =>
    id === null ? "Antes das versões" : (versions.find((v) => v.id === id)?.name ?? "Versão removida");

  const syncEvents = s.events
    ? settingList(config.settings, s.events.list).map((e) => ({ id: e.id, name: String(e.name), expected: asNumber(e.expectedSec) }))
    : [];
  const lastValid = [...attempts].reverse().find((a) => a.record.valid && (a.record.events?.length ?? 0) > 0) ?? null;
  const [timelineId, setTimelineId] = useState<string | null>(null);
  const timelineAttempt = attempts.find((a) => a.id === timelineId) ?? lastValid;

  if (!primary) return null;

  if (analysis.valid === 0) {
    return (
      <EmptyState>
        <BarChart3 className="mx-auto mb-3 size-8 text-base-content/30" />
        {analysis.attempts === 0
          ? "Nenhuma tentativa registrada ainda. Os indicadores aparecem a partir da primeira."
          : "Só há tentativas marcadas como inválidas. Elas ficam no histórico, fora das estatísticas."}
        {executeHref && (
          <div className="mt-4">
            <Link href={executeHref} className={`${kit.btn} ${kit.sm} ${kit.primary}`}>
              <Plus /> {protocol.view.attemptLabel ?? "Registrar tentativa"}
            </Link>
          </div>
        )}
      </EmptyState>
    );
  }

  const seriesRows = analysis.series.map((row) => ({
    __name: `#${row.executionNumber}`,
    __title: `Tentativa #${row.executionNumber} · ${new Date(row.createdAt).toLocaleDateString("pt-BR")}`,
    __x: row.executionNumber,
    ...Object.fromEntries(chartMetrics.map((k) => [k, row.values[k] ?? null])),
  }));

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-base-content/55">
        Baseado em <b>{analysis.valid}</b> {analysis.valid === 1 ? "tentativa válida" : "tentativas válidas"}
        {analysis.invalid > 0 && ` (${analysis.invalid} fora das estatísticas)`}.{" "}
        “Sem dado” é tentativa sem aquele valor — não entra como zero.
      </p>

      {protocol.notice && <InlineAlert type="warning">{protocol.notice}</InlineAlert>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-label="Indicadores medidos">
        {analysis.metrics
          .filter((m) => !m.metric.qualitative)
          .map((m) => (
            <MetricCard key={m.metric.key} summary={m} primary={m.metric.key === primary.key} />
          ))}
      </section>

      {analysis.metrics.some((m) => m.metric.qualitative && m.n > 0) && (
        <section aria-labelledby="qualitative-title" className="rounded-xl border border-dashed border-base-300 p-4">
          <h3 id="qualitative-title" className="text-sm font-semibold">
            Avaliação da equipe
          </h3>
          <p className="mb-3 text-xs text-base-content/55">
            Notas dadas pela própria equipe nos critérios que vocês definiram. Servem para acompanhar a evolução — não são nota oficial de banca.
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {analysis.metrics
              .filter((m) => m.metric.qualitative)
              .map((m) => (
                <MetricCard key={m.metric.key} summary={m} primary={false} />
              ))}
          </div>
        </section>
      )}

      {(protocol.askOutcome || analysis.goals.total > 0) && (
        <div className="flex flex-wrap gap-2 text-xs">
          {protocol.askOutcome && (
            <>
              <ToolBadge tone="success">{analysis.outcomes.success} sucesso</ToolBadge>
              <ToolBadge tone="warning">{analysis.outcomes.partial} parcial</ToolBadge>
              <ToolBadge tone="primary">{analysis.outcomes.failure} falha</ToolBadge>
            </>
          )}
          {analysis.goals.total > 0 && (
            <ToolBadge tone={analysis.goals.met === analysis.goals.total ? "success" : "ink"}>
              Metas: {analysis.goals.met}/{analysis.goals.total} atingidas
            </ToolBadge>
          )}
        </div>
      )}

      <SeriesChartPanel
        title="Evolução por tentativa"
        subtitle="Escolha os indicadores abaixo. Tentativas sem dado ficam vazias no gráfico."
        icon={LineChartIcon}
        series={chartMetrics
          .map((k) => protocol.metrics.find((m) => m.key === k))
          .filter((m): m is ProtocolMetricDef => Boolean(m))
          .map((m) => ({ key: m.key, label: m.label, unit: isPercent(m) ? "%" : (m.unit ?? null) }))}
        rows={seriesRows}
        types={["line", "bar", "step", "scatter"]}
        footer={
          <div className="flex flex-wrap gap-1.5">
            {chartable.map((m) => {
              const on = chartMetrics.includes(m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setChartMetrics((cur) =>
                      on ? (cur.length > 1 ? cur.filter((k) => k !== m.key) : cur) : [...cur, m.key].slice(-4),
                    )
                  }
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                    on ? "border-primary bg-primary/10 text-primary" : "border-base-300 text-base-content/60 hover:border-base-content/30"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        }
      />

      {s.events && syncEvents.length > 0 && timelineAttempt && (
        <Panel
          title="Linha do tempo da sincronização"
          icon={<Timer />}
          actions={
            <ToolSelectBox
              aria-label="Tentativa da linha do tempo"
              className="h-7 text-xs max-w-xs"
              value={timelineAttempt.id}
              onChange={(e) => setTimelineId(e.target.value)}
            >
              {[...attempts]
                .filter((a) => (a.record.events?.length ?? 0) > 0)
                .reverse()
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    Tentativa #{a.executionNumber}
                    {a.record.valid ? "" : " (inválida)"}
                  </option>
                ))}
            </ToolSelectBox>
          }
        >
          <SyncTimeline
            events={[...syncEvents].sort((a, b) => (a.expected ?? 0) - (b.expected ?? 0))}
            attempt={timelineAttempt}
            tolerance={asNumber(config.settings[s.events.toleranceKey ?? ""]) ?? 0.5}
          />
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {analysis.failures.length > 0 ? (
          <CategoryChartPanel
            title="Distribuição de falhas"
            subtitle={`Em ${analysis.valid} tentativas válidas`}
            icon={AlertTriangle}
            measure={{ key: "count", label: "Ocorrências", unit: null }}
            data={analysis.failures.map((f) => ({ name: f.label, value: f.count }))}
            types={["hbar", "bar", "pie"]}
            defaultType="hbar"
          />
        ) : (
          protocol.failureTypes.length > 0 && (
            <Panel title="Distribuição de falhas" icon={<AlertTriangle />}>
              <p className="text-sm text-base-content/55">Nenhuma falha registrada nas tentativas válidas.</p>
            </Panel>
          )
        )}

        {s.stages && (() => {
          const stages = stageBottlenecks(ctx.settings, s.stages.list, attempts).filter((st) => st.n > 0);
          return stages.length > 0 ? (
            <CategoryChartPanel
              title="Tempo por etapa"
              subtitle={`Maior média: ${stages[0].label} (principal gargalo)`}
              icon={Timer}
              measure={{ key: "mean", label: "Média", unit: "s" }}
              data={stages.map((st) => ({ name: st.label, value: st.mean ?? 0, extras: [{ label: "Amostra", text: `n = ${st.n}` }] }))}
              types={["hbar", "bar"]}
              defaultType="hbar"
            />
          ) : null;
        })()}
      </div>

      {rows.length > 0 && protocol.breakdownBy && (
        <Panel title={protocol.breakdownBy.label} icon={<ListTree />} padded={false}>
          <div className="overflow-x-auto">
            <ToolTable>
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="text-right">n</th>
                  {rows[0].cells.map((c) => (
                    <th key={c.label} className="text-right">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td className="font-medium">{row.label}</td>
                    <td className="text-right font-mono tabular-nums">{row.n}</td>
                    {row.cells.map((c) => (
                      <td key={c.label} className="text-right font-mono tabular-nums">
                        {c.value === null ? "—" : `${c.value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}${c.unit ? ` ${c.unit}` : ""}`}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </ToolTable>
          </div>
        </Panel>
      )}

      {byVersion.length > 1 && (
        <Panel title="Comparação entre versões" icon={<GitCompareArrows />} padded={false}>
          <div className="overflow-x-auto">
            <ToolTable>
              <thead>
                <tr>
                  <th>Versão</th>
                  <th className="text-right">n</th>
                  {chartable.slice(0, 5).map((m) => (
                    <th key={m.key} className="text-right">
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {byVersion.map((row) => (
                  <tr key={row.versionId ?? "base"}>
                    <td className="font-medium">{versionName(row.versionId)}</td>
                    <td className="text-right font-mono tabular-nums">{row.attempts}</td>
                    {chartable.slice(0, 5).map((m) => (
                      <td key={m.key} className="text-right font-mono tabular-nums">
                        {formatMetric(m, row.values[m.key] ?? null)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </ToolTable>
          </div>
          <p className="border-t border-base-300 px-4 py-2 text-[11px] text-base-content/50">
            Cada tentativa conta na versão vigente quando foi registrada. Amostras pequenas (n &lt; 5) mudam muito com uma tentativa a mais.
          </p>
        </Panel>
      )}
    </div>
  );
}
