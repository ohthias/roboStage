"use client";

import { useCallback, useMemo, useState } from "react";
import { BarChart3, HardDrive, History, Keyboard, RotateCcw, Timer } from "lucide-react";

import { InlineAlert, Kbd, ToolButton, ToolDialog, ToolScope, ToolTabs, cn, useToast } from "@robostage/stageui";
import { downloadFile } from "@/features/leagues/ftc/lib/storage";

import type { CycleSession } from "../types";
import { useCycleShortcuts } from "../hooks/useCycleShortcuts";
import { useCycleTest } from "../hooks/useCycleTest";
import { useWakeLock } from "../hooks/useWakeLock";
import { attemptsToCsv, fileSlug, printableSummary, sessionsToJson } from "../lib/export";
import { formatDuration } from "../lib/presets";
import { MAX_IMPORT_BYTES, parseImport } from "../lib/schema";
import { computeStats } from "../lib/stats";
import { AttemptList } from "./AttemptList";
import { BenchMode } from "./BenchMode";
import { HistoryView } from "./HistoryView";
import { QuickSettings } from "./QuickSettings";
import { ResultsView } from "./ResultsView";
import { Stopwatch, type StopwatchActions } from "./Stopwatch";

type Tab = "test" | "results" | "history";

/**
 * Cycle Test — bancada de testes cronometrados da FTC e da FRC. Pública, sem login e
 * sem servidor: tudo é calculado e guardado neste aparelho.
 */
export default function CycleTest() {
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("test");
  const [bench, setBench] = useState(false);
  const [resultId, setResultId] = useState<string | null>(null);

  const ct = useCycleTest({
    // Ao finalizar: abre os resultados da sessão recém-salva.
    onFinished: (session) => {
      setBench(false);
      if (session) {
        setResultId(session.id);
        setTab("results");
      } else {
        toast({ type: "info", message: "Nenhuma tentativa registrada: nada foi salvo." });
      }
    },
    onStorageError: () =>
      toast({
        type: "warning",
        title: "Armazenamento cheio ou bloqueado",
        message: "Os registros continuam na tela, mas podem não sobreviver a um recarregamento. Exporte em JSON para garantir.",
      }),
  });

  const { live, prefs, pendingFinish } = ct;
  const active = live.status !== "idle";
  const wakeLock = useWakeLock(prefs.wakeLock && active);

  const actions: StopwatchActions = useMemo(
    () => ({
      start: ct.start,
      register: ct.register,
      togglePause: ct.togglePause,
      undo: ct.undo,
      finish: () => ct.requestFinish("manual"),
      openBench: () => setBench(true),
    }),
    [ct.start, ct.register, ct.togglePause, ct.undo, ct.requestFinish], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const blocked = !!ct.recovery || !!pendingFinish;
  useCycleShortcuts(ct.loaded && !blocked && (tab === "test" || bench), {
    onPrimary: ct.primary,
    onFail: () => ct.register("failure"),
    onTogglePause: ct.togglePause,
    onUndo: ct.undo,
    onEscape: bench ? () => setBench(false) : undefined,
  });

  /* ------------------------------------------------------- arquivos */
  const exportCsv = useCallback((sessions: CycleSession[]) => {
    if (!sessions.length) return;
    const name = sessions.length === 1 ? fileSlug(sessions[0].name) : `cycle-test-${new Date().toISOString().slice(0, 10)}`;
    downloadFile(`${name}.csv`, attemptsToCsv(sessions), "text/csv;charset=utf-8");
  }, []);

  const exportJson = useCallback((sessions: CycleSession[]) => {
    if (!sessions.length) return;
    const name = sessions.length === 1 ? fileSlug(sessions[0].name) : `cycle-test-${new Date().toISOString().slice(0, 10)}`;
    downloadFile(`${name}.json`, sessionsToJson(sessions));
  }, []);

  const print = useCallback(
    (session: CycleSession) => {
      const w = window.open("", "_blank", "width=900,height=1000");
      if (!w) {
        toast({ type: "warning", message: "O navegador bloqueou a janela de impressão. Permita pop-ups para este site." });
        return;
      }
      w.document.open();
      w.document.write(printableSummary(session));
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 250);
    },
    [toast],
  );

  const importFile = useCallback(
    async (file: File) => {
      if (file.size > MAX_IMPORT_BYTES) {
        toast({ type: "error", message: "Arquivo grande demais (máximo de 5 MB)." });
        return;
      }
      const text = await file.text().catch(() => "");
      const r = parseImport(text);
      if (!r.ok) {
        toast({ type: "error", title: "Não foi possível importar", message: r.error });
        return;
      }
      const n = ct.importSessions(r.sessions);
      toast({ type: "success", message: `${n} sessão${n === 1 ? "" : "es"} importada${n === 1 ? "" : "s"}${r.skipped ? ` (${r.skipped} inválida${r.skipped === 1 ? "" : "s"} ignorada${r.skipped === 1 ? "" : "s"})` : ""}.` });
    },
    [ct, toast],
  );

  const repeat = useCallback(
    (session: CycleSession) => {
      if (!ct.repeatSession(session)) {
        toast({ type: "warning", message: "Finalize o teste em andamento antes de repetir outro." });
        return;
      }
      setTab("test");
      toast({ type: "success", message: "Mesmas configurações carregadas. Toque em Iniciar teste." });
    },
    [ct, toast],
  );

  const resultSession = (resultId && ct.sessionsById.get(resultId)) || null;
  const liveBest = useMemo(() => computeStats(live.attempts, 0, live.config.targetMs).bestAttemptId, [live.attempts, live.config.targetMs]);

  const tabs: { value: Tab; label: React.ReactNode; count?: number }[] = [
    { value: "test", label: <><Timer className="size-4" /> Testar</> },
    { value: "results", label: <><BarChart3 className="size-4" /> Resultados</> },
    { value: "history", label: <><History className="size-4" /> Histórico</>, count: ct.history.length || undefined },
  ];

  return (
    <ToolScope className="space-y-4 bg-transparent">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <ToolTabs<Tab> tabs={tabs} value={tab} onChange={setTab} className="flex-1 [&_[role=tab]]:h-11 [&_[role=tab]]:text-sm" />
        {active && tab !== "test" && (
          <ToolButton variant="primary" size="sm" icon={<Timer />} onClick={() => setTab("test")} className="mb-1">
            Teste em andamento
          </ToolButton>
        )}
      </div>

      {ct.recovery && (
        <InlineAlert
          type="warning"
          title="Há um teste que não foi finalizado"
          action={
            <div className="flex shrink-0 flex-wrap gap-1.5">
              <ToolButton variant="primary" icon={<RotateCcw />} onClick={ct.acceptRecovery}>
                Recuperar
              </ToolButton>
              <ToolButton variant="ghost" onClick={ct.discardRecovery}>
                Descartar
              </ToolButton>
            </div>
          }
        >
          <b>{ct.recovery.name || "Sem nome"}</b> · {ct.recovery.attempts.length} tentativa{ct.recovery.attempts.length === 1 ? "" : "s"} · {formatDuration(ct.recovery.clock.activeBase)} de tempo ativo. Ele volta pausado; o período com a página fechada não conta.
        </InlineAlert>
      )}

      {tab === "test" && (
        <div role="tabpanel" aria-label="Testar" className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start [&>*]:min-w-0">
          <div className="space-y-4">
            <Stopwatch live={live} feedback={ct.feedback} actions={actions} disabled={blocked || !ct.loaded} />
            <ShortcutHint />
          </div>
          <div className="space-y-4">
            <QuickSettings config={ct.config} onChange={ct.setConfig} prefs={prefs} onPrefs={ct.updatePrefs} locked={active} wakeLock={wakeLock} />
            <section aria-label="Últimos registros">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-[13px] font-bold">Últimos registros</h2>
                {live.attempts.length > 0 && <span className="text-[11px] text-base-content/50">toque para corrigir ou anotar</span>}
              </div>
              <AttemptList
                attempts={live.attempts}
                targetMs={live.config.targetMs}
                bestId={liveBest}
                customReasons={prefs.customReasons}
                onEdit={(id, patch) => ct.editAttempt(null, id, patch)}
                onDelete={(id) => ct.deleteAttempt(null, id)}
                onAddReason={ct.addCustomReason}
                limit={8}
                emptyText={active ? "Registre o primeiro ciclo." : "Os ciclos registrados aparecem aqui."}
              />
            </section>
          </div>
        </div>
      )}

      {tab === "results" && (
        <div role="tabpanel" aria-label="Resultados">
          <ResultsView
            session={resultSession ?? ct.history[0] ?? null}
            customReasons={prefs.customReasons}
            onEditAttempt={ct.editAttempt}
            onDeleteAttempt={ct.deleteAttempt}
            onAddReason={ct.addCustomReason}
            actions={{ exportCsv: (s) => exportCsv([s]), exportJson: (s) => exportJson([s]), print, repeat }}
            canRepeat={!active}
            onGoTest={() => setTab("test")}
          />
        </div>
      )}

      {tab === "history" && (
        <div role="tabpanel" aria-label="Histórico">
          <HistoryView
            history={ct.history}
            canRepeat={!active}
            actions={{
              open: (id) => {
                setResultId(id);
                setTab("results");
              },
              repeat,
              remove: ct.deleteSession,
              update: ct.updateSession,
              exportCsv,
              exportJson,
              importFile: (f) => void importFile(f),
            }}
          />
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-base-content/50">
        <HardDrive className="size-3.5 shrink-0" />
        Os dados ficam só neste aparelho (sem conta e sem servidor). Exporte em JSON para levar a outro dispositivo.
      </p>

      {/* O diálogo de encerramento não aparece por cima da bancada: ela sai de cena enquanto ele está aberto. */}
      {bench && !pendingFinish && (
        <BenchMode live={live} feedback={ct.feedback} actions={actions} onExit={() => setBench(false)} wakeLock={wakeLock} wakeLockWanted={prefs.wakeLock} blocked={blocked} />
      )}

      <ToolDialog
        open={!!pendingFinish}
        onClose={pendingFinish?.canCancel ? ct.cancelFinish : () => ct.complete("discard", pendingFinish?.reason ?? "manual")}
        title={pendingFinish?.reason === "time" ? "Tempo esgotado" : "Finalizar teste"}
        description={`Há uma tentativa em andamento (${formatDuration(pendingFinish?.tailMs ?? 0)}). Ela não conta como sucesso.`}
        size="md"
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            {pendingFinish?.canCancel && (
              <ToolButton size="md" variant="ghost" onClick={ct.cancelFinish} className="mr-auto">
                Voltar ao teste
              </ToolButton>
            )}
            <ToolButton size="md" onClick={() => ct.complete("incomplete", pendingFinish?.reason ?? "manual")}>
              Registrar como incompleta
            </ToolButton>
            <ToolButton size="md" variant="primary" data-autofocus onClick={() => ct.complete("discard", pendingFinish?.reason ?? "manual")}>
              Descartar e finalizar
            </ToolButton>
          </div>
        }
      >
        <p className="pb-1 text-base-content/70">Descartar ignora esse trecho. Registrar como incompleta guarda o tempo e entra na taxa de sucesso como tentativa não concluída.</p>
      </ToolDialog>
    </ToolScope>
  );
}

function ShortcutHint() {
  return (
    <p className={cn("hidden flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-base-content/50 md:flex")}>
      <Keyboard className="size-3.5" />
      <span>
        <Kbd>Espaço</Kbd> iniciar/ciclo
      </span>
      <span>
        <Kbd>F</Kbd> falha
      </span>
      <span>
        <Kbd>P</Kbd> pausar
      </span>
      <span>
        <Kbd>Ctrl</Kbd>+<Kbd>Z</Kbd> desfazer
      </span>
      <span>
        <Kbd>Esc</Kbd> sair da bancada
      </span>
    </p>
  );
}
