"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Download, FileSpreadsheet, FileText, FlaskConical, Printer } from "lucide-react";
import { InlineAlert, Panel, Segmented, ToolBadge, ToolButton, ToolSwitch } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { FactList, Kbd } from "@robostage/stageui/core/Typography";
import { CHART_MARKS as M, SERIES_LIGHT } from "@/features/labtest/components/charts/chart-theme";
import { useHotkey, useModKey } from "@/features/labtest/hooks/useHotkey";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./style.css"

import type { FieldDefinition, TestEntry } from "@/features/labtest/types";
import { getFieldValue } from "@/features/labtest/types";
import { formatWithUnit, toNumber } from "@/features/labtest/lib/chart-data";
import { getModeDefinition } from "@/features/labtest/lib/modes";
import { entryTotal, maxPossibleTotal } from "@/features/labtest/lib/stats";
import { readProtocolConfig } from "@/features/labtest/protocols/runtime";
import { getProtocol } from "@/features/labtest/competitions/registry";

/**
 * Total de uma execução. Testes de protocolo (Competitivo) só têm total quando
 * o protocolo tem métrica de placar: somar % com segundos não é um placar.
 */
function makeTotal(config: unknown, fields: FieldDefinition[]) {
  const stored = readProtocolConfig(config);
  if (!stored) return (entry: TestEntry) => entry.futureEdition?.scores.total ?? entryTotal(entry, fields);
  const scoreKey = getProtocol(stored.protocol.id)?.metrics.find((m) => m.isScore)?.key ?? null;
  return (entry: TestEntry) => {
    const v = scoreKey ? getFieldValue(entry.values, scoreKey) : null;
    return typeof v === "number" ? v : null;
  };
}
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import type { LabTestViewData } from "@/features/labtest/lib/view-data";
import { unwrapAction } from "@/lib/action-result";
import { FllRunsCharts } from "@/features/labtest/components/fll/FllRunsCharts";
import { LabTestModeCharts } from "@/features/labtest/components/LabTestModeCharts";
import { ToolSpinner } from "@/components/kit";

function formatValue(field: FieldDefinition, value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "boolean") return value ? "Sim" : "Não";
  return field.unit ? `${value} ${field.unit}` : String(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function SummaryChart({ fields, entries }: { fields: FieldDefinition[]; entries: TestEntry[] }) {
  const numericFields = fields.filter((field) => field.type === "number");
  if (numericFields.length === 0 || entries.length === 0) return null;

  // Dado ausente fica null (antes virava 0 e aparecia como valor real).
  const data = entries.map((entry) => {
    const point: Record<string, string | number | null> = {
      name: `#${entry.executionNumber}`,
    };
    numericFields.forEach((field) => {
      point[field.fieldKey] = toNumber(getFieldValue(entry.values, field.fieldKey));
    });
    return point;
  });
  const unitByLabel = new Map(numericFields.map((f) => [f.label, f.unit]));
  const tooltipFormatter = (value: unknown, name: unknown) =>
    formatWithUnit(
      typeof value === "number" ? value : null,
      unitByLabel.get(String(name)),
    );

  return (
    <section className="report-section">
      <h2>Gráficos de desempenho</h2>
      <div className="report-chart">
        <ResponsiveContainer width="100%" height={280}>
          {numericFields.length === 1 ? (
            <LineChart data={data}>
              <CartesianGrid stroke="rgba(27,21,15,0.08)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: M.tick }} tickLine={false} />
              <YAxis tick={{ fontSize: M.tick }} tickLine={false} axisLine={false} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={(label) => `Execução ${label}`} />
              <Line
                connectNulls
                dataKey={numericFields[0].fieldKey}
                name={numericFields[0].label}
                stroke={SERIES_LIGHT[0]}
                strokeWidth={M.line}
                dot={{ r: M.dot, fill: SERIES_LIGHT[0], stroke: "#fffefa", strokeWidth: M.ring }}
                isAnimationActive={false}
              />
            </LineChart>
          ) : (
            <BarChart data={data} barGap={2}>
              <CartesianGrid stroke="rgba(27,21,15,0.08)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: M.tick }} tickLine={false} />
              <YAxis tick={{ fontSize: M.tick }} tickLine={false} axisLine={false} />
              <Tooltip formatter={tooltipFormatter} labelFormatter={(label) => `Execução ${label}`} />
              {numericFields.map((field, index) => (
                <Bar
                  key={field.fieldKey}
                  dataKey={field.fieldKey}
                  name={field.label}
                  fill={SERIES_LIGHT[index % SERIES_LIGHT.length]}
                  radius={[M.barRadius, M.barRadius, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {numericFields.length > 1 && (
        <p className="report-legend">
          {numericFields.map((field, index) => (
            <span key={field.fieldKey}>
              <i style={{ background: SERIES_LIGHT[index % SERIES_LIGHT.length] }} />
              {field.label}
              {field.unit ? ` (${field.unit})` : ""}
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

/** CSV das execuções (separador ";" para abrir direto no Excel em pt-BR). */
function executionsCsv(fields: FieldDefinition[], entries: TestEntry[], totalOf: (e: TestEntry) => number | null) {
  const esc = (v: unknown) => {
    const text = v === null || v === undefined ? "" : String(v);
    return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const head = ["#", "Data", ...fields.map((f) => (f.unit ? `${f.label} (${f.unit})` : f.label)), "Total", "Comentários"];
  const rows = entries.map((entry) => [
    entry.executionNumber,
    new Date(entry.createdAt).toISOString(),
    ...fields.map((f) => {
      const v = getFieldValue(entry.values, f.fieldKey);
      return f.type === "boolean" ? (v === null || v === undefined ? "" : v ? "Sim" : "Não") : v;
    }),
    totalOf(entry),
    entry.notes ?? "",
  ]);
  return "\ufeff" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\n");
}

function ExecutionTable({
  fields,
  entries,
  withNotes = true,
  totalOf,
}: {
  fields: FieldDefinition[];
  entries: TestEntry[];
  withNotes?: boolean;
  totalOf: (e: TestEntry) => number | null;
}) {
  const maxTotal = maxPossibleTotal(fields);
  return (
    <section className="report-section">
      <h2>Todas as execuções</h2>
      {entries.length === 0 ? (
        <p className="muted">Nenhuma execução registrada.</p>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabela de execuções">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Data</th>
                {fields.map((field) => <th key={field.fieldKey}>{field.label}</th>)}
                <th>Total</th>
                {withNotes && <th>Comentários</th>}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const total = totalOf(entry);
                return (
                  <tr key={entry.id}>
                    <td>{entry.executionNumber}</td>
                    <td>{formatDate(entry.createdAt)}</td>
                    {fields.map((field) => (
                      <td key={field.fieldKey}>{formatValue(field, getFieldValue(entry.values, field.fieldKey))}</td>
                    ))}
                    <td>{maxTotal > 0 ? `${total} / ${maxTotal}` : total || "—"}</td>
                    {withNotes && <td className="notes">{entry.notes || "—"}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type Sections = { summary: boolean; charts: boolean; table: boolean; notes: boolean };
const SECTION_LABEL: Record<keyof Sections, string> = {
  summary: "Resumo",
  charts: "Gráficos",
  table: "Tabela de execuções",
  notes: "Comentários na tabela",
};

export default function LabTestExportPage() {
  const params = useParams();
  const testId = String(params.id ?? "");
  const reportRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<LabTestViewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [sections, setSections] = useState<Sections>({ summary: true, charts: true, table: true, notes: true });
  const modKey = useModKey();

  useEffect(() => {
    if (!testId) return;
    getLabTestViewData(testId)
      .then((result) => setData(unwrapAction(result)))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Não foi possível carregar o relatório."))
      .finally(() => setLoading(false));
  }, [testId]);

  const slug = useMemo(
    () => (data ? data.test.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") : "teste"),
    [data],
  );

  const exportPdf = async () => {
    if (!reportRef.current || !data) return;
    setExporting(true);
    setExportError(null);
    try {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      // Só quem exporta baixa as bibliotecas de PDF.
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
      const canvas = await html2canvas(reportRef.current, {
        scale: Math.min(2, window.devicePixelRatio || 1),
        backgroundColor: "#ffffff",
        useCORS: true,
        windowWidth: reportRef.current.scrollWidth,
        // Controles da tela (tipo de gráfico, chaves, filtros) não vão para o papel.
        ignoreElements: (el) => (el as HTMLElement).dataset?.exportIgnore === "true",
      });
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imageHeight = (canvas.height * pageWidth) / canvas.width;
      let offset = 0;
      while (offset < imageHeight) {
        if (offset > 0) pdf.addPage();
        pdf.addImage(canvas, "PNG", 0, -offset, pageWidth, imageHeight, undefined, "FAST");
        offset += pageHeight;
      }
      pdf.save(`robostage-${slug}.pdf`);
    } catch {
      setExportError("Não foi possível gerar o PDF. Tente de novo ou use Imprimir → Salvar como PDF.");
    } finally {
      setExporting(false);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const blob = new Blob([executionsCsv(data.fields, data.entries, makeTotal(data.test.config, data.fields))], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `robostage-${slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ⌘/Ctrl + Enter baixa o PDF.
  useHotkey("Enter", () => !exporting && exportPdf(), { mod: true, enabled: Boolean(data) });

  if (loading) {
    return (
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[18rem_minmax(0,1fr)]" aria-busy="true">
        <div className="h-80 animate-pulse rounded-lg bg-base-300/50" />
        <div className="h-[70vh] animate-pulse rounded-lg bg-base-300/40" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <InlineAlert
          type="error"
          title="Relatório não carregado"
          action={
            <Link href="/dashboard/labtest" className={`${kit.btn} ${kit.xs}`}>
              Voltar aos testes
            </Link>
          }
        >
          {error ?? "Relatório não encontrado."}
        </InlineAlert>
      </div>
    );
  }

  const modeDef = getModeDefinition(data.test.mode);
  const totalOf = makeTotal(data.test.config, data.fields);
  const totals = data.entries.map((entry: TestEntry) => totalOf(entry)).filter((v: number | null): v is number => v !== null);
  const best = totals.length ? Math.max(...totals) : "—";
  const toggle = (key: keyof Sections) => (on: boolean) => setSections((prev) => ({ ...prev, [key]: on }));
  const nothing = !sections.summary && !sections.charts && !sections.table;

  return (
    <div className="export-page">
      <div className="export-layout">
        {/* Painel de opções (não entra no PDF nem na impressão) */}
        <aside className="export-aside motion-safe:animate-rise" data-export-ignore="true">
          <Link href={`/dashboard/labtest/${testId}`} className={`${kit.btn} ${kit.xs} ${kit.ghost} mb-3 max-w-full text-base-content/60`}>
            <ArrowLeft />
            <span className="truncate">{data.test.name}</span>
          </Link>

          <Panel
            title="Exportar relatório"
            icon={<FileText />}
            footer={
              <div className="flex w-full flex-col gap-1.5">
                <ToolButton
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={exportPdf}
                  disabled={exporting || nothing}
                  icon={exporting ? <ToolSpinner size="xs" /> : <Download />}
                  aria-keyshortcuts="Control+Enter Meta+Enter"
                >
                  {exporting ? "Gerando PDF…" : "Baixar PDF"}
                </ToolButton>
                <div className="grid grid-cols-2 gap-1.5">
                  <ToolButton icon={<FileSpreadsheet />} onClick={exportCsv} disabled={data.entries.length === 0}>
                    CSV
                  </ToolButton>
                  <ToolButton icon={<Printer />} onClick={() => window.print()} disabled={nothing}>
                    Imprimir
                  </ToolButton>
                </div>
                <p className="text-center text-[11px] text-base-content/45">
                  <Kbd>{modKey}</Kbd> + <Kbd>Enter</Kbd> baixa o PDF
                </p>
              </div>
            }
          >
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Incluir</p>
            {(Object.keys(SECTION_LABEL) as (keyof Sections)[]).map((key) => (
              <ToolSwitch
                key={key}
                label={SECTION_LABEL[key]}
                checked={sections[key]}
                disabled={key === "notes" && !sections.table}
                onChange={toggle(key)}
              />
            ))}

            <p className="mb-1.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Página A4</p>
            <Segmented
              label="Orientação da página"
              size="xs"
              value={orientation}
              onChange={setOrientation}
              options={[
                { value: "portrait", label: "Retrato" },
                { value: "landscape", label: "Paisagem" },
              ]}
            />

            <div className="mt-4 border-t border-base-300 pt-2">
              <FactList
                className="[&>div]:py-1.5"
                items={[
                  { label: "Modo", value: modeDef.label },
                  { label: "Execuções", value: data.entries.length },
                  { label: "Parâmetros", value: data.fields.length },
                ]}
              />
            </div>

            {nothing && (
              <InlineAlert type="warning" className="mt-3">
                Ligue ao menos uma parte para exportar.
              </InlineAlert>
            )}
            {exportError && (
              <InlineAlert type="error" className="mt-3" onClose={() => setExportError(null)}>
                {exportError}
              </InlineAlert>
            )}
          </Panel>
        </aside>

        {/* Folha: o que vai para o PDF, sempre no tema claro */}
        <div className="export-sheet-wrap">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-base-content/50" data-export-ignore="true">
            <span>Pré-visualização</span>
            <ToolBadge>A4 · {orientation === "portrait" ? "retrato" : "paisagem"}</ToolBadge>
          </div>
          <div
            ref={reportRef}
            data-theme="lightScheme"
            className={`export-report motion-safe:animate-rise ${orientation === "landscape" ? "is-landscape" : ""}`}
            style={{ animationDelay: "80ms" }}
          >
            <header className="report-header">
              <div className="report-brand">
                <FlaskConical /> RoboStage · Relatório de teste
              </div>
              <h1>{data.test.name}</h1>
              <p>{data.test.description || "Relatório completo de execuções"}</p>
              <div className="report-meta">
                <span>Modo: {modeDef.label}</span>
                <span>Temporada: {data.test.season || "—"}</span>
                <span>Criado em: {formatDate(data.test.createdAt)}</span>
                <span>Gerado em: {formatDate(new Date().toISOString())}</span>
              </div>
            </header>
            {sections.summary && (
              <section className="report-section report-summary">
                <div>
                  <strong>{data.entries.length}</strong>
                  <span>execuções</span>
                </div>
                <div>
                  <strong>{best}</strong>
                  <span>melhor total</span>
                </div>
                <div>
                  <strong>{data.fields.length}</strong>
                  <span>parâmetros</span>
                </div>
              </section>
            )}
            {sections.charts && (
              <div className="report-section">
                {data.test.mode === "runs" && data.test.season ? (
                  <FllRunsCharts season={data.test.season} missionIds={data.test.config?.missions} entries={data.entries} accent={modeDef.accent} />
                ) : data.test.mode !== "runs" ? (
                  <LabTestModeCharts mode={data.test.mode} config={data.test.config} fields={data.fields} entries={data.entries} accent={modeDef.accent} />
                ) : (
                  <SummaryChart fields={data.fields} entries={data.entries} />
                )}
              </div>
            )}
            {sections.table && <ExecutionTable fields={data.fields} entries={data.entries} withNotes={sections.notes} totalOf={makeTotal(data.test.config, data.fields)} />}
          </div>
        </div>
      </div>
    </div>
  );
}
