"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ChartLine, FileStack, FileUp, FlaskConical, LayoutDashboard, ListTree, NotebookPen, Trash2, TriangleAlert } from "lucide-react";
import { InlineAlert, ToolBadge, ToolButton, ToolScope, ToolTabs, useToast, useToolConfirm } from "@/components/stage";
import { useLogProcessor } from "../hooks/useLogProcessor";
import { ACCEPTED_EXTENSIONS } from "../lib/config";
import { DEMO_CSV_NAME, DEMO_LOG_NAME, demoCsv, demoLog } from "../lib/demo";
import type { EngineOutput } from "../lib/engine";
import { applyFilter, defaultFilter, type EventFilter } from "../lib/filter";
import { emptyReport, type ReportForm } from "../lib/report";
import type { Session } from "../types";
import EventsTab from "./EventsTab";
import ImportScreen from "./ImportScreen";
import OverviewTab from "./OverviewTab";
import { ProcessingBar } from "./ProcessingBar";
import ReportDialog from "./ReportDialog";
import TelemetryTab from "./TelemetryTab";
import { fmtBytes, fmtInt } from "./ui";

type Tab = "overview" | "events" | "telemetry";

/**
 * DebugDeck — bancada de análise de logs e telemetria do FTC.
 * Do erro à evidência. Da evidência à solução.
 * Tudo roda no navegador; nada é salvo automaticamente.
 */
export default function DebugDeck() {
  const { addToast } = useToast();
  const { confirm, dialog: confirmDialog } = useToolConfirm();
  const { busy, processFile, processPasted, terminate } = useLogProcessor();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [filter, setFilter] = useState<EventFilter>(defaultFilter);
  const [marked, setMarked] = useState<Set<number>>(() => new Set());
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState<ReportForm>(emptyReport);
  const mainInput = useRef<HTMLInputElement>(null);
  const attachInput = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setTab("overview");
    setFilter(defaultFilter());
    setMarked(new Set());
    setSelectedId(null);
    setReportForm(emptyReport());
    setError(null);
  }, []);

  const start = useCallback(
    (out: EngineOutput, demo = false, extra: Session["extra"] = null) => {
      if (!out.ok) {
        setError(out.error);
        return false;
      }
      reset();
      setSession({ main: out.result, analysis: out.analysis, extra, demo });
      if (!out.result.records.length && (out.result.telemetry || out.result.table)) setTab("telemetry");
      return true;
    },
    [reset],
  );

  const openFile = async (file: File) => {
    setError(null);
    const out = await processFile(file);
    if (start(out)) addToast(`${file.name} analisado.`, "success");
  };
  const openPasted = async (text: string) => {
    setError(null);
    start(await processPasted("conteudo-colado.txt", text));
  };
  const openDemo = async () => {
    setError(null);
    const log = await processPasted(DEMO_LOG_NAME, demoLog());
    const csv = await processPasted(DEMO_CSV_NAME, demoCsv());
    start(log, true, csv.ok ? csv.result : null);
  };

  const attach = async (file: File) => {
    const out = await processFile(file);
    if (!out.ok) return addToast(out.error, "error");
    if (!out.result.telemetry && !out.result.table?.numericColumns.length) return addToast("O arquivo não tem séries numéricas identificáveis.", "warning");
    setSession((s) => (s ? { ...s, extra: out.result } : s));
    setTab("telemetry");
    addToast(`Telemetria de ${file.name} anexada.`, "success");
  };

  const askDiscard = async (title: string, confirmLabel: string) =>
    !marked.size && !reportForm.testName && !reportForm.notes
      ? true
      : confirm({ title, message: "Os eventos marcados e o relatório em edição serão descartados. Exporte antes, se quiser guardar.", confirmLabel });

  const clearSession = async () => {
    if (!(await askDiscard("Limpar a sessão?", "Limpar"))) return;
    terminate();
    setSession(null);
    reset();
    addToast("Sessão limpa. Nenhum dado do log ficou na página.", "info");
  };
  const importAnother = async () => {
    if (await askDiscard("Importar outro arquivo?", "Importar outro")) mainInput.current?.click();
  };

  const toggleMark = useCallback((id: number) => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const openEvents = (patch: Partial<EventFilter>) => {
    setFilter({ ...defaultFilter(), order: filter.order, ...patch });
    setSelectedId(null);
    setTab("events");
  };

  const filtered = useMemo(() => (session ? applyFilter(session.main.records, filter, marked) : []), [session, filter, marked]);
  const markedRecords = useMemo(() => (session ? session.main.records.filter((r) => marked.has(r.id)) : []), [session, marked]);

  const hiddenInputs = (
    <>
      <input ref={mainInput} type="file" accept={ACCEPTED_EXTENSIONS.join(",")} className="hidden" onChange={(e) => (e.target.files?.[0] && openFile(e.target.files[0]), (e.target.value = ""))} />
      <input ref={attachInput} type="file" accept=".csv,.json,.txt,.log" className="hidden" onChange={(e) => (e.target.files?.[0] && attach(e.target.files[0]), (e.target.value = ""))} />
    </>
  );

  if (!session) {
    return (
      <ToolScope className="space-y-4 rounded-xl border border-base-300 p-3 sm:p-4">
        <ImportScreen busy={busy} error={error} onFile={openFile} onPaste={openPasted} onDemo={openDemo} onDismissError={() => setError(null)} />
        {hiddenInputs}
      </ToolScope>
    );
  }

  const { main, analysis, extra } = session;
  const errors = analysis.bySeverity.error + analysis.bySeverity.fatal;
  const hasTelemetry = !!(main.telemetry || main.table?.numericColumns.length || extra);

  return (
    <ToolScope className="space-y-4 rounded-xl border border-base-300 p-3 sm:p-4">
      {hiddenInputs}

      {/* ------------------------------------------- cabeçalho */}
      <header className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-base-content text-base-100">
          <FileStack size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
            <span className="truncate font-mono">{main.fileName}</span>
            {session.demo && (
              <ToolBadge tone="accent">
                <FlaskConical className="size-3" /> demonstração · dados fictícios
              </ToolBadge>
            )}
          </h2>
          <p className="flex flex-wrap gap-x-2 text-[12px] text-base-content/60">
            <span>{main.formatLabel}</span>
            <span aria-hidden>·</span>
            <span>{fmtBytes(main.fileSize)}</span>
            <span aria-hidden>·</span>
            <span>{fmtInt(main.lineCount)} linhas</span>
            {main.origin && (
              <>
                <span aria-hidden>·</span>
                <span>
                  Origem: <strong className="font-semibold text-base-content/80">{main.origin}</strong>
                </span>
              </>
            )}
            {extra && (
              <>
                <span aria-hidden>·</span>
                <span>
                  Telemetria anexada: <span className="font-mono">{extra.fileName}</span>
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <ToolButton icon={<FileUp />} onClick={importAnother} disabled={!!busy}>
            Importar outro
          </ToolButton>
          <ToolButton variant="primary" icon={<NotebookPen />} onClick={() => setReportOpen(true)}>
            Relatório e exportação{marked.size ? ` (${marked.size})` : ""}
          </ToolButton>
          <ToolButton variant="ghost" icon={<Trash2 />} onClick={clearSession} aria-label="Limpar sessão">
            <span className="hidden sm:inline">Limpar sessão</span>
          </ToolButton>
        </div>
      </header>

      {busy && <ProcessingBar label={busy} />}

      {main.warnings.length > 0 && (
        <details className="rounded-md border border-base-300 bg-base-100 px-3 py-2 text-[12px]">
          <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-base-content/75">
            <TriangleAlert size={14} /> {main.warnings.length} observaç{main.warnings.length > 1 ? "ões" : "ão"} sobre a leitura do arquivo
          </summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-base-content/70">
            {main.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </details>
      )}

      {!main.records.length && (
        <InlineAlert type="info" title="Arquivo só de telemetria">
          Não há mensagens de eventos neste arquivo. Para investigar erros, importe também o log do Robot Controller (botão Importar outro) ou anexe a telemetria a um log.
        </InlineAlert>
      )}

      <ToolTabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "overview", label: <><LayoutDashboard className="size-4" /> Visão geral</> },
          { value: "events", label: <><ListTree className="size-4" /> Eventos</>, count: errors || undefined },
          { value: "telemetry", label: <><ChartLine className="size-4" /> Telemetria</>, count: hasTelemetry ? undefined : 0 },
        ]}
      />

      <div role="tabpanel" aria-label={tab === "overview" ? "Visão geral" : tab === "events" ? "Eventos" : "Telemetria"}>
        {tab === "overview" && <OverviewTab file={main} analysis={analysis} onOpen={openEvents} />}
        {tab === "events" && (
          <EventsTab file={main} analysis={analysis} filter={filter} onFilter={setFilter} marked={marked} onToggleMark={toggleMark} selectedId={selectedId} onSelect={setSelectedId} />
        )}
        {tab === "telemetry" && (
          <TelemetryTab
            main={main}
            analysis={analysis}
            extra={extra}
            busy={!!busy}
            onAttach={() => attachInput.current?.click()}
            onOpenEvent={(id) => {
              setFilter({ ...defaultFilter(), order: filter.order });
              setSelectedId(id);
              setTab("events");
            }}
          />
        )}
      </div>

      <p className="text-[11px] text-base-content/45">
        Do erro à evidência. Da evidência à solução. O DebugDeck processa tudo no seu navegador, não executa nada do arquivo e não salva os logs. As pistas do assistente são hipóteses para verificar, não diagnósticos.
      </p>

      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} file={main} analysis={analysis} marked={markedRecords} filtered={filtered} form={reportForm} onForm={setReportForm} />
      {confirmDialog}
    </ToolScope>
  );
}
