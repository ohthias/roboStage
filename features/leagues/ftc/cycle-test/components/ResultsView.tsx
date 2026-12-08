"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { BarChart3, FileJson, FileSpreadsheet, Gauge, Lightbulb, Printer, Repeat, ShieldCheck, Timer, Zap } from "lucide-react";

import { InfoTile, Panel, SkeletonBlock, ToolBadge, ToolButton, ToolEmpty, cn } from "@/components/stage";

import type { CycleSession } from "../types";
import type { AttemptPatch } from "../lib/session";
import { formatDuration, formatNumber, formatPercent, modeSummary, testTypeLabel } from "../lib/presets";
import { failureReasonCounts, sessionInsights, sessionStats, MIN_SAMPLES_STDDEV } from "../lib/stats";
import { AttemptList } from "./AttemptList";

const chartFallback = () => <SkeletonBlock className="h-64 w-full" />;
const AttemptsChart = dynamic(() => import("./Charts").then((m) => m.AttemptsChart), { ssr: false, loading: chartFallback });
const ReasonsChart = dynamic(() => import("./Charts").then((m) => m.ReasonsChart), { ssr: false, loading: chartFallback });

const UNAVAILABLE = <span className="text-sm font-semibold text-base-content/40">Indisponível</span>;

export type SessionFileActions = {
  exportCsv: (s: CycleSession) => void;
  exportJson: (s: CycleSession) => void;
  print: (s: CycleSession) => void;
  repeat: (s: CycleSession) => void;
};

/** Análise de uma sessão: velocidade, confiabilidade e produtividade separadas, gráficos e observações. */
export function ResultsView({
  session,
  customReasons,
  onEditAttempt,
  onDeleteAttempt,
  onAddReason,
  actions,
  canRepeat,
  onGoTest,
}: {
  session: CycleSession | null;
  customReasons: readonly string[];
  onEditAttempt: (sessionId: string, attemptId: string, patch: AttemptPatch) => void;
  onDeleteAttempt: (sessionId: string, attemptId: string) => void;
  onAddReason: (label: string) => string | null;
  actions: SessionFileActions;
  canRepeat: boolean;
  onGoTest: () => void;
}) {
  const stats = useMemo(() => (session ? sessionStats(session) : null), [session]);
  const insights = useMemo(() => (session && stats ? sessionInsights(session, stats) : []), [session, stats]);
  const reasons = useMemo(() => (session ? failureReasonCounts(session.attempts) : []), [session]);

  if (!session || !stats) {
    return (
      <ToolEmpty
        icon={<BarChart3 />}
        title="Nenhum resultado ainda"
        description="Finalize um teste para ver a análise aqui, ou abra uma sessão salva no Histórico."
        action={
          <ToolButton variant="primary" size="md" onClick={onGoTest}>
            Começar um teste
          </ToolButton>
        }
        className="bg-base-100 py-14"
      />
    );
  }

  const c = session.config;
  const date = new Date(session.startedAt).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" });
  const noSuccess = stats.successes === 0;

  return (
    <div className="space-y-4">
      {/* Cabeçalho da sessão */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-base-300 bg-base-100 p-3 sm:p-4">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-base-content/50">{date}</p>
          <h2 className="mt-0.5 truncate text-xl font-black tracking-tight sm:text-2xl">{session.name}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <ToolBadge tone="primary">{testTypeLabel(c.type)}</ToolBadge>
            <ToolBadge>{modeSummary(c)}</ToolBadge>
            {c.targetMs != null && <ToolBadge tone="success">Meta {formatDuration(c.targetMs)}</ToolBadge>}
            {c.pilot && <ToolBadge>Piloto: {c.pilot}</ToolBadge>}
            {c.robotVersion && <ToolBadge>Versão: {c.robotVersion}</ToolBadge>}
            {session.endReason !== "manual" && <ToolBadge tone="info">{session.endReason === "time" ? "Encerrado pelo tempo" : "Repetições concluídas"}</ToolBadge>}
          </div>
          {c.notes && <p className="mt-2 max-w-2xl whitespace-pre-line text-xs text-base-content/65">{c.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <ToolButton variant="primary" icon={<Repeat />} onClick={() => actions.repeat(session)} disabled={!canRepeat} title={canRepeat ? "Nova sessão com as mesmas configurações" : "Finalize o teste em andamento primeiro"}>
            Repetir teste
          </ToolButton>
          <ToolButton icon={<FileSpreadsheet />} onClick={() => actions.exportCsv(session)}>
            CSV
          </ToolButton>
          <ToolButton icon={<FileJson />} onClick={() => actions.exportJson(session)}>
            JSON
          </ToolButton>
          <ToolButton icon={<Printer />} onClick={() => actions.print(session)}>
            Imprimir
          </ToolButton>
        </div>
      </div>

      {/* Indicadores: velocidade × confiabilidade × produtividade */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Panel title="Velocidade" icon={<Zap />} actions={<span className="pr-1 text-[11px] text-base-content/45">só ciclos bem-sucedidos</span>}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <InfoTile label="Tempo médio" value={noSuccess ? UNAVAILABLE : formatDuration(stats.mean)} />
            <InfoTile label="Mediana" value={noSuccess ? UNAVAILABLE : formatDuration(stats.median)} />
            <InfoTile label="Melhor tempo" value={noSuccess ? UNAVAILABLE : formatDuration(stats.best)} className={cn(!noSuccess && "border-accent/60 bg-accent/10")} />
            <InfoTile label="Pior (sucessos)" value={noSuccess ? UNAVAILABLE : formatDuration(stats.worst)} />
            <InfoTile
              label="Desvio-padrão"
              value={stats.stdDev == null ? UNAVAILABLE : formatDuration(stats.stdDev)}
              hint={stats.cv != null ? `${formatPercent(stats.cv, 1)} da média` : `mín. ${MIN_SAMPLES_STDDEV} sucessos`}
            />
            {stats.goalsMet != null && <InfoTile label="Metas atingidas" value={stats.goalsMet} hint={`de ${stats.total} tentativa${stats.total === 1 ? "" : "s"}`} />}
          </div>
        </Panel>
        <div className="grid gap-4">
          <Panel title="Confiabilidade" icon={<ShieldCheck />}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              <InfoTile label="Tentativas" value={stats.total} />
              <InfoTile label="Sucessos" value={<span className="text-success">{stats.successes}</span>} />
              <InfoTile label="Falhas" value={<span className={cn(stats.failures > 0 && "text-error")}>{stats.failures}</span>} hint={stats.incomplete ? `+${stats.incomplete} incompleta${stats.incomplete === 1 ? "" : "s"}` : undefined} />
              <InfoTile label="Taxa de sucesso" value={formatPercent(stats.successRate)} />
            </div>
          </Panel>
          <Panel title="Produtividade" icon={<Gauge />} actions={<span className="pr-1 text-[11px] text-base-content/45">tempo das falhas incluído</span>}>
            <div className="grid grid-cols-2 gap-2">
              <InfoTile label="Tempo ativo" value={formatDuration(stats.activeMs)} hint="sem pausas" />
              <InfoTile label="Ciclos por minuto" value={stats.perMinute == null ? UNAVAILABLE : formatNumber(stats.perMinute, 2)} hint="bem-sucedidos" />
            </div>
          </Panel>
        </div>
      </div>

      {/* Gráficos */}
      <div className={cn("grid gap-4", reasons.length > 0 && "lg:grid-cols-[1.6fr_1fr]")}>
        <Panel title="Tempo por tentativa" icon={<Timer />}>
          <AttemptsChart attempts={session.attempts} targetMs={c.targetMs} bestId={stats.bestAttemptId} />
        </Panel>
        {reasons.length > 0 && (
          <Panel title="Motivos de falha" icon={<BarChart3 />}>
            <ReasonsChart reasons={reasons} />
            {stats.failures > reasons.reduce((s, r) => s + r.count, 0) && (
              <p className="mt-1 text-[11px] text-base-content/50">Falhas sem motivo informado não aparecem aqui.</p>
            )}
          </Panel>
        )}
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <Panel title="Observações automáticas" icon={<Lightbulb />}>
          <ul className="space-y-1.5">
            {insights.map((i) => (
              <li key={i.id} className="flex gap-2 text-[13px] leading-relaxed">
                <span
                  aria-hidden
                  className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", i.tone === "positive" ? "bg-success" : i.tone === "attention" ? "bg-warning" : "bg-base-content/35")}
                />
                {i.text}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-base-content/45">Cálculos simples sobre os registros desta sessão. Eles mostram o que aconteceu, não o porquê.</p>
        </Panel>
      )}

      {/* Tentativas */}
      <Panel title={`Tentativas (${session.attempts.length})`} padded>
        <AttemptList
          attempts={session.attempts}
          order="oldest"
          targetMs={c.targetMs}
          bestId={stats.bestAttemptId}
          customReasons={customReasons}
          onEdit={(id, patch) => onEditAttempt(session.id, id, patch)}
          onDelete={(id) => onDeleteAttempt(session.id, id)}
          onAddReason={onAddReason}
        />
        <p className="mt-2 text-[11px] text-base-content/45">Toque numa tentativa para corrigir o status, informar o motivo da falha ou anotar.</p>
      </Panel>
    </div>
  );
}
