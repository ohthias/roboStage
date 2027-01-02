"use client";

import { useState } from "react";
import { BookOpen, Copy, ExternalLink, FileCode2, Lightbulb, ListTree, Star, X } from "lucide-react";
import { IconButton, KeyValue, ToolBadge, ToolButton, cn, useToast } from "@robostage/stageui";
import { DEBUG_DECK_CONFIG } from "../lib/config";
import { CATEGORY_LABEL, getRule } from "../lib/rules";
import type { LogRecord } from "../types";
import { Mono, SeverityBadge, SeverityIcon, copyText } from "./ui";

/** Painel lateral com os detalhes de um registro, as pistas do assistente e o contexto. */
export default function EventDetail({
  record,
  records,
  marked,
  onToggleMark,
  onSelect,
  onClose,
}: {
  record: LogRecord;
  records: LogRecord[];
  marked: boolean;
  onToggleMark: () => void;
  onSelect: (id: number) => void;
  onClose: () => void;
}) {
  const { addToast } = useToast();
  const [showRaw, setShowRaw] = useState(false);
  const n = DEBUG_DECK_CONFIG.contextLines;
  const context = records.slice(Math.max(0, record.id - n), Math.min(records.length, record.id + n + 1));
  const copy = async (text: string, what: string) => addToast((await copyText(text)) ? `${what} copiad${what.endsWith("a") ? "a" : "o"}.` : "Não foi possível copiar.", "info");

  const facts = [
    { label: "Horário", value: record.timeText ? <Mono>{record.timeText}</Mono> : <span className="text-base-content/45">não informado</span> },
    { label: "Tag", value: record.tag ? <Mono>{record.tag}</Mono> : "—" },
    { label: "Componente", value: record.component ?? "—" },
    { label: "OpMode", value: record.opMode ?? "—" },
    { label: "PID / TID", value: record.pid != null ? <Mono>{`${record.pid} / ${record.tid ?? "—"}`}</Mono> : "—" },
    { label: "Linhas no arquivo", value: <Mono>{record.line === record.lineEnd ? record.line : `${record.line}–${record.lineEnd}`}</Mono> },
    { label: "Interpretação", value: record.parsed ? "registro reconhecido" : "registro bruto (formato não reconhecido)" },
  ];

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-base-300 px-3 py-2">
        <SeverityBadge severity={record.severity} />
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-base-content/55">linha {record.line}</span>
        <IconButton label={marked ? "Desmarcar evento (M)" : "Marcar como importante (M)"} icon={<Star className={cn(marked && "fill-current")} />} active={marked} onClick={onToggleMark} />
        <IconButton label="Copiar mensagem" icon={<Copy />} onClick={() => copy(record.message, "Mensagem")} />
        <IconButton label="Fechar detalhes" icon={<X />} onClick={onClose} />
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        <section aria-label="Mensagem original">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Mensagem original</p>
            <ToolButton size="xs" variant="ghost" icon={<FileCode2 />} active={showRaw} onClick={() => setShowRaw((v) => !v)}>
              {showRaw ? "Ver mensagem" : "Ver linha original"}
            </ToolButton>
          </div>
          <pre tabIndex={0} className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-md border border-base-300 bg-base-200/60 p-2.5 font-mono text-[12px] leading-relaxed">{showRaw ? record.raw : record.message}</pre>
          {showRaw && (
            <ToolButton size="xs" variant="ghost" icon={<Copy />} className="mt-1" onClick={() => copy(record.raw, "Linha original")}>
              Copiar linha original
            </ToolButton>
          )}
        </section>

        <KeyValue items={facts} />

        {record.values && (
          <section aria-label="Valores numéricos">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Valores na mensagem</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(record.values).map(([k, v]) => (
                <ToolBadge key={k} className="font-mono">
                  {k} = {v}
                </ToolBadge>
              ))}
            </div>
          </section>
        )}

        <section aria-label="Assistente de investigação" className="space-y-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
            <Lightbulb size={13} /> Assistente de investigação
          </p>
          {record.rules.length === 0 ? (
            <p className="rounded-md border border-dashed border-base-300 px-3 py-2 text-[12px] text-base-content/55">Nenhuma regra corresponde a este registro. Use a mensagem original e o contexto abaixo.</p>
          ) : (
            record.rules.map((id) => {
              const rule = getRule(id);
              if (!rule) return null;
              return (
                <article key={id} className="rounded-md border border-base-300 bg-base-100">
                  <header className="flex flex-wrap items-center gap-1.5 border-b border-base-300 px-3 py-2">
                    <span className="text-[13px] font-bold">Registro associado: {rule.title}</span>
                    <ToolBadge tone="info">{CATEGORY_LABEL[rule.category]}</ToolBadge>
                  </header>
                  <div className="space-y-2 px-3 py-2 text-[12px] leading-relaxed text-base-content/80">
                    <p>{rule.explanation}</p>
                    <div>
                      <p className="font-semibold text-base-content">Possíveis causas</p>
                      <ul className="list-disc space-y-0.5 pl-4">
                        {rule.causes.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-base-content">Verificações recomendadas</p>
                      <ul className="list-disc space-y-0.5 pl-4">
                        {rule.checks.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                    {rule.reference && (
                      <a href={rule.reference.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                        <BookOpen size={12} /> {rule.reference.label} <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>

        <section aria-label="Contexto">
          <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">
            <ListTree size={13} /> Contexto: {n} registros antes e depois
          </p>
          <ol className="overflow-hidden rounded-md border border-base-300 bg-base-200/40">
            {context.map((r) => {
              const current = r.id === record.id;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(r.id)}
                    aria-current={current ? "true" : undefined}
                    className={cn(
                      "flex w-full items-start gap-1.5 border-l-2 px-2 py-1 text-left font-mono text-[11px] leading-snug focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                      current ? "border-primary bg-primary/[0.08]" : "border-transparent hover:bg-base-content/[0.04]",
                    )}
                  >
                    <span className="w-9 shrink-0 text-right text-base-content/40">{r.line}</span>
                    <SeverityIcon severity={r.severity} className="mt-px size-3" />
                    <span className={cn("min-w-0 flex-1 break-all", current ? "text-base-content" : "text-base-content/70")}>{r.raw.split("\n", 1)[0]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
