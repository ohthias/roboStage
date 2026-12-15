"use client";

// Aba de destaques: melhor execução, recordes por indicador, momentos
// marcantes e as execuções que a equipe marcou com estrela (ex.: "o round
// que queremos repetir no torneio").

import { Award, CalendarDays, Flag, Medal, Milestone, Rocket, Star, TrendingDown, Trophy, Zap, type LucideIcon } from "lucide-react";
import { Panel, ToolBadge } from "@/components/stage/tool/Tool";
import { fmtDate } from "@/features/labtest/components/shared";
import { bestExecution, moments, records, type MomentKind } from "@/features/labtest/lib/highlights";
import type { ViewMetric, ViewRow } from "@/features/labtest/lib/view-dashboard";

const MOMENT: Record<MomentKind, { icon: LucideIcon; cls: string }> = {
  record: { icon: Trophy, cls: "bg-primary/10 text-primary" },
  goal: { icon: Flag, cls: "bg-success/15 text-success" },
  jump: { icon: Rocket, cls: "bg-info/15 text-info" },
  streak: { icon: Zap, cls: "bg-accent/20 text-accent-content" },
  drop: { icon: TrendingDown, cls: "bg-warning/20 text-warning-content" },
  milestone: { icon: Milestone, cls: "bg-base-200 text-base-content/70" },
};

const fmt = (m: ViewMetric, v: number) => {
  const x = m.kind === "boolean" ? v * 100 : v;
  const text = x.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 1 });
  return m.kind === "boolean" ? `${text}%` : m.unit ? `${text} ${m.unit}` : text;
};

export function HighlightsPanel({
  rows,
  metrics,
  main,
  starred,
  onToggleStar,
}: {
  rows: ViewRow[];
  metrics: ViewMetric[];
  main: ViewMetric | null;
  starred: string[];
  onToggleStar: (entryId: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <Panel>
        <p className="text-sm text-base-content/60">Nenhuma execução com os filtros atuais. Os destaques aparecem a partir da primeira.</p>
      </Panel>
    );
  }
  const recs = records(rows, metrics, main);
  const moms = moments(rows, metrics, main).slice(0, 12);
  const best = bestExecution(rows, main);
  const starredRows = rows.filter((r) => starred.includes(r.entry.id));
  const recent = [...rows].reverse().slice(0, 12);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 lg:grid-cols-3">
        {best && main && (
          <section className="flex flex-col gap-2 rounded-tl-2xl rounded-br-2xl bg-primary p-5 text-primary-content">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-80">
              <Award className="size-4" /> Melhor execução
            </p>
            <p className="text-4xl font-black tabular-nums">{fmt(main, best.values[main.key] ?? 0)}</p>
            <p className="text-sm opacity-85">
              #{best.entry.executionNumber} · {fmtDate(best.entry.createdAt)} · {main.label}
            </p>
            {best.entry.notes && <p className="line-clamp-3 text-xs opacity-80">“{best.entry.notes}”</p>}
            <button
              type="button"
              aria-pressed={starred.includes(best.entry.id)}
              onClick={() => onToggleStar(best.entry.id)}
              className="mt-auto inline-flex w-fit items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-xs font-semibold hover:bg-white/25"
            >
              <Star className={`size-3.5 ${starred.includes(best.entry.id) ? "fill-current" : ""}`} />
              {starred.includes(best.entry.id) ? "Em destaque" : "Marcar como destaque"}
            </button>
          </section>
        )}

        <Panel title="Recordes" icon={<Medal />} className={best && main ? "lg:col-span-2" : "lg:col-span-3"}>
          {recs.length === 0 ? (
            <p className="text-sm text-base-content/55">Sem indicadores numéricos para recordes.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {recs.map((r) => (
                <li key={r.metric.key} className="flex items-start justify-between gap-2 rounded-md border border-base-300 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-xs text-base-content/60" title={r.metric.label}>
                      {r.metric.label}
                      {r.metric.lowerIsBetter && " · menor é melhor"}
                    </span>
                    <span className="block font-mono text-lg font-bold tabular-nums">{fmt(r.metric, r.value)}</span>
                    <span className="block text-[11px] text-base-content/50">
                      #{r.executionNumber} · {fmtDate(r.date)} · n = {r.n}
                    </span>
                  </span>
                  {r.isLatest && <ToolBadge tone="success">Novo!</ToolBadge>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Momentos" icon={<CalendarDays />}>
          {moms.length === 0 ? (
            <p className="text-sm text-base-content/55">Ainda sem momentos marcantes. Eles aparecem com recordes, metas e saltos de desempenho.</p>
          ) : (
            <ol className="relative flex flex-col gap-3 border-l border-base-300 pl-4">
              {moms.map((m, i) => {
                const meta = MOMENT[m.kind];
                const MIcon = meta.icon;
                return (
                  <li key={`${m.kind}-${m.entryId}-${i}`} className="relative">
                    <span className={`absolute -left-[1.6rem] top-0 flex size-6 items-center justify-center rounded-full ${meta.cls}`}>
                      <MIcon className="size-3.5" />
                    </span>
                    <p className="text-sm font-semibold">{m.title}</p>
                    <p className="text-xs text-base-content/60">{m.detail}</p>
                    <p className="text-[11px] text-base-content/45">
                      Execução #{m.executionNumber} · {fmtDate(m.date)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel title="Execuções em destaque" icon={<Star />}>
          <p className="mb-2 text-xs text-base-content/55">
            Marque as execuções que a equipe quer lembrar (o round para repetir, o ensaio perfeito, o erro a não repetir). Fica salvo neste navegador.
          </p>
          {starredRows.length > 0 && (
            <ul className="mb-3 flex flex-col gap-1.5">
              {starredRows.map((r) => (
                <li key={r.entry.id} className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/5 px-3 py-2">
                  <Star className="mt-0.5 size-4 shrink-0 fill-warning text-warning" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      #{r.entry.executionNumber} · {fmtDate(r.entry.createdAt)}
                      {main && r.values[main.key] != null && <span className="font-mono font-normal"> · {fmt(main, r.values[main.key]!)}</span>}
                    </span>
                    {r.entry.notes && <span className="block line-clamp-2 text-xs text-base-content/60">{r.entry.notes}</span>}
                  </span>
                  <button type="button" className="text-xs text-base-content/50 hover:text-error" onClick={() => onToggleStar(r.entry.id)}>
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Últimas execuções</p>
          <ul className="flex flex-col divide-y divide-base-300">
            {recent.map((r) => {
              const on = starred.includes(r.entry.id);
              return (
                <li key={r.entry.id} className="flex items-center gap-2 py-1.5 text-sm">
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={on ? `Tirar destaque da execução ${r.entry.executionNumber}` : `Destacar execução ${r.entry.executionNumber}`}
                    onClick={() => onToggleStar(r.entry.id)}
                    className="rounded p-1 hover:bg-base-200"
                  >
                    <Star className={`size-4 ${on ? "fill-warning text-warning" : "text-base-content/35"}`} />
                  </button>
                  <span className="font-mono text-xs text-base-content/50">#{r.entry.executionNumber}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-base-content/60">{r.entry.notes ?? fmtDate(r.entry.createdAt)}</span>
                  {main && r.values[main.key] != null && <span className="font-mono text-xs tabular-nums">{fmt(main, r.values[main.key]!)}</span>}
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
