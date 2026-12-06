"use client";

import { ArrowRight, Clock3, FileText, Lightbulb, Repeat2, Tag, TriangleAlert, CircleX, Boxes } from "lucide-react";
import type { ReactNode } from "react";
import { Panel, ToolBadge, ToolEmpty, cn } from "@/components/stage";
import { recurringProblems } from "../lib/analysis";
import type { EventFilter } from "../lib/filter";
import { CATEGORY_LABEL, getRule } from "../lib/rules";
import { CLOCK_LABEL, formatSpan, formatTime } from "../lib/time";
import type { Analysis, ParseResult } from "../types";
import Timeline from "./Timeline";
import { Mono, SeverityIcon, fmtInt } from "./ui";

type Open = (patch: Partial<EventFilter>) => void;

export default function OverviewTab({ file, analysis, onOpen }: { file: ParseResult; analysis: Analysis; onOpen: Open }) {
  const a = analysis;
  const errors = a.bySeverity.error + a.bySeverity.fatal;
  const recurring = recurringProblems(a, 8);
  const range = a.timeRange;
  const maxTag = a.topTags[0]?.count ?? 1;
  const hitsByCategory = new Map<string, { title: string; ids: number[]; count: number; ruleIds: string[] }>();
  for (const h of a.ruleHits) {
    const rule = getRule(h.ruleId);
    if (!rule) continue;
    const cur = hitsByCategory.get(rule.category) ?? { title: CATEGORY_LABEL[rule.category], ids: [], count: 0, ruleIds: [] };
    cur.ids.push(...h.ids);
    cur.count += h.count;
    cur.ruleIds.push(rule.id);
    hitsByCategory.set(rule.category, cur);
  }

  return (
    <div className="space-y-4">
      {/* indicadores compactos (clicáveis) */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Kpi icon={<FileText />} label="Registros" value={fmtInt(a.total)} hint={a.rawCount ? `${fmtInt(a.rawCount)} brutos` : "todos interpretados"} onClick={() => onOpen({})} />
        <Kpi icon={<CircleX />} label="Erros" value={fmtInt(errors)} hint={a.bySeverity.fatal ? `${fmtInt(a.bySeverity.fatal)} fatais` : "erro e fatal"} tone="error" onClick={() => onOpen({ severities: ["error", "fatal"] })} />
        <Kpi icon={<TriangleAlert />} label="Avisos" value={fmtInt(a.bySeverity.warning)} hint="severidade warning" tone="warning" onClick={() => onOpen({ severities: ["warning"] })} />
        <Kpi
          icon={<Clock3 />}
          label="Intervalo registrado"
          value={range ? formatSpan(range.min, range.max, file.logTimeUnit, file.logClock) : "—"}
          hint={range ? `${formatTime(range.min, file.logClock, file.logTimeUnit, true)} → ${formatTime(range.max, file.logClock, file.logTimeUnit)}` : "o arquivo não tem horários"}
          onClick={range ? () => onOpen({ range: [range.min, range.max] }) : undefined}
        />
      </div>

      {range ? (
        <Panel title="Linha do tempo dos eventos" icon={<Clock3 />} actions={<span className="text-[11px] text-base-content/50">clique numa barra para abrir o trecho</span>}>
          <Timeline records={file.records} range={range} clock={file.logClock} unit={file.logTimeUnit} onPickRange={(r) => onOpen({ range: r })} />
          <p className="mt-1 text-[11px] text-base-content/45">Relógio: {CLOCK_LABEL[file.logClock]}.</p>
        </Panel>
      ) : (
        <InlineNote>Sem horários no arquivo: a linha do tempo não pode ser desenhada (formato brief ou tabela sem coluna de tempo).</InlineNote>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Erros e avisos mais recorrentes" icon={<Repeat2 />} padded={false}>
          {recurring.length === 0 ? (
            <ToolEmpty className="m-3" title="Nenhum erro ou aviso repetido" description="Mensagens equivalentes (mudando só números, endereços ou nomes entre aspas) aparecem agrupadas aqui." />
          ) : (
            <ul className="divide-y divide-base-300">
              {recurring.map((g) => (
                <li key={g.key}>
                  <button
                    type="button"
                    onClick={() => onOpen({ ids: g.ids, idsLabel: `${fmtInt(g.count)}× ${g.sample.slice(0, 60)}` })}
                    className="group flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-base-content/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                  >
                    <SeverityIcon severity={g.severity} className="mt-0.5 size-4" />
                    <span className="min-w-0 flex-1">
                      <Mono className="line-clamp-2 break-all text-base-content/85">{g.sample}</Mono>
                      <span className="mt-0.5 block text-[11px] text-base-content/50">
                        {g.tag ?? "sem tag"} · {g.firstTime ?? "sem horário"}
                        {g.lastTime && g.lastTime !== g.firstTime ? ` → ${g.lastTime}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded bg-base-200 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums">{fmtInt(g.count)}×</span>
                    <ArrowRight size={14} className="mt-0.5 shrink-0 text-base-content/30 group-hover:text-primary" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Assistente de investigação" icon={<Lightbulb />} padded={false}>
            {hitsByCategory.size === 0 ? (
              <p className="px-3 py-3 text-[12px] text-base-content/60">Nenhuma mensagem conhecida foi reconhecida. Os dados originais continuam disponíveis em Eventos.</p>
            ) : (
              <ul className="divide-y divide-base-300">
                {[...hitsByCategory.values()].map((c) => (
                  <li key={c.title}>
                    <button
                      type="button"
                      onClick={() => onOpen({ ids: [...new Set(c.ids)], idsLabel: `Registros associados: ${c.title}` })}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-base-content/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold">{c.title}</span>
                        <span className="block truncate text-[11px] text-base-content/50">{c.ruleIds.map((id) => getRule(id)?.title).join(" · ")}</span>
                      </span>
                      <ToolBadge>{fmtInt(c.count)} {c.count === 1 ? "registro" : "registros"}</ToolBadge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-base-300 px-3 py-2 text-[11px] text-base-content/45">Registros associados por padrões de texto. São pistas para verificar, não diagnósticos.</p>
          </Panel>

          <Panel title="Tags mais frequentes" icon={<Tag />}>
            {a.topTags.length === 0 ? (
              <p className="text-[12px] text-base-content/55">O arquivo não informa tags.</p>
            ) : (
              <ul className="space-y-1">
                {a.topTags.slice(0, 8).map((t) => (
                  <li key={t.tag}>
                    <button type="button" onClick={() => onOpen({ tag: t.tag })} className="group grid w-full grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-base-content/[0.04] focus-visible:outline-2 focus-visible:outline-primary">
                      <Mono className="truncate">{t.tag}</Mono>
                      <span className="h-1.5 overflow-hidden rounded-full bg-base-200">
                        <span className="block h-full rounded-full bg-base-content/35 group-hover:bg-primary" style={{ width: `${Math.max(3, (t.count / maxTag) * 100)}%` }} />
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-base-content/60">{fmtInt(t.count)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {a.topComponents.length > 0 && (
            <Panel title="Componentes citados" icon={<Boxes />}>
              <div className="flex flex-wrap gap-1.5">
                {a.topComponents.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => onOpen({ query: "", ids: componentIds(file, c.name), idsLabel: `Componente: ${c.name}` })}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md border border-base-300 bg-base-100 px-2 text-[12px] hover:border-base-content/30 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="font-semibold">{c.name}</span>
                    <span className="font-mono text-[11px] text-base-content/50">{fmtInt(c.count)}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-base-content/45">Detectados pelo nome escrito na tag ou na mensagem.</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

const componentIds = (file: ParseResult, name: string) => file.records.filter((r) => r.component === name).map((r) => r.id);

function Kpi({ icon, label, value, hint, tone, onClick }: { icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; tone?: "error" | "warning"; onClick?: () => void }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "group rounded-lg border border-base-300 bg-base-100 px-3 py-2.5 text-left transition-colors",
        onClick && "hover:border-base-content/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
      )}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
        <span className={cn("[&>svg]:size-3.5", tone === "error" ? "text-error" : tone === "warning" ? "text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]" : "")}>{icon}</span>
        {label}
      </p>
      <p className="mt-0.5 truncate text-xl font-bold tabular-nums tracking-tight">{value}</p>
      {hint && <p className="truncate text-[11px] text-base-content/50">{hint}</p>}
      {onClick && <span className="text-[11px] font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">Abrir eventos →</span>}
    </Comp>
  );
}

function InlineNote({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-base-300 px-3 py-2 text-[12px] text-base-content/60">{children}</p>;
}
