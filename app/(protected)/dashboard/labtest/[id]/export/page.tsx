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
import { buildReport, fileSlug, pageBreaks, reportCsv, safeCuts, shortDate, type ReportData } from "@/features/labtest/lib/report";
import type { FllMissionDefinition } from "@/features/labtest/lib/fll";
import { isObrConfig } from "@/features/labtest/lib/obr";
import { loadSeasonMissions } from "@/lib/data/missions-client";

import { useDataGuard } from "@/features/trust/components/DataGuard";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import type { LabTestViewData } from "@/features/labtest/lib/view-data";
import { unwrapAction } from "@/lib/action-result";
import { FllRunsCharts } from "@/features/labtest/components/fll/FllRunsCharts";
import { LabTestModeCharts } from "@/features/labtest/components/LabTestModeCharts";
import { ToolSpinner } from "@/components/kit";

function formatValue(field: ReportData["columns"][number], value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  const text = typeof value === "number" ? value.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) : String(value);
  return field.unit ? `${text} ${field.unit}` : text;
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

function ExecutionTable({ report, withNotes = true }: { report: ReportData; withNotes?: boolean }) {
  return (
    <section className="report-section">
      <h2>Todas as execuções</h2>
      {report.rows.length === 0 ? (
        <p className="muted">Nenhuma execução registrada.</p>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabela de execuções">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Data</th>
                {report.columns.map((column) => <th key={column.fieldKey}>{column.label}</th>)}
                {report.hasTotal && <th>Total</th>}
                {withNotes && <th>Comentários</th>}
              </tr>
            </thead>
            <tbody>
              {report.rows.map(({ entry, cells, total }) => (
                <tr key={entry.id}>
                  <td>{entry.executionNumber}</td>
                  <td>{shortDate(entry.createdAt)}</td>
                  {cells.map((value, i) => (
                    <td key={report.columns[i].fieldKey}>{formatValue(report.columns[i], value)}</td>
                  ))}
                  {report.hasTotal && <td>{total ?? "—"}</td>}
                  {withNotes && <td className="notes">{entry.notes || "—"}</td>}
                </tr>
              ))}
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
  const [seasonMissions, setSeasonMissions] = useState<FllMissionDefinition[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [sections, setSections] = useState<Sections>({ summary: true, charts: true, table: true, notes: true });
  const { guard, dialog: guardDialog } = useDataGuard();
  const modKey = useModKey();

  useEffect(() => {
    if (!testId) return;
    getLabTestViewData(testId)
      .then(async (result) => {
        const loaded = unwrapAction(result);
        // As runs da FLL são pontuadas com o catálogo da temporada.
        const season = loaded.test.mode === "runs" && loaded.test.season ? String(loaded.test.season) : null;
        const missions = season ? await loadSeasonMissions<FllMissionDefinition>(season).catch(() => null) : null;
        setSeasonMissions(missions);
        setData(loaded);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Não foi possível carregar o relatório."))
      .finally(() => setLoading(false));
  }, [testId]);

  const report = useMemo(() => (data ? buildReport(data, seasonMissions) : null), [data, seasonMissions]);
  const slug = fileSlug(data?.test.name ?? "");

  /** Data Guard: nome, descrição e comentários das execuções. */
  const okToExport = () =>
    guard({ content: [data?.test.name, data?.test.description, data?.entries.map((e: TestEntry) => [e.notes, e.values])], audience: "file", action: "Exportar" });

  const exportPdf = async () => {
    if (!reportRef.current || !data || !(await okToExport())) return;
    setExporting(true);
    setExportError(null);
    try {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      // Só quem exporta baixa as bibliotecas de PDF.
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
      const node = reportRef.current;
      const { width, height } = node.getBoundingClientRect();
      // Safari no iPhone devolve uma imagem em branco acima de ~16 milhões de
      // pixels: relatório comprido sai com menos definição, mas sai.
      const scale = Math.min(Math.max(1.5, Math.min(2, window.devicePixelRatio || 1)), Math.sqrt(16_000_000 / (width * height)));
      let cuts: number[] = [];
      const canvas = await html2canvas(node, {
        scale,
        // Mede na cópia que vai ser fotografada: é ali que as linhas ficam no lugar final.
        onclone: (doc, copy) => {
          const still = doc.createElement("style");
          still.textContent = "*,*::before,*::after{animation:none!important;transition:none!important}";
          doc.head.append(still);
          // Sem o painel de opções, a grade colocaria a folha na coluna estreita dele.
          copy.closest<HTMLElement>(".export-layout")!.style.display = "block";
          copy.style.width = `${width}px`;
          const { top } = copy.getBoundingClientRect();
          cuts = safeCuts(
            [...copy.querySelectorAll("tr, svg, img, p, li, h1, h2, h3, h4, button, [data-keep], .report-summary > div")].map((el) => {
              const r = el.getBoundingClientRect();
              // Título não fica sozinho no fim da página.
              return { top: r.top - top, bottom: r.bottom - top + (/^H\d$/.test(el.tagName) ? 60 : 0) };
            }),
          );
        },
        backgroundColor: "#ffffff",
        useCORS: true,
        windowWidth: window.innerWidth,
        // Controles da tela (tipo de gráfico, chaves, filtros) não vão para o papel.
        ignoreElements: (el) => (el as HTMLElement).dataset?.exportIgnore === "true",
      });
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const mmPerPx = (pageWidth - margin * 2) / width;
      const ratio = canvas.width / width;
      let from = 0;
      for (const to of pageBreaks(canvas.height / ratio, (pageHeight - margin * 2) / mmPerPx, cuts)) {
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = Math.max(1, Math.round((to - from) * ratio));
        const g = slice.getContext("2d")!;
        g.fillStyle = "#fffefa";
        g.fillRect(0, 0, slice.width, slice.height);
        g.drawImage(canvas, 0, -Math.round(from * ratio));
        if (from > 0) pdf.addPage();
        pdf.addImage(slice, "JPEG", margin, margin, pageWidth - margin * 2, (to - from) * mmPerPx, undefined, "FAST");
        from = to;
      }
      pdf.save(`robostage-${slug}.pdf`);
    } catch {
      setExportError("Não foi possível gerar o PDF. Tente de novo ou use Imprimir → Salvar como PDF.");
    } finally {
      setExporting(false);
    }
  };

  const exportCsv = async () => {
    if (!report || !(await okToExport())) return;
    const blob = new Blob([reportCsv(report)], { type: "text/csv;charset=utf-8" });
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
  if (error || !data || !report) {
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
  const toggle = (key: keyof Sections) => (on: boolean) => setSections((prev) => ({ ...prev, [key]: on }));
  const nothing = !sections.summary && !sections.charts && !sections.table;

  return (
    <div className="export-page">
      {guardDialog}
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
                  <ToolButton icon={<Printer />} onClick={async () => (await okToExport()) && window.print()} disabled={nothing}>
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
                  { label: "Parâmetros", value: report.columns.length },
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
                {report.best !== null && (
                  <div>
                    <strong>{report.best}</strong>
                    <span>melhor total</span>
                  </div>
                )}
                <div>
                  <strong>{report.columns.length}</strong>
                  <span>parâmetros</span>
                </div>
              </section>
            )}
            {sections.charts && (
              <div className="report-section">
                {data.test.mode === "runs" && data.test.season && !isObrConfig(data.test.config) ? (
                  <FllRunsCharts season={data.test.season} missionIds={data.test.config?.missions} entries={data.entries} accent={modeDef.accent} />
                ) : data.test.mode !== "runs" ? (
                  <LabTestModeCharts mode={data.test.mode} config={data.test.config} fields={data.fields} entries={data.entries} accent={modeDef.accent} />
                ) : (
                  <SummaryChart fields={data.fields} entries={data.entries} />
                )}
              </div>
            )}
            {sections.table && <ExecutionTable report={report} withNotes={sections.notes} />}
          </div>
        </div>
      </div>
    </div>
  );
}
